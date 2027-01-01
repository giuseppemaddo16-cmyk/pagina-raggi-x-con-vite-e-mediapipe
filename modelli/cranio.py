"""Crea public/cranio.glb: nodi "cranio" e "mandibola" (perno sul condilo).

Misure in centimetri, nello spazio del viso canonico di MediaPipe:
x verso sinistra della persona, y in alto, z fuori dal viso.
"""
import sys
import numpy as np
import trimesh
from comune import (V, arcata, capsula, curva, ellissoide, esporta, griglia, lamina, nuvola, superficie, togli, unisci)

PASSO = 0.1
PERNO = (0, 0.5, -2.6)


def cranio():
    lo, hi = V(-8.4, -6, -14), V(8.4, 13, 7)
    x, y, z = griglia(lo, hi, PASSO)
    p = (np.abs(x), y, z)

    # Scatola cranica
    d = ellissoide(p, (0, 5.5, -1.8), (6.1, 5.9, 6.5))
    d = unisci(d, ellissoide(p, (1.2, 5.3, -5.4), (5.9, 6.2, 6.9)), 1.5)
    d = unisci(d, ellissoide(p, (0, 3.2, -8.2), (4.8, 4.2, 4.4)), 1.5)
    d = unisci(d, ellissoide(p, (0, 1.3, -5.0), (6.0, 3.2, 5.0)), 1.2)
    d = -unisci(-d, y + 1.5 - 0.10 * (z + 8), 1.0)  # base piatta
    d = unisci(d, ellissoide(p, (0, 0.6, -0.8), (3.0, 2.4, 2.6)), 1.0)
    # Fossa temporale
    d = togli(d, ellissoide(p, (8.0, 2.4, 0.7), (2.6, 3.9, 3.0)), 1.0)
    # Mascella
    d = unisci(d, ellissoide(p, (0, -0.9, 1.9), (2.9, 3.0, 2.7)), 0.8)
    gengiva = curva([(0, -2.9, 3.85, 0.68), (1.5, -2.9, 3.4, 0.68), (2.55, -2.8, 1.9, 0.75), (2.9, -2.7, -0.2, 0.72)])
    d = unisci(d, nuvola(p, gengiva), 0.5)
    # Arcate sopraccigliari e bordo esterno dell'orbita
    d = unisci(d, nuvola(p, curva([(0.3, 4.0, 4.35, 0.6), (2.3, 4.75, 4.3, 0.55), (4.1, 4.6, 3.5, 0.5),
                                   (5.15, 3.3, 2.5, 0.45), (5.1, 1.2, 2.3, 0.5)], 60)), 0.7)
    # Zigomo: lamina fra il bordo dell'orbita e la mascella
    sopra = curva([(5.15, 1.5, 2.1, 0.42), (4.6, 0.75, 3.0, 0.45), (3.3, 0.5, 3.6, 0.42), (1.9, 1.1, 3.8, 0.38)])
    sotto = curva([(5.4, -0.3, 1.4, 0.38), (4.7, -1.0, 2.3, 0.45), (3.4, -1.8, 2.8, 0.45), (2.2, -2.0, 3.2, 0.45)])
    d = unisci(d, nuvola(p, lamina(sopra, sotto)), 0.5)
    arco = curva([(5.2, 0.3, 2.0, 0.34), (6.2, 0.2, 0.5, 0.28), (6.5, 0.4, -1.4, 0.27), (6.15, 0.8, -3.0, 0.34),
                  (5.6, 0.9, -4.0, 0.4)], 50)
    d = unisci(d, nuvola(p, lamina(arco, arco + np.array([0, -0.55, 0, 0]), 8)), 0.4)
    # Naso: ossa nasali e processo frontale della mascella
    centro = curva([(0.1, 3.6, 4.3, 0.45), (0.15, 2.4, 4.5, 0.4), (0.2, 1.2, 5.1, 0.34)], 24)
    fianco = curva([(1.25, 3.2, 3.7, 0.42), (1.45, 1.6, 3.7, 0.42), (1.75, -0.6, 3.5, 0.45)], 24)
    d = unisci(d, nuvola(p, lamina(centro, fianco)), 0.35)
    # Mastoide, pterigoidi
    d = unisci(d, capsula(p, (5.0, 0.2, -5.0), (4.7, -2.0, -4.5), 1.15, 0.6), 0.9)
    d = unisci(d, nuvola(p, curva([(1.5, 0.0, -0.9, 0.45), (1.55, -1.4, -0.8, 0.3), (1.6, -2.7, -0.7, 0.25)])), 0.4)

    # Orbite: imbuti dal bordo quadrato che convergono all'indietro
    t = np.clip((z + 1.6) / 5.4, 0.02, 1.25)
    cx, cy, r = 1.5 + 1.75 * t, 2.5 + 0.12 * t, 0.3 + 1.46 * t ** 0.75
    u, v = np.abs(p[0] - cx) / 1.06, np.abs(y - cy + 0.14 * (p[0] - cx)) / 0.95
    d = togli(d, np.maximum(((u ** 2.8 + v ** 2.8) ** (1 / 2.8) - r) * 0.85, -1.6 - z), 0.22)
    # Apertura del naso, a pera, con il setto
    naso = unisci(ellissoide(p, (0.58, -0.75, 4.2), (0.72, 0.85, 3.2)),
                  ellissoide(p, (0, 0.35, 4.2), (0.72, 1.15, 3.0)), 0.3)
    d = togli(d, naso, 0.15)
    setto = np.maximum(np.maximum(p[0] - 0.09, np.abs(y + 0.2) - 1.5), np.maximum(z - 3.7, 1.0 - z))
    d = np.minimum(d, setto)
    d = unisci(d, capsula(p, (0, -1.75, 3.6), (0, -1.65, 4.75), 0.3, 0.12), 0.2)
    # Fossa canina, palato, foro occipitale
    d = togli(d, ellissoide(p, (2.9, -0.9, 4.3), (0.8, 0.7, 0.7)), 0.6)
    d = togli(d, ellissoide(p, (0, -3.8, 0.9), (2.0, 1.3, 2.5)), 0.4)
    d = togli(d, ellissoide(p, (0, -1.8, -6.3), (1.5, 1.5, 1.7)), 0.3)

    m = superficie(d, lo, PASSO, 30000, 1.0)
    return trimesh.util.concatenate([m, arcata(4.5, 3.0, -0.5, -2.7, -4.6, 1.0)])


def mandibola():
    lo, hi = V(-7, -10, -4.5), V(7, 2, 6)
    passo = 0.08
    x, y, z = griglia(lo, hi, passo)
    p = (np.abs(x), y, z)
    alveoli = curva([(0, -5.75, 3.7, 0.55), (1.3, -5.75, 3.3, 0.55), (2.4, -5.7, 1.9, 0.6), (2.95, -5.5, 0.0, 0.58),
                     (3.9, -4.9, -1.2, 0.4)], 60)
    bordo = curva([(0, -8.2, 4.0, 0.5), (1.7, -8.1, 3.5, 0.5), (3.3, -7.8, 1.9, 0.46), (4.6, -6.9, -0.4, 0.42),
                   (5.15, -5.6, -2.1, 0.4)], 60)
    d = nuvola(p, lamina(alveoli, bordo, 30, 0.12))
    d = unisci(d, ellissoide(p, (0, -8.0, 4.25), (1.1, 0.7, 0.5)), 0.5)
    d = unisci(d, ellissoide(p, (1.1, -8.3, 4.0), (0.6, 0.4, 0.5)), 0.4)
    # Ramo: lamina fra l'angolo, il condilo e il processo coronoideo
    dietro = curva([(5.15, -5.6, -2.1, 0.4), (5.2, -3.9, -2.45, 0.36), (5.25, -1.3, -2.6, 0.32)], 40)
    davanti = curva([(4.1, -5.6, 0.1, 0.4), (4.55, -3.9, -0.1, 0.32), (4.85, -1.3, -0.3, 0.26)], 40)
    d = unisci(d, nuvola(p, lamina(dietro, davanti, 26, 0.25)), 0.5)
    d = unisci(d, capsula(p, (5.25, -1.3, -2.6), (5.3, 0.2, -2.65), 0.4, 0.32), 0.3)
    d = unisci(d, capsula(p, (4.88, -1.4, -0.45), (5.0, 0.0, -0.25), 0.4, 0.14), 0.3)
    d = unisci(d, ellissoide(p, (5.3, 0.4, -2.6), (0.95, 0.4, 0.42)), 0.3)
    m = superficie(d, lo, passo, 13000, 1.0)
    return trimesh.util.concatenate([m, arcata(4.15, 2.75, -0.6, -5.95, -4.15, 0.92)])


esporta({'cranio': (cranio(), (0, 0, 0)), 'mandibola': (mandibola(), PERNO)}, sys.argv[1])
