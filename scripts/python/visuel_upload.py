#!/usr/bin/env python3
"""Uniformise une image envoyée depuis l'admin, en un appel.

Entrée  : le fichier téléversé (n'importe quel format lisible par Pillow).
Sortie  : JSON sur stdout {ok, largeur, hauteur, dataUrl, detoure, message}.

Même charte que le lot du catalogue (scripts/python/visuels_produit.py) :
carré 760 × 760, fond dégradé + trame technique, filet intérieur, filigrane
Semel en bas à droite. La différence : ici on tente le **détourage** du fond,
et on ne le garde que s'il est propre (voir `detourer`).

Le détourage est volontairement prudent. Sur le lot du catalogue, un détourage
automatique produisait des halos gris sur les pièces photographiées sur carton
ou sur métal brossé. Trois garde-fous :
  1. le fond doit être **uni** (écart-type faible) ;
  2. le sujet doit être **connexe** et occuper une part plausible de l'image ;
  3. la découpe doit être **franche** (peu de pixels intermédiaires).
Si l'un échoue, l'image est posée telle quelle sur le cadre commun — jamais
une pièce mitée.
"""

from __future__ import annotations

import base64
import io
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

SIDE = 760
PAD = 0.015
BG_TOP = (248, 250, 253)
BG_BOTTOM = (232, 238, 247)
ACCENT = (0, 71, 186)
QUALITY = 76

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, "..", ".."))
MARQUE = os.path.join(RACINE, "client", "public", "images", "logo-semel-mark.png")


def fond() -> Image.Image:
    """Fond commun : dégradé vertical + trame technique discrète."""
    cadre = Image.new("RGB", (SIDE, SIDE), BG_TOP)
    d = ImageDraw.Draw(cadre)
    for y in range(SIDE):
        t = y / (SIDE - 1)
        d.line(
            [(0, y), (SIDE, y)],
            fill=(
                round(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t),
                round(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t),
                round(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t),
            ),
        )
    pas = SIDE // 24
    trame = Image.new("RGBA", (SIDE, SIDE), (0, 0, 0, 0))
    dt = ImageDraw.Draw(trame)
    for x in range(0, SIDE, pas):
        dt.line([(x, 0), (x, SIDE)], fill=(37, 87, 139, 16))
    for y in range(0, SIDE, pas):
        dt.line([(0, y), (SIDE, y)], fill=(37, 87, 139, 16))
    cadre = Image.alpha_composite(cadre.convert("RGBA"), trame)
    return cadre


def detourer(photo: Image.Image):
    """Renvoie (image RGBA détourée ou None, raison).

    On ne cherche pas un fond uni sur toute la photo (les prises de vue sur
    carton, métal ou établi n'en ont pas) : on regarde les **quatre bords**, et
    on ne garde le détourage que si l'un d'eux est assez uniforme pour servir de
    référence. Le masque est ensuite fermé et lissé pour éviter les piqûres.
    """
    petit = photo.convert("RGB")
    echantillon = petit.copy()
    echantillon.thumbnail((240, 240))
    w, h = echantillon.size
    px = list(echantillon.get_flattened_data() if hasattr(echantillon, "get_flattened_data") else echantillon.getdata())

    def bande(cotes):
        vals = []
        for y in range(h):
            for x in range(w):
                if (x < 6 and "g" in cotes) or (x >= w - 6 and "d" in cotes) or (y < 6 and "h" in cotes) or (y >= h - 6 and "b" in cotes):
                    vals.append(px[y * w + x])
        return vals

    # le bord le plus uniforme sert de référence de fond
    meilleur = None
    for nom, cotes in (("haut", "h"), ("bas", "b"), ("gauche", "g"), ("droite", "d")):
        vals = bande(cotes)
        if not vals:
            continue
        moy = [sum(c[i] for c in vals) / len(vals) for i in range(3)]
        var = sum((c[0] - moy[0]) ** 2 + (c[1] - moy[1]) ** 2 + (c[2] - moy[2]) ** 2 for c in vals) / len(vals)
        ecart = var ** 0.5
        if meilleur is None or ecart < meilleur[0]:
            meilleur = (ecart, nom, moy)

    # Un dessin technique au trait (plan NSN) n'a pas de « fond » à retirer :
    # le détourer ne fait que rogner le blanc autour du schéma. On le pose tel
    # quel sur le cadre, comme les photos non détourables.
    # Couleurs distinctes après quantification : une photo (même en gris) en a
    # des dizaines, un schéma au trait une poignée. Mesuré sur le catalogue :
    # photos 36–48, plan NSN 8. Le seuil est donc 16, pas 8.
    couleurs = {(c[0] // 32) * 65536 + (c[1] // 32) * 256 + (c[2] // 32) for c in px}
    if len(couleurs) <= 16:
        return None, "dessin au trait (pas de fond à détourer)"

    ecart, nom_bord, moy = meilleur
    # `ecart` est l'écart-type du bord : il sert à mesurer la netteté du fond,
    # PAS à élargir le seuil. Un seuil élargi (2,2 × ecart) laissait passer le
    # carrelage clair autour des pièces ; il est maintenant fixe et serré.
    if ecart > 22:
        return None, f"aucun fond uni sur les bords (meilleur : {nom_bord}, écart {ecart:.0f})"

    # seuil resserré : un écart trop large laissait passer les dalles de sol
    # (carrelage clair autour de la pièce), qui restaient dans la découpe
    # (seuil serré : à 62, le carrelage clair autour d'une pièce passait pour du
    # sujet et restait dans la découpe — dalles, ombres, étiquettes)
    seuil = 46

    # Une bande unie sur un bord (fond blanc d'un scan, liseré du cadre) n'est
    # pas la photo : on la retire avant de mesurer, sinon le sujet est déclaré
    # « collé au bord » et le détourage est refusé.
    origine = (w, h)
    rognage = [0, 0]

    def est_fond(c):
        return ((c[0] - moy[0]) ** 2 + (c[1] - moy[1]) ** 2 + (c[2] - moy[2]) ** 2) ** 0.5 <= seuil

    for _ in range(40):
        change = False
        lignes = [0] + [h - 1] + [y for y in range(h)]
        if all(est_fond(px[x]) for x in range(w)):  # première ligne de fond
            px = px[w:]
            h -= 1
            rognage[1] += 1
            change = True
        elif all(est_fond(px[(h - 1) * w + x]) for x in range(w)):
            px = px[: (h - 1) * w]
            h -= 1
            change = True
        else:
            colonnes = [px[y * w] for y in range(h)]
            if all(est_fond(c) for c in colonnes):
                px = [px[y * w + x] for y in range(h) for x in range(1, w)]
                w -= 1
                rognage[0] += 1
                change = True
            else:
                colonnes = [px[y * w + w - 1] for y in range(h)]
                if all(est_fond(c) for c in colonnes):
                    px = [px[y * w + x] for y in range(h) for x in range(w - 1)]
                    w -= 1
                    change = True
        if not change or w < 8 or h < 8:
            break

    masque = Image.new("L", (w, h), 0)
    mp = masque.load()
    for y in range(h):
        for x in range(w):
            c = px[y * w + x]
            d = ((c[0] - moy[0]) ** 2 + (c[1] - moy[1]) ** 2 + (c[2] - moy[2]) ** 2) ** 0.5
            mp[x, y] = 255 if d > seuil else 0

    part = sum(1 for v in masque.get_flattened_data() if v) / (w * h)
    if part < 0.04 or part > 0.90:
        return None, f"sujet mal isolé ({part * 100:.0f} % de l'image)"

    # le sujet doit être compact : un détourage qui sème des taches partout
    # (étiquettes, reflets, ombres portées) est plus sale que la photo d'origine
    bbox = masque.getbbox()
    if bbox is None:
        return None, "aucun sujet détecté"
    aire_bbox = (bbox[2] - bbox[0]) * (bbox[3] - bbox[1])
    if aire_bbox / (w * h) > 0.985:
        return None, "détourage trop dispersé (bords touchés)"

    # fermeture : comble les trous internes (reflets, gravures) sans déborder
    masque = masque.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    doux = masque.filter(ImageFilter.GaussianBlur(1.0))
    intermediaires = sum(1 for v in doux.get_flattened_data() if 40 < v < 215) / (w * h)
    if intermediaires > 0.14:
        return None, f"contour flou ({intermediaires * 100:.0f} % de transitions)"

    # Le masque a été calculé sur l'échantillon ROGNÉ : on le reporte sur la
    # même zone de la photo, sinon un bord uni retiré réapparaît dans le rendu.
    zone = (
        round(rognage[0] * photo.width / origine[0]),
        round(rognage[1] * photo.height / origine[1]),
        round((rognage[0] + w) * photo.width / origine[0]),
        round((rognage[1] + h) * photo.height / origine[1]),
    )
    m = doux.resize((zone[2] - zone[0], zone[3] - zone[1]), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.7))
    sortie = photo.convert("RGBA").crop(zone)
    sortie.putalpha(m)
    sortie = sortie.crop(m.getbbox() or (0, 0, *sortie.size))
    return sortie, f"détouré (fond {nom_bord})"


# Empreintes des fichiers qui sont un LOGO et non une pièce : 24 copies
# identiques du logo de l'ancienne marque (« MES SAVUNMA », carré doré et gris).
# Ces fichiers ont été retirés du catalogue par les migrations 0028/0031 ; s'ils
# reviennent par un envoi, ils sont remplacés par la marque Semel ci-dessous.
EMPREINTES_LOGO = {
    "5d4e3917a8e9ea22ee3ed67566356324",
    "bec4513e6e28685fb7d57aaddccbdd4b",
}

LOGO_SEMEL = os.path.join(RACINE, "client", "public", "images", "logo-semel.svg")


def marque_semel():
    """Logo Semel seul, pour remplacer un visuel qui n'est pas une pièce."""
    # le SVG d'abord (net à toute taille) ; le PNG complet en second recours
    for chemin in (LOGO_SEMEL, os.path.join(RACINE, "client", "public", "images", "logo-semel.png"), os.path.join(RACINE, "client", "public", "images", "logo-semel-wordmark.png")):
        if os.path.exists(chemin):
            try:
                im = Image.open(chemin).convert("RGBA")
                im.thumbnail((SIDE - 2 * int(SIDE * PAD), SIDE - 2 * int(SIDE * PAD)), Image.LANCZOS)
                return im, os.path.basename(chemin)
            except Exception:  # noqa: BLE001
                continue
    return None, ""


def composer(photo: Image.Image, marque: Image.Image):
    travail = photo.convert("RGBA")
    detoure = False
    raison = "détourage désactivé"
    if os.environ.get("VISUEL_DETOURAGE", "1") != "0":
        travail_d, raison = detourer(photo)
        if travail_d is not None:
            travail, detoure = travail_d, True

    utile = int(SIDE * (1 - 2 * PAD))
    echelle = min(utile / travail.width, utile / travail.height)
    echelle = min(echelle, max(1.0, 1200 / max(photo.width, photo.height)) * 1.15)
    taille = (max(1, round(travail.width * echelle)), max(1, round(travail.height * echelle)))
    redim = travail.resize(taille, Image.LANCZOS)

    cadre = fond()
    x = (SIDE - taille[0]) // 2
    y = (SIDE - taille[1]) // 2

    if not detoure:
        # filet intérieur : la photo garde son rectangle, il est simplement net
        ImageDraw.Draw(cadre).rectangle(
            [x - 1, y - 1, x + taille[0], y + taille[1]],
            outline=(*ACCENT, 60),
            width=1,
        )
    cadre.alpha_composite(redim, (x, y))

    # Filigrane : il se pose sur le fond, jamais sur la pièce. Quand la pièce
    # occupe la zone bas-droite (pièce large ou haute), il passe dans le coin
    # opposé, où le cadre est libre.
    if marque is not None:
        cible = int(SIDE * 0.17)
        m = marque.copy()
        m.thumbnail((cible, cible), Image.LANCZOS)
        alpha = m.split()[-1].point(lambda a: int(a * 0.5))
        m.putalpha(alpha)
        coin = int(SIDE * 0.055)
        droit = SIDE - m.width - coin
        bas = SIDE - m.height - coin
        # un filigrane par-dessus la pièce la masque : on vérifie l'alpha de la
        # photo à l'endroit du coin avant de l'y mettre
        # (variable héritée : la boucle ci-dessous refait ce test pour chaque coin)
        # La photo est posée AU CENTRE : ce qui est libre, ce sont les coins.
        # On prend le premier coin dont la photo n'y met rien (alpha ~ 0).
        for cx, cy in ((droit, bas), (coin, coin), (droit, coin), (coin, bas)):
            if redim.mode != "RGBA":
                cadre.alpha_composite(m, (cx, cy))
                break
            boite = redim.crop(
                (max(0, cx - x), max(0, cy - y), max(0, cx - x + m.width), max(0, cy - y + m.height))
            )
            a = boite.split()[-1]
            if sum(a.get_flattened_data()) / max(1, a.width * a.height) < 12:
                cadre.alpha_composite(m, (cx, cy))
                break
        else:
            cadre.alpha_composite(m, (droit, bas))

    return cadre.convert("RGB"), detoure, raison


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"ok": False, "message": "aucun fichier"}))
        return 2
    chemin = sys.argv[1]
    try:
        with open(chemin, "rb") as f:
            source = f.read()
        photo = Image.open(io.BytesIO(source))
        photo.load()
    except Exception as e:  # noqa: BLE001
        print(json.dumps({"ok": False, "message": f"image illisible : {e}"}))
        return 1

    import hashlib

    empreinte = hashlib.md5(source).hexdigest()
    if empreinte in EMPREINTES_LOGO:
        logo, nom = marque_semel()
        if logo is not None:
            cadre = fond()
            cadre.alpha_composite(logo, ((SIDE - logo.width) // 2, (SIDE - logo.height) // 2))
            tampon = io.BytesIO()
            cadre.convert("RGB").save(tampon, "JPEG", quality=QUALITY, optimize=True, progressive=True)
            print(
                json.dumps(
                    {
                        "ok": True,
                        "largeur": SIDE,
                        "hauteur": SIDE,
                        "poids": len(tampon.getvalue()),
                        "detoure": False,
                        "message": f"logo de l'ancienne marque remplacé par la marque Semel ({nom})",
                        "dataUrl": "data:image/jpeg;base64," + base64.b64encode(tampon.getvalue()).decode("ascii"),
                    }
                )
            )
            return 0
        print(json.dumps({"ok": False, "message": "logo de l'ancienne marque : aucune marque Semel disponible"}))
        return 1

    marque = None
    if os.path.exists(MARQUE):
        try:
            marque = Image.open(MARQUE).convert("RGBA")
        except Exception:  # noqa: BLE001
            marque = None

    # orientation EXIF (photos prises au téléphone)
    try:
        from PIL import ImageOps

        photo = ImageOps.exif_transpose(photo)
    except Exception:  # noqa: BLE001
        pass

    final, detoure, raison = composer(photo, marque)
    tampon = io.BytesIO()
    final.save(tampon, "JPEG", quality=QUALITY, optimize=True, progressive=True)
    data = base64.b64encode(tampon.getvalue()).decode("ascii")
    print(
        json.dumps(
            {
                "ok": True,
                "largeur": SIDE,
                "hauteur": SIDE,
                "poids": len(tampon.getvalue()),
                "detoure": detoure,
                "message": raison,
                "dataUrl": "data:image/jpeg;base64," + data,
            }
        )
    )
    return 0


def lot(dossier_entree: str, dossier_sortie: str) -> int:
    """Relance le traitement sur tout un dossier (les photos du catalogue).

    Les fichiers sont réécrits en place — les originaux sont dans
    `archive/visuels-origine-2026-12/`. Un fichier en échec est laissé tel quel
    et compté : le lot ne s'arrête pas pour une photo.
    """
    import glob

    sources = sorted(glob.glob(os.path.join(dossier_entree, "*.jpg")))
    os.makedirs(dossier_sortie, exist_ok=True)
    bilan = {"total": 0, "detoure": 0, "brut": 0, "echec": 0}
    for src in sources:
        bilan["total"] += 1
        try:
            with open(src, "rb") as f:
                brut = f.read()
            photo = Image.open(io.BytesIO(brut))
            photo.load()
            try:
                from PIL import ImageOps

                photo = ImageOps.exif_transpose(photo)
            except Exception:  # noqa: BLE001
                pass
            marque = Image.open(MARQUE).convert("RGBA") if os.path.exists(MARQUE) else None
            final, detoure, _ = composer(photo, marque)
            final.save(os.path.join(dossier_sortie, os.path.basename(src)), "JPEG", quality=QUALITY, optimize=True, progressive=True)
            bilan["detoure" if detoure else "brut"] += 1
        except Exception as e:  # noqa: BLE001
            bilan["echec"] += 1
            print(f"echec {os.path.basename(src)} : {e}", file=sys.stderr)
        if bilan["total"] % 100 == 0:
            print(f"{bilan['total']}/{len(sources)}", file=sys.stderr)
    print(json.dumps(bilan))
    return 0


if __name__ == "__main__":
    if len(sys.argv) >= 4 and sys.argv[1] == "--lot":
        sys.exit(lot(sys.argv[2], sys.argv[3]))
    sys.exit(main())
