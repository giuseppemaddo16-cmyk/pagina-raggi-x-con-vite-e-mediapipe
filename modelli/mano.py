"""Crea public/mano.glb: un nodo per osso.

Ossa lunghe (osso_A_B, dal punto A al punto B di MediaPipe): origine alla base,
lunghezza 1 lungo +y, spessori in frazioni della grandezza della mano, dorso verso +z.
Carpo (carpo_*): un solo sistema centrato sul polso, in frazioni della mano,
x verso il mignolo, y verso le dita, z verso il dorso. Il trapezio invece è centrato
su sé stesso, perché segue la base del pollice.
"""
import sys
import numpy as np
import trimesh
from comune import esporta

LATI = 20
liscio = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))


def osso_lungo(base, corpo, testa, tipo, lunghezza):
    """Raggi in cm (mano da 9,5 cm), lunghezza tipica in cm."""
    n = 34
    t = (1 - np.cos(np.linspace(0, np.pi, n))) / 2
    v = []
    for s in t:
        r = corpo + (base - corpo) * (1 - liscio(0.0, 0.30, s)) + (testa - corpo) * liscio(0.68, 0.90, s)
        if tipo == 'punta':  # falange distale: ciuffo a spatola
            r = corpo + (base - corpo) * (1 - liscio(0.0, 0.38, s)) + (testa - corpo) * liscio(0.62, 0.86, s)
        # estremità arrotondate
        giu, su = base * 0.55 / lunghezza, testa * (1.0 if tipo == 'meta' else 0.75) / lunghezza
        if s < giu:
            r *= np.sqrt(max(0, 1 - ((giu - s) / giu) ** 2)) ** 0.7
        if s > 1 - su:
            r *= np.sqrt(max(0, 1 - ((s - 1 + su) / su) ** 2)) ** 0.8
        fine = liscio(0.72, 0.95, s)
        for j in range(LATI):
            a = 2 * np.pi * j / LATI
            c, h = np.cos(a), np.sin(a)
            rx = r * (1.0 if tipo == 'meta' else 1.14)
            rz = r * (1.0 if tipo == 'meta' else 0.84)
            if tipo == 'punta':
                rz *= 1 - 0.45 * fine
            k = 1.0
            if tipo == 'falange':  # due condili: solco in mezzo alla testa
                k -= 0.20 * fine * np.exp(-(c / 0.35) ** 2)
            if h < 0:  # lato palmo più piatto
                k *= 1 - 0.18 * abs(h) * (1 - fine)
            arco = (0.16 if tipo == 'meta' else 0.10) * np.sin(np.pi * s) * corpo * 1.6
            v.append([rx * c * k / 9.5, s, (rz * h * k + arco) / 9.5])
    f = []
    for i in range(n - 1):
        for j in range(LATI):
            a, b = i * LATI + j, i * LATI + (j + 1) % LATI
            f += [[a, a + LATI, b], [b, a + LATI, b + LATI]]
    m = trimesh.Trimesh(v, f, process=True)
    m.fix_normals()
    # Normali calcolate con le proporzioni vere, poi riportate nello spazio a lunghezza 1
    vero = m.copy()
    vero.vertices = m.vertices * [9.5, lunghezza, 9.5]
    q = vero.vertex_normals * [9.5, lunghezza, 9.5]
    m.vertex_normals = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
    return m


def sasso(centro, raggi, seme, giro=0):
    """Osso del carpo: ellissoide irregolare."""
    m = trimesh.creation.icosphere(subdivisions=3)
    u = m.vertices.copy()
    caso = np.random.default_rng(seme)
    k = np.ones(len(u))
    for _ in range(7):
        asse = caso.normal(size=3)
        asse /= np.linalg.norm(asse)
        k -= caso.uniform(0.08, 0.2) * np.exp(-((1 - u @ asse) / 0.22))
    q = np.sign(u) * np.abs(u) ** 0.85 * k[:, None] * raggi
    c, s = np.cos(giro), np.sin(giro)
    q[:, :2] = q[:, :2] @ np.array([[c, s], [-s, c]])
    m = trimesh.Trimesh(q + centro, m.faces, process=True)
    m.fix_normals()
    return m


# base, corpo, testa (raggi in cm), lunghezza in cm
META = {(1, 2): (0.78, 0.46, 0.74, 4.6), (0, 5): (0.86, 0.43, 0.74, 6.8), (0, 9): (0.82, 0.43, 0.74, 6.5),
        (0, 13): (0.68, 0.36, 0.66, 5.8), (0, 17): (0.68, 0.36, 0.62, 5.3)}
FALANGI = {(2, 3): (0.74, 0.44, 0.60, 3.2), (5, 6): (0.78, 0.45, 0.60, 4.0), (9, 10): (0.80, 0.46, 0.62, 4.5),
           (13, 14): (0.74, 0.42, 0.58, 4.2), (17, 18): (0.64, 0.36, 0.50, 3.3),
           (6, 7): (0.62, 0.37, 0.50, 2.3), (10, 11): (0.64, 0.38, 0.52, 2.7), (14, 15): (0.60, 0.36, 0.49, 2.6),
           (18, 19): (0.50, 0.30, 0.41, 1.9)}
PUNTE = {(3, 4): (0.66, 0.38, 0.50, 2.3), (7, 8): (0.52, 0.28, 0.40, 1.8), (11, 12): (0.54, 0.29, 0.42, 1.9),
         (15, 16): (0.52, 0.28, 0.40, 1.9), (19, 20): (0.44, 0.24, 0.34, 1.7)}
CARPO = {'scafoide': ((-0.155, 0.110, 0), (0.115, 0.076, 0.07), -0.6), 'semilunare': ((-0.010, 0.065, 0), (0.080, 0.078, 0.072), 0),
         'piramidale': ((0.135, 0.095, 0), (0.080, 0.068, 0.06), 0.5), 'pisiforme': ((0.185, 0.120, -0.075), (0.046, 0.050, 0.04), 0),
         'trapezio': ((0, 0, 0), (0.088, 0.080, 0.07), -0.5), 'trapezoide': ((-0.130, 0.232, 0.01), (0.070, 0.066, 0.06), 0),
         'capitato': ((0.005, 0.205, 0), (0.078, 0.100, 0.072), 0), 'uncinato': ((0.145, 0.210, 0), (0.082, 0.085, 0.068), 0.3)}

pezzi = {}
for gruppo, tipo in ((META, 'meta'), (FALANGI, 'falange'), (PUNTE, 'punta')):
    for (a, b), (r0, r1, r2, lunghezza) in gruppo.items():
        pezzi[f'osso_{a}_{b}'] = (osso_lungo(r0, r1, r2, tipo, lunghezza), (0, 0, 0))
for i, (nome, (c, r, giro)) in enumerate(CARPO.items()):
    pezzi[f'carpo_{nome}'] = (sasso(np.array(c), np.array(r), i + 3, giro), (0, 0, 0))
assert len(pezzi) == 27, 'la mano ha 27 ossa'
esporta(pezzi, sys.argv[1])
