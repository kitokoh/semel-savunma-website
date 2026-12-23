#!/usr/bin/env python3
"""Visuels de catégorie pour les fiches sans photo produit.

Quand aucune photo produit n'existe (site d'origine, kkairis, web), la fiche
reçoit le visuel de sa famille : même cadre que les autres visuels du
catalogue (carré 760 px, fond dégradé + trame technique, filigrane Semel) et
un pictogramme au trait bleu Semel. Aucune pièce n'est inventée : c'est un
pictogramme de famille, pas une photo.

    python scripts/python/visuel_categorie.py [dossier_sortie]

Écrit `categorie-<famille>.jpg` pour chaque famille connue et affiche un
bilan JSON sur stdout.
"""
from __future__ import annotations

import json
import math
import os
import sys

from PIL import Image, ImageDraw

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import visuel_upload as vu  # noqa: E402

SIDE = vu.SIDE
BLEU = vu.ACCENT
SS = 2  # suréchantillonnage pour des traits nets
CX, CY = 380, 336  # centre du pictogramme


class Toile:
    """Dessine en coordonnées 760 px sur un canevas suréchantillonné."""

    def __init__(self, draw: ImageDraw.ImageDraw, s: int):
        self.d = draw
        self.s = s

    def p(self, x: float, y: float) -> tuple[float, float]:
        return ((CX + x) * self.s, (CY + y) * self.s)

    def ligne(self, pts, w=9, ferme=False, fill=BLEU):
        pp = [self.p(x, y) for x, y in pts]
        if ferme:
            pp.append(pp[0])
        width = max(1, round(w * self.s))
        self.d.line(pp, fill=fill, width=width, joint="curve")
        r = width / 2
        for x, y in (pp[0], pp[-1]):
            self.d.ellipse([x - r, y - r, x + r, y + r], fill=fill)

    def cercle(self, x, y, r, w=9, outline=BLEU, fill=None):
        px, py = self.p(x, y)
        rr = r * self.s
        self.d.ellipse(
            [px - rr, py - rr, px + rr, py + rr],
            outline=outline,
            width=max(1, round(w * self.s)) if outline is not None else 0,
            fill=fill,
        )

    def rr(self, x0, y0, x1, y1, r, w=9):
        px0, py0 = self.p(x0, y0)
        px1, py1 = self.p(x1, y1)
        self.d.rounded_rectangle(
            [px0, py0, px1, py1],
            radius=r * self.s,
            outline=BLEU,
            width=max(1, round(w * self.s)),
        )


def icone_mecanique(t: Toile):
    t.cercle(0, 0, 52)
    t.cercle(0, 0, 22)
    for k in range(8):
        a = k * math.pi / 4
        t.ligne(
            [
                (math.cos(a) * 62, math.sin(a) * 62),
                (math.cos(a) * 80, math.sin(a) * 80),
            ],
            10,
        )


def icone_hydraulique(t: Toile):
    r, cyc, haut = 52, 20, -72
    pts = []
    for i in range(21):
        u = i / 20
        pts.append((r * (u**0.7), haut + u * (cyc - haut)))
    for i in range(1, 21):
        a = i * math.pi / 20
        pts.append((r * math.cos(a), cyc + r * math.sin(a)))
    for i in range(20, -1, -1):
        u = i / 20
        pts.append((-r * (u**0.7), haut + u * (cyc - haut)))
    t.ligne(pts, 9, ferme=True)


def icone_electromecanique(t: Toile):
    t.rr(-52, -52, 52, 52, 14)
    t.rr(-24, -24, 24, 24, 5)
    for k in (-28, 0, 28):
        t.ligne([(-52, k), (-78, k)], 9)
        t.ligne([(52, k), (78, k)], 9)
        t.ligne([(k, -52), (k, -78)], 9)
        t.ligne([(k, 52), (k, 78)], 9)


def icone_electronique(t: Toile):
    t.ligne([(14, -80), (-42, 6), (-6, 6), (-14, 80), (44, -8), (8, -8)], 9, ferme=True)


def icone_structure(t: Toile):
    t.ligne([(0, -76), (66, -38), (66, 38), (0, 76), (-66, 38), (-66, -38)], 9, ferme=True)
    t.ligne([(-66, -38), (0, 0), (66, -38)], 9)
    t.ligne([(0, 0), (0, 76)], 9)


def icone_moteur(t: Toile):
    t.rr(-42, -78, 42, -14, 10)
    t.ligne([(-26, -58), (26, -58)], 8)
    t.ligne([(-26, -40), (26, -40)], 8)
    t.cercle(0, 4, 14)
    t.ligne([(-12, 14), (-24, 76)], 9)
    t.ligne([(12, 14), (24, 76)], 9)
    t.ligne([(-24, 76), (24, 76)], 9)


def icone_logiciel(t: Toile):
    t.ligne([(-12, -56), (-58, 0), (-12, 56)], 9, ferme=True)
    t.ligne([(12, -56), (58, 0), (12, 56)], 9, ferme=True)
    t.ligne([(12, -60), (-12, 60)], 9)


def icone_transmission(t: Toile):
    for y, kx in ((-44, 24), (0, -24), (44, 16)):
        t.ligne([(-68, y), (68, y)], 9)
        t.cercle(kx, y, 14, fill=(255, 255, 255, 255))


ICONES = {
    "mecanique": icone_mecanique,
    "hydraulique": icone_hydraulique,
    "electromecanique": icone_electromecanique,
    "electronique": icone_electronique,
    "structure": icone_structure,
    "moteur": icone_moteur,
    "logiciel": icone_logiciel,
    "transmission": icone_transmission,
}


def composer(slug: str) -> Image.Image:
    base = vu.fond()  # RGBA 760 x 760

    calque = Image.new("RGBA", (SIDE * SS, SIDE * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(calque)
    r = 140
    d.ellipse(
        [(CX - r) * SS, (CY - r) * SS, (CX + r) * SS, (CY + r) * SS],
        fill=(255, 255, 255, 220),
        outline=(*BLEU, 40),
        width=round(2 * SS),
    )
    ICONES[slug](Toile(d, SS))
    base.alpha_composite(calque.resize((SIDE, SIDE), Image.LANCZOS))

    if os.path.exists(vu.MARQUE):
        marque = Image.open(vu.MARQUE).convert("RGBA")
        cible = int(SIDE * 0.17)
        marque.thumbnail((cible, cible), Image.LANCZOS)
        alpha = marque.split()[-1].point(lambda a: int(a * 0.5))
        marque.putalpha(alpha)
        coin = int(SIDE * 0.055)
        base.alpha_composite(marque, (SIDE - marque.width - coin, SIDE - marque.height - coin))
    return base.convert("RGB")


def main() -> int:
    racine = os.path.abspath(os.path.join(ICI, "..", ".."))
    sortie = sys.argv[1] if len(sys.argv) > 1 else os.path.join(racine, "client", "public", "images", "products")
    os.makedirs(sortie, exist_ok=True)
    fichiers = []
    for slug in ICONES:
        chemin = os.path.join(sortie, f"categorie-{slug}.jpg")
        composer(slug).save(chemin, "JPEG", quality=vu.QUALITY, optimize=True, progressive=True)
        fichiers.append(os.path.basename(chemin))
    print(json.dumps({"ok": True, "dossier": sortie, "fichiers": fichiers}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
