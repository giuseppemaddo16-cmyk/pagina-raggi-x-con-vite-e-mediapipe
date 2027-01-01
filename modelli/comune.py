"""Attrezzi comuni: forme implicite (SDF), unioni morbide ed esportazione."""
import numpy as np
import trimesh
import fast_simplification
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes


def V(*a):
    return np.array(a, dtype=np.float32)


def unisci(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def togli(a, b, k):
    return -unisci(-a, b, k)


def ellissoide(p, c, r):
    q = [(p[i] - c[i]) / r[i] for i in range(3)]
    k0 = np.sqrt(sum(x * x for x in q))
    k1 = np.sqrt(sum((x / r[i]) ** 2 for i, x in enumerate(q)))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def capsula(p, a, b, ra, rb=None, schiaccia=(1, 1, 1)):
    """Segmento arrotondato con raggio che cambia da ra a rb."""
    rb = ra if rb is None else rb
    s = schiaccia
    a = [a[i] * s[i] for i in range(3)]
    b = [b[i] * s[i] for i in range(3)]
    d = [b[i] - a[i] for i in range(3)]
    q = [p[i] * s[i] - a[i] for i in range(3)]
    t = np.clip(sum(q[i] * d[i] for i in range(3)) / max(sum(x * x for x in d), 1e-9), 0, 1)
    return np.sqrt(sum((q[i] - t * d[i]) ** 2 for i in range(3))) - (ra + (rb - ra) * t)


def curva(punti, n=40):
    """Curva liscia per i punti dati; ogni punto è (x, y, z, raggio)."""
    q = np.asarray(punti, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q[:, :3], axis=0), axis=1))])
    return CubicSpline(t, q)(np.linspace(0, t[-1], n))


def lamina(a, b, n=24, pancia=0.0):
    """Superficie tesa fra due curve; pancia > 0 la assottiglia in mezzo."""
    righe = []
    for s in np.linspace(0, 1, n):
        r = a * (1 - s) + b * s
        r[:, 3] *= 1 - pancia * 4 * s * (1 - s)
        righe.append(r)
    return np.concatenate(righe)


def nuvola(p, palline, limite=2.5):
    """Distanza da un insieme fitto di palline (x, y, z, raggio)."""
    forma = np.broadcast_shapes(*(np.shape(c) for c in p))
    q = np.stack([np.broadcast_to(c, forma).ravel() for c in p], 1)
    d, i = cKDTree(palline[:, :3]).query(q, k=6, distance_upper_bound=limite, workers=-1)
    raggi = np.append(palline[:, 3], 0)
    d = np.where(np.isfinite(d), d, limite)
    return (d - raggi[i]).min(1).reshape(forma).astype(np.float32)


def griglia(lo, hi, passo):
    assi = [np.arange(lo[i], hi[i], passo, dtype=np.float32) for i in range(3)]
    return np.meshgrid(*assi, indexing='ij', sparse=True)


def superficie(campo, lo, passo, triangoli, sfuma=0.8):
    campo = gaussian_filter(np.broadcast_to(campo, campo.shape).astype(np.float32), sfuma)
    v, f, _, _ = marching_cubes(campo, 0, spacing=(passo,) * 3)
    v = v + np.asarray(lo)
    m = trimesh.Trimesh(v, f, process=True)
    pezzi = m.split(only_watertight=False)
    m = trimesh.util.concatenate([x for x in pezzi if len(x.faces) > 400])
    v, f = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces, target_count=triangoli)
    m = trimesh.Trimesh(v, f, process=True)
    m.fix_normals()
    return m


def dente(centro, direzione, larghezza, spessore, y0, y1, molare):
    """Dente: superellissoide, più stretto verso la radice (y0) che al taglio (y1)."""
    n, lati = 11, 16
    fuori = np.array([direzione[0], 0, direzione[1]]) / np.hypot(*direzione)
    lato = np.array([fuori[2], 0, -fuori[0]])
    v = []
    for i in range(n):
        t = i / (n - 1)
        s = max(1e-3, 1 - abs(2 * t - 1) ** (5 if molare else 3.5)) ** 0.4
        w = larghezza / 2 * (0.84 + 0.16 * t) * s
        d = spessore / 2 * (1 - (0 if molare else 0.55) * t) * s
        for j in range(lati):
            a = 2 * np.pi * j / lati
            ca, sa = np.cos(a), np.sin(a)
            e = 0.7
            v.append(np.array([centro[0], y0 + (y1 - y0) * t, centro[1]])
                     + lato * w * np.sign(ca) * abs(ca) ** e + fuori * d * np.sign(sa) * abs(sa) ** e)
    f = []
    for i in range(n - 1):
        for j in range(lati):
            a, b = i * lati + j, i * lati + (j + 1) % lati
            f += [[a, b, a + lati], [b, b + lati, a + lati]]
    for base in (0, (n - 1) * lati):
        f += [[base, base + j, base + j + 1] for j in range(1, lati - 1)]
    m = trimesh.Trimesh(v, f, process=True)
    m.fix_normals()
    return m


def arcata(fronte_z, mezza, fondo_z, y0, y1, scala):
    """Otto denti per lato lungo un arco a ellisse."""
    larghezze = np.array([0.84, 0.66, 0.76, 0.70, 0.68, 1.02, 0.96, 0.86]) * scala
    spessori = np.array([0.62, 0.58, 0.74, 0.84, 0.88, 1.02, 1.0, 0.92])
    a = np.linspace(0, np.pi / 2, 2000)
    x, z = mezza * np.sin(a) ** 0.92, fondo_z + (fronte_z - fondo_z) * np.cos(a)
    lung = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))])
    denti, s = [], 0
    for i, (w, sp) in enumerate(zip(larghezze, spessori)):
        k = min(np.searchsorted(lung, s + w / 2), len(x) - 2)
        s += w
        t = np.array([x[k + 1] - x[k], z[k + 1] - z[k]])
        fuori = np.array([-t[1], t[0]])
        taglio = y1 + (y0 - y1) * (0.07 if i == 1 else 0.02 if i < 3 else 0.1)
        for lato in (1, -1):
            denti.append(dente((lato * x[k], z[k]), (lato * fuori[0], fuori[1]), w, sp, y0, taglio, i > 2))
    return trimesh.util.concatenate(denti)


def esporta(pezzi, percorso):
    """pezzi: {nome: (mesh, origine del nodo)}"""
    scena = trimesh.Scene()
    for nome, (m, origine) in pezzi.items():
        m = m.copy()
        m.apply_translation(-np.asarray(origine, dtype=float))
        m.visual = trimesh.visual.TextureVisuals(material=trimesh.visual.material.PBRMaterial(
            name='osso', baseColorFactor=[235, 228, 210, 255], metallicFactor=0.0, roughnessFactor=0.7))
        m.vertex_normals  # forza il calcolo: servono all'effetto raggi X
        scena.add_geometry(m, node_name=nome, geom_name=nome,
                           transform=trimesh.transformations.translation_matrix(origine))
    dati = scena.export(file_type='glb', include_normals=True)
    open(percorso, 'wb').write(dati)
    print(percorso, len(dati) // 1024, 'KB', {n: len(m.faces) for n, (m, _) in pezzi.items()})
