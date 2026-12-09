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

    ecart, nom_bord, moy = meilleur
    if ecart > 22:
        return None, f"aucun fond uni sur les bords (meilleur : {nom_bord}, écart {ecart:.0f})"

    # seuil resserré : un écart trop large laissait passer les dalles de sol
    # (carrelage clair autour de la pièce), qui restaient dans la découpe
    seuil = max(30, min(ecart * 2.2, 62))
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

    m = doux.resize(photo.size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.7))
    sortie = photo.convert("RGBA")
    sortie.putalpha(m)
    sortie = sortie.crop(m.getbbox() or (0, 0, *photo.size))
    return sortie, f"détouré (fond {nom_bord})"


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

    if marque is not None:
        cible = int(SIDE * 0.17)
        m = marque.copy()
        m.thumbnail((cible, cible), Image.LANCZOS)
        alpha = m.split()[-1].point(lambda a: int(a * 0.5))
        m.putalpha(alpha)
        cadre.alpha_composite(
            m,
            (SIDE - m.width - int(SIDE * 0.055), SIDE - m.height - int(SIDE * 0.055)),
        )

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


if __name__ == "__main__":
    sys.exit(main())
