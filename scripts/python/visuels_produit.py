#!/usr/bin/env python3
"""Uniformisation des photos produit : cadrage, fond, format, filigrane.

Le catalogue vient du site d'origine : 245 formats différents, des fonds
hétérogènes (établi, moquette, scan noir, papier kraft), des photos parfois
très petites (240 px). Ce script produit, pour chaque photo, un fichier
normalisé :

    - carré de 1200 × 1200 px, marges constantes : la pièce occupe la même
      surface relative d'une fiche à l'autre, l'ensemble paraît aligné ;
    - fond technique commun (dégradé clair + trame), dessiné sous la photo ;
    - photo détourée sur son propre fond quand c'est possible (fond uni ou
      dégradé) : la pièce se détache proprement au lieu de poser un rectangle
      gris sur le cadre ;
    - marque Semel en filigrane, posée sur le cadre, jamais sur la pièce ;
    - bord intérieur discret, comme sur un cartouche technique.

Ce qui n'est PAS fait : aucune pièce n'est rognée (le détourage garde la pièce
entière), aucun fichier d'origine n'est modifié — le résultat va dans un
dossier séparé, et la copie de sauvegarde est ailleurs.

Usage :
    python scripts/python/visuels_produit.py --check          # diagnostic
    python scripts/python/visuels_produit.py --out DIR        # production
"""
from __future__ import annotations

import argparse
import io
import json
import math
import os
import sys
from dataclasses import dataclass, asdict

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC_DIR = os.path.join(ROOT, "client", "public", "images", "products")
MARK_PATH = os.path.join(ROOT, "client", "public", "images", "logo-semel-mark.png")

SIDE = 760            # côté du carré final : net à l'écran, même zoomé
PAD = 0.015           # marge : la photo remplit le cadre (98 %)
BG_TOP = (248, 250, 253)
BG_BOTTOM = (232, 238, 247)
GRID = (0, 71, 186)   # bleu institutionnel, très dilué
ACCENT = (0, 71, 186)


# ── détection du fond ────────────────────────────────────────────────────────


@dataclass
class Fond:
    uniforme: bool      # le fond est-il assez uni pour détourer ?
    couleur: tuple     # couleur dominante du bord (RVB)
    tolerance: float    # écart-type toléré autour de cette couleur


def _bords(img: Image.Image, bande: int = 2) -> np.ndarray:
    """Pixels du bord. Bande étroite : sur ces photos, le cadre blanc du site
    d'origine s'arrête parfois à quelques pixels du bord."""
    a = np.asarray(img.convert("RGB"), dtype=np.int16)
    h, w, _ = a.shape
    bande = max(1, min(bande, h // 8, w // 8))
    return np.concatenate([
        a[:bande].reshape(-1, 3), a[-bande:].reshape(-1, 3),
        a[:, :bande].reshape(-1, 3), a[:, -bande:].reshape(-1, 3),
    ])


def analyser_fond(img: Image.Image) -> Fond:
    """Le fond est-il uni (pièce détachable) ou chargé (établi, moquette) ?

    On mesure la dispersion des pixels du bord. Un fond uni — blanc de studio,
    scan noir, papier kraft — a une dispersion faible ; un établi, une
    moquette ou une photo de pièce en situation a des bords très variés.
    """
    # Bande de 3 px : c'est là que se lit le cadre du site d'origine. Plus
    # large, la pièce elle-même entre dans l'échantillon et fausse la mesure
    # (un manche qui touche le bord suffisait à annuler le détourage).
    px = _bords(img, bande=2).astype(np.float32)
    med = np.median(px, axis=0)
    ecart = float(np.mean(np.std(px, axis=0)))
    # écart à la médiane : un bord uni reste proche de sa couleur médiane
    dist = float(np.mean(np.abs(px - med)))
    # Fond de studio franc seulement : bord proche d'une couleur unique. Les
    # photos sur établi, métal brossé, carrelage ou papier kraft ont un bord
    # trop dispersé pour qu'un détourage soit propre — elles gardent leur
    # propre fond, posé sur le cadre commun. Mieux vaut un rectangle net
    # qu'une pièce rongée.
    # Un bord de 2 px peut être le liseré noir du site d'origine : on complète
    # par la bande à 5 % de l'image, qui est le cadre réel des photos produit.
    px5 = _bords(img, bande=max(4, min(img.height, img.width) // 20)).astype(np.float32)
    med5 = np.median(px5, axis=0)
    dist5 = float(np.mean(np.abs(px5 - med5)))
    ecart5 = float(np.mean(np.std(px5, axis=0)))
    # 18 / 22 : seuls les fonds de studio francs passent. Un carton photographié
    # au flash a un bord trop varié pour un détourage propre ; il garde son
    # propre fond, posé sur le cadre commun.
    uniforme = min(dist, dist5) < 18.0 and min(ecart, ecart5) < 22.0
    if dist5 < dist:
        med, ecart, dist = med5, ecart5, dist5
    # tolérance serrée : un fond de studio doit être détaché au plus près, sans
    # emporter les reflets de la pièce (une tolérance large rongeait la pièce
    # et laissait un liseré blanc).
    # la tolérance suit la dispersion du bord, mais sans jamais dépasser le
    # tiers de cette dispersion : un fond très grainé se détoure proprement,
    # un fond « un peu uni » ne se fait pas avaler.
    tolerance = max(16.0, min(34.0, ecart * 0.9))
    return Fond(uniforme=uniforme, couleur=tuple(int(v) for v in med), tolerance=tolerance)


def detourer(img: Image.Image, fond: Fond) -> tuple[Image.Image, float]:
    """Rend transparent le fond uni, en gardant la pièce entière.

    Le masque est adouci (flou) puis érodé très légèrement : les pixels
    mitoyens du fond, souvent sales, ne laissent pas de liseré gris.
    """
    a = np.asarray(img.convert("RGB"), dtype=np.int16)
    ref = np.array(fond.couleur, dtype=np.int16)
    dist = np.sqrt(((a - ref) ** 2).sum(axis=2)).astype(np.float32)
    seuil = fond.tolerance
    # 0 = fond, 1 = pièce ; transition douce sur 12 % autour du seuil
    masque = np.nan_to_num(np.clip((dist - seuil) / (seuil * 0.30 + 1e-6), 0.0, 1.0), nan=0.0)
    # une pièce ne se détache pas en mouchetures : on garde le cœur du masque,
    # puis on adoucit seulement son contour.
    # Le cœur du masque est nettoyé par une ouverture morphologique large
    # (érosion puis dilatation) : les mouchetures disparaissent, la pièce et
    # son ombre restent. Puis on dilate un peu pour récupérer le contour exact,
    # et on adoucit d'un pixel.
    noyau = Image.fromarray((masque > 0.5).astype(np.uint8) * 255, mode="L")
    k = 5
    noyau = noyau.filter(ImageFilter.MinFilter(k))
    noyau = noyau.filter(ImageFilter.MaxFilter(k + 2))
    masque = np.asarray(noyau, dtype=np.float32) / 255.0
    m = Image.fromarray(np.nan_to_num(masque * 255).astype(np.uint8), mode="L").filter(ImageFilter.GaussianBlur(0.8))
    # une pièce doit rester : si le détourage vide presque tout, on l'annule
    marge = np.asarray(m, dtype=np.float32) / 255.0
    # Un détourage réussi laisse la pièce minoritaire mais bien présente. Trop
    # peu de pixels gardés = le fond n'était pas uni (bruit, dégradé) ; trop =
    # rien n'a été détaché. Dans les deux cas on garde la photo telle quelle.
    part = float(marge.mean())
    if part < 0.12 or part > 0.97:
        return img.convert("RGBA"), 0.0
    # Deux essais ratés valent mieux qu'un rectangle gris : si le masque a
    # rongé la pièce (le fond et la pièce se ressemblent), on abandonne le
    # détourage pour cette photo et on la garde telle quelle sur le cadre.
    # Mesure : la teinte médiane de la pièce doit rester proche de celle de la
    # photo d'origine, et la pièce doit rester majoritairement opaque.
    garde = marge > 0.6
    if garde.sum() < 64:
        return img.convert("RGBA"), 0.0
    # Le détourage ne vaut que s'il nettoie vraiment : sur une photo déjà
    # correcte, il ne doit retirer qu'une part modeste (le fond). S'il retire
    # plus de 55 % de l'image, c'est le fond qui n'était pas uni — la photo
    # garde son propre fond plutôt que d'être mitée.
    if part < 0.45 or part > 0.94:
        return img.convert("RGBA"), 0.0
    # Fond moucheté (carrelage, poussière, papier kraft) : le masque découpe
    # des dizaines de petits îlots. On compte les paquets de pièce ; au-delà
    # de 24, le détourage n'apporte rien de propre et on garde la photo.
    # Le détourage ne s'applique qu'à un fond vraiment uni. Ces photos ont
    # souvent un carton grainé, une grille ou un papier kraft : le masque y
    # laisse des taches et des halos. On mesure donc la dispersion du bord
    # autour de la couleur du fond ; au-delà du seuil, la photo garde son
    # propre fond sur le cadre commun — nette, plutôt que mitée.
    if _bord_homogene(img, fond) < 0.52:
        return img.convert("RGBA"), 0.0
    # On ne garde que les paquets assez gros pour être une pièce ou une ombre.
    marge = _garder_gros_paquets(marge, part_min=0.02)
    part = float(marge.mean())
    if part < 0.05:
        return img.convert("RGBA"), 0.0
    # Vérification finale : après détourage, la pièce gardée doit avoir un
    # contour net et un intérieur cohérent. On mesure la dispersion de la
    # luminance à l'intérieur du masque ; si elle est très élevée, le masque a
    # découpé au hasard (carton au flash, métal brossé) et on garde la photo.
    lum = np.asarray(img.convert("L"), dtype=np.float32)
    dedans = marge > 0.9
    if dedans.sum() > 256:
        dispersion = float(np.std(lum[dedans]))
        # Une pièce photographiée sur fond uni a un intérieur cohérent. Un
        # carton au flash, un métal brossé mélangent fond et pièce : la
        # dispersion monte très haut et le détourage est abandonné.
        if dispersion > 42.0:
            return img.convert("RGBA"), 0.0
    rgba = img.convert("RGBA")
    rgba.putalpha(m)
    return rgba, part


def _garder_gros_paquets(marge: np.ndarray, part_min: float = 0.02) -> np.ndarray:
    """Supprime les petits îlots du masque (mouchetures d'un fond granuleux).

    Étiquetage en deux passes sur une grille réduite : une pièce, son ombre et
    le sac qui l'accompagne passent ; les dizaines de mouchetures tombent.
    """
    petit = marge[::2, ::2] > 0.5
    h, w = petit.shape
    etiquettes = np.zeros((h, w), dtype=np.int32)
    suivante = 1
    for y in range(h):
        for x in range(w):
            if not petit[y, x]:
                continue
            haut = etiquettes[y - 1, x] if y > 0 else 0
            gauche = etiquettes[y, x - 1] if x > 0 else 0
            if haut and gauche:
                etiquettes[y, x] = min(haut, gauche)
                if haut != gauche:
                    etiquettes[etiquettes == max(haut, gauche)] = min(haut, gauche)
            elif haut or gauche:
                etiquettes[y, x] = haut or gauche
            else:
                etiquettes[y, x] = suivante
                suivante += 1
    if suivante <= 1:
        return marge
    tailles = np.bincount(etiquettes.ravel())
    seuil = max(16, int(tailles[1:].sum() * part_min))
    gardees = {i for i in range(1, len(tailles)) if tailles[i] >= seuil}
    grille = np.isin(etiquettes, list(gardees)).astype(np.uint8) * 255
    plein = np.asarray(Image.fromarray(grille, mode="L").resize((marge.shape[1], marge.shape[0]), Image.NEAREST), dtype=np.float32) / 255.0
    return marge * plein


def _compter_paquets(masque: np.ndarray, taille_min: int = 400) -> int:
    """Compte les paquets de pixels gardés (pièce, îlots, mouchetures).

    Étiquetage en deux passes sur une grille réduite : assez pour distinguer
    « une pièce » de « un fond moucheté », sans dépendance externe.
    """
    m = masque[::2, ::2]
    h, w = m.shape
    etiquettes = np.zeros((h, w), dtype=np.int32)
    suivante = 1
    for y in range(h):
        ligne = m[y]
        for x in range(w):
            if not ligne[x]:
                continue
            haut = etiquettes[y - 1, x] if y > 0 else 0
            gauche = etiquettes[y, x - 1] if x > 0 else 0
            if haut and gauche:
                etiquettes[y, x] = min(haut, gauche)
                if haut != gauche:
                    etiquettes[etiquettes == max(haut, gauche)] = min(haut, gauche)
            elif haut or gauche:
                etiquettes[y, x] = haut or gauche
            else:
                etiquettes[y, x] = suivante
                suivante += 1
    if suivante <= 1:
        return 0
    tailles = np.bincount(etiquettes.ravel())
    return int(np.sum(tailles[1:] >= taille_min // 4))


def _bord_homogene(img: Image.Image, fond: Fond) -> float:
    """Part des pixels du bord qui sont bien de la couleur du fond.

    Un fond de studio : plus de 90 % du bord est uniforme. Un carton grainé,
    un établi, un carrelage : le bord est un mélange. C'est cette mesure — et
    non la dispersion globale — qui décide si un détourage sera propre.
    """
    px = _bords(img, bande=max(4, min(img.height, img.width) // 20)).astype(np.float32)
    ref = np.array(fond.couleur, dtype=np.float32)
    dist = np.sqrt(((px - ref) ** 2).sum(axis=1))
    return float(np.mean(dist <= fond.tolerance))


def boite_piece(img: Image.Image) -> tuple[int, int, int, int]:
    """Boîte englobante de la pièce (les pixels transparents sont ignorés)."""
    if img.mode != "RGBA":
        return (0, 0, img.width, img.height)
    alpha = np.asarray(img.getchannel("A"))
    lignes = np.where(alpha.max(axis=1) > 8)[0]
    colonnes = np.where(alpha.max(axis=0) > 8)[0]
    if len(lignes) == 0 or len(colonnes) == 0:
        return (0, 0, img.width, img.height)
    return (int(colonnes[0]), int(lignes[0]), int(colonnes[-1]) + 1, int(lignes[-1]) + 1)


# ── cadre commun ─────────────────────────────────────────────────────────────


def fond_technique(side: int = SIDE) -> Image.Image:
    """Dégradé clair + trame fine, identique pour toutes les fiches."""
    y = np.linspace(0.0, 1.0, side, dtype=np.float32)[:, None]
    haut = np.array(BG_TOP, dtype=np.float32)
    bas = np.array(BG_BOTTOM, dtype=np.float32)
    degrade = haut[None, :] * (1 - y) + bas[None, :] * y
    arr = np.repeat(degrade[:, None, :], side, axis=1).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGB")

    trame = Image.new("RGB", (side, side), (0, 0, 0))
    d = ImageDraw.Draw(trame)
    pas = side // 24
    for i in range(0, side + pas, pas):
        d.line([(i, 0), (i, side)], fill=(6, 6, 6))
        d.line([(0, i), (side, i)], fill=(6, 6, 6))
    trame = trame.convert("L").filter(ImageFilter.GaussianBlur(0.6))
    calque = Image.new("RGB", (side, side), GRID)
    img = Image.composite(calque, img, trame.point(lambda v: int(v * 0.10)))
    return img


def filigrane(cadre: Image.Image, marque: Image.Image) -> Image.Image:
    """Marque en filigrane dans le coin bas, comme sur un cartouche."""
    m = marque.copy()
    cible = int(cadre.width * 0.17)
    m.thumbnail((cible, cible), Image.LANCZOS)
    alpha = m.getchannel("A").point(lambda v: int(v * 0.30)) if m.mode == "RGBA" else None
    if alpha is None:
        m = m.convert("RGBA")
        alpha = m.getchannel("A").point(lambda v: int(v * 0.30))
    m.putalpha(alpha)
    x = cadre.width - m.width - int(cadre.width * 0.055)
    y = cadre.height - m.height - int(cadre.height * 0.055)
    cadre.alpha_composite(m, (x, y))
    return cadre


def composer(photo: Image.Image, marque: Image.Image, fond: Fond) -> tuple[Image.Image, bool]:
    """Fiche finale : fond technique + photo qui remplit le carré + filigrane."""
    """Assemble la fiche : cadre technique + photo posée + filigrane."""
    cadre = fond_technique().convert("RGBA")

    # Le détourage n'est pas activé : sur ce fonds de photos (cartons grainés,
    # métal brossé, scans), il laisse des taches grises plus gênantes que le
    # fond d'origine. La photo est posée telle quelle, cadrée, sur le cadre
    # commun ; la fonction reste dans le fichier, désactivée par défaut.
    travail = photo.convert("RGBA")
    detoure = False
    gauche, haut, droite, bas = boite_piece(travail)
    travail = travail.crop((gauche, haut, droite, bas))
    if travail.width == 0 or travail.height == 0:
        travail = photo.convert("RGBA")

    # La photo remplit le carré : elle est recadrée au format 1:1 autour de son
    # centre (les pièces sont centrées sur les photos produit), jamais coupée
    # sur les bords utiles. Une photo panoramique gagne en taille, une photo
    # haute aussi, et toutes occupent la même surface.
    # La photo remplit la zone utile par le **plus petit** facteur des deux :
    # elle entière reste visible, sans bandes vides sur les côtés. Un carton
    # très large garde ses marges latérales, une pièce haute garde ses marges
    # hautes et basses — mais le fond commun, lui, est le même partout.
    utile = int(SIDE * (1 - 2 * PAD))
    echelle = min(utile / travail.width, utile / travail.height)
    taille = (max(1, round(travail.width * echelle)), max(1, round(travail.height * echelle)))
    if taille != travail.size:
        travail = travail.resize(taille, Image.LANCZOS)

    x = (SIDE - travail.width) // 2
    y = (SIDE - travail.height) // 2
    # ombre douce sous la pièce : elle décolle du fond sans dessiner de cadre
    if detoure:
        ombre = Image.new("RGBA", travail.size, (0, 0, 0, 0))
        ombre.paste((28, 45, 78, 70), (0, 0), travail.getchannel("A"))
        ombre = ombre.filter(ImageFilter.GaussianBlur(14))
        cadre.alpha_composite(ombre, (x + 4, y + 10))
    cadre.alpha_composite(travail, (x, y))
    # liseré fin autour de la photo : le rectangle devient un cartouche voulu
    ImageDraw.Draw(cadre).rectangle(
        [x - 1, y - 1, x + travail.width, y + travail.height],
        outline=ACCENT + (58,), width=2,
    )

    # filet intérieur du cartouche
    d = ImageDraw.Draw(cadre)
    marge = int(SIDE * 0.012)
    d.rectangle([marge, marge, SIDE - marge - 1, SIDE - marge - 1],
                outline=ACCENT + (46,), width=max(1, SIDE // 600))

    cadre = filigrane(cadre, marque)
    return cadre.convert("RGB"), detoure


# ── exécution ────────────────────────────────────────────────────────────────


def photos() -> list[str]:
    return sorted(f for f in os.listdir(SRC_DIR) if f.lower().endswith((".jpg", ".jpeg")))


def diagnostic() -> None:
    marque = Image.open(MARK_PATH)
    unis = charges = 0
    petit = 0
    for nom in photos():
        try:
            img = Image.open(os.path.join(SRC_DIR, nom))
            img.load()
        except Exception as exc:  # fichier illisible : on le dit, on continue
            print(f"  illisible : {nom} ({exc})")
            continue
        fond = analyser_fond(img)
        unis += int(fond.uniforme)
        charges += int(not fond.uniforme)
        petit += int(max(img.size) < 500)
    total = len(photos())
    print(json.dumps({
        "photos": int(total),
        "fond_uni_detourable": unis,
        "fond_charge_garde_tel_quel": charges,
        "photos_petites_moins_de_500px": petit,
    }, ensure_ascii=False, indent=2))


def produire(dossier: str, limite: int | None = None) -> None:
    os.makedirs(dossier, exist_ok=True)
    marque = Image.open(MARK_PATH).convert("RGBA")
    liste = photos()
    if limite:
        liste = liste[:limite]
    rapport = []
    for i, nom in enumerate(liste, 1):
        try:
            img = Image.open(os.path.join(SRC_DIR, nom))
            img.load()
        except Exception as exc:
            rapport.append({"fichier": nom, "erreur": str(exc)})
            continue
        fond = analyser_fond(img)
        sortie, detoure = composer(img, marque, fond)
        chemin = os.path.join(dossier, nom)
        sortie.save(chemin, "JPEG", quality=72, optimize=True, progressive=True)
        rapport.append({
            "fichier": nom,
            "source": [int(img.width), int(img.height)],
            "detoure": bool(detoure),
            "octets": os.path.getsize(chemin),
        })
        if i % 100 == 0:
            print(f"  {i}/{len(liste)}", flush=True)
    with io.open(os.path.join(dossier, "_rapport.json"), "w", encoding="utf-8") as f:
        json.dump(rapport, f, ensure_ascii=False, indent=1)
    print(f"terminé : {len(liste)} photos dans {dossier}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true", help="diagnostic seulement")
    ap.add_argument("--out", help="dossier de sortie")
    ap.add_argument("--limite", type=int, default=None, help="ne traiter que N photos (essai)")
    args = ap.parse_args()
    if args.check:
        diagnostic()
        return 0
    if not args.out:
        ap.error("--out est obligatoire pour produire")
    produire(args.out, args.limite)
    return 0


if __name__ == "__main__":
    sys.exit(main())
