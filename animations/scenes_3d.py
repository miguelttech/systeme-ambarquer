"""
Animations 3D pour l'écran 16 x 16 : des objets en volume, tournés puis projetés en perspective.

Chaque animation boucle (fin = début) et sort aussi dans le catalogue de l'application (catégorie « Animations 3D »).

    python generer.py pyramide-3d
"""
from __future__ import annotations

import math

import numpy as np

from moteur import Animation, CX, CY, N, entree_quad, phase, points, sortie_elastique, vide
from spectacle_garde import ligne

TOUR = 2 * math.pi


def tourner(p, ax: float, ay: float, az: float = 0.0):
    """Rotation d'un point 3D autour des axes x, puis y, puis z."""
    x, y, z = p
    y, z = y * math.cos(ax) - z * math.sin(ax), y * math.sin(ax) + z * math.cos(ax)
    x, z = x * math.cos(ay) + z * math.sin(ay), -x * math.sin(ay) + z * math.cos(ay)
    x, y = x * math.cos(az) - y * math.sin(az), x * math.sin(az) + y * math.cos(az)
    return x, y, z


def projeter(p, taille: float, recul: float = 4.0):
    x, y, z = p
    f = recul / (recul + z)
    return CX + x * taille * f, CY + y * taille * f


def fil_de_fer(sommets, aretes, ax, ay, az, taille):
    proj = [projeter(tourner(s, ax, ay, az), taille) for s in sommets]
    img = vide()
    for i, j in aretes:
        img = ligne(img, *proj[i], *proj[j])
    return img


def apparition(t: float, duree: float) -> float:
    """Grandit avec un rebond au début, rétrécit à la fin : la boucle repart du noir."""
    return sortie_elastique(phase(t, 0, 0.9)) * (1 - entree_quad(phase(t, duree - 0.5, duree)))


# ------------------------------------------------------------------------------------- croix en relief
# Contour de la croix (12 coins) dédoublé en avant et en arrière : un prisme qui tourne sur lui-même.
_C = [(-1, -3), (1, -3), (1, -1), (3, -1), (3, 1), (1, 1), (1, 3), (-1, 3), (-1, 1), (-3, 1), (-3, -1), (-1, -1)]
_CROIX_S = [(x, y, -0.5) for x, y in _C] + [(x, y, 0.5) for x, y in _C]
_CROIX_A = ([(k, (k + 1) % 12) for k in range(12)] + [(12 + k, 12 + (k + 1) % 12) for k in range(12)]
            + [(k, 12 + k) for k in range(12)])


def _croix_relief(t: float):
    s = apparition(t, 8.0)
    return fil_de_fer(_CROIX_S, _CROIX_A, 0.3 * math.sin(TOUR * t / 8), TOUR * t / 4, 0.0, 1.75 * s)


CROIX_RELIEF = Animation("croix-relief-3d", 8.0, _croix_relief,
                         "La croix de pharmacie en relief, qui tourne sur elle-même en perspective.")


# ------------------------------------------------------------------------------------------- pyramide
_PYR_S = [(-1, 1, -1), (1, 1, -1), (1, 1, 1), (-1, 1, 1), (0, -1.2, 0)]
_PYR_A = [(0, 1), (1, 2), (2, 3), (3, 0), (0, 4), (1, 4), (2, 4), (3, 4)]


def _pyramide(t: float):
    s = apparition(t, 6.0)
    saut = abs(math.sin(TOUR * t / 2)) * 1.6                            # trois rebonds
    img = fil_de_fer(_PYR_S, _PYR_A, 0.45, TOUR * t / 3, 0.0, 4.6 * s)
    return np.roll(img, -round(saut), axis=0) if s > 0.05 else img


PYRAMIDE = Animation("pyramide-3d", 6.0, _pyramide, "Pyramide en fil de fer qui tourne et rebondit.")


# ---------------------------------------------------------------------------------------------- globe
# Points sur des méridiens et des parallèles ; seule la face avant est allumée (la face cachée s'éteint).
_GLOBE = [(math.cos(la) * math.cos(lo), math.sin(la), math.cos(la) * math.sin(lo))
          for la in (-0.7, 0.0, 0.7) for lo in np.linspace(0, TOUR, 26, endpoint=False)]
_GLOBE += [(math.cos(la) * math.cos(lo), math.sin(la), math.cos(la) * math.sin(lo))
           for lo in np.linspace(0, TOUR, 4, endpoint=False) for la in np.linspace(-1.5, 1.5, 18)]


def _globe(t: float):
    s = apparition(t, 8.0)
    vus = []
    for p in _GLOBE:
        q = tourner(p, 0.4, TOUR * t / 4)
        if q[2] <= 0.15:                                                # face avant seulement
            vus.append(projeter(q, 6.6 * s, recul=5.0))
    return points(vus)


GLOBE = Animation("globe-3d", 8.0, _globe, "Globe terrestre en points : méridiens et parallèles qui tournent.")


# ------------------------------------------------------------------------------------- vague en relief
# Une nappe de 9 x 9 points vue de biais ; une onde circulaire la soulève depuis le centre.
_NAPPE = [(u, v) for u in np.linspace(-1, 1, 9) for v in np.linspace(-1, 1, 9)]


def _vague(t: float):
    s = apparition(t, 7.0)
    vus = []
    for u, v in _NAPPE:
        r = math.hypot(u, v)
        h = 0.35 * math.cos(5 * r - TOUR * t / 1.75) * (1.2 - r * 0.6)
        a = TOUR * t / 7                                                # la nappe tourne à plat...
        u2, v2 = u * math.cos(a) - v * math.sin(a), u * math.sin(a) + v * math.cos(a)
        q = tourner((u2, -h, v2), -0.6, 0.0)                            # ...et on la regarde de biais
        vus.append(projeter(q, 6.0 * s, recul=4.5))
    return points(vus)


VAGUE = Animation("vague-3d", 7.0, _vague, "Une nappe de lumière vue en relief, soulevée par une onde.")


# ------------------------------------------------------------------------------------------- octaèdre
_OCT_S = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
_OCT_A = [(i, j) for i in range(6) for j in range(i + 1, 6) if i // 2 != j // 2]


def _diamant(t: float):
    s = apparition(t, 6.0)
    pouls = 1 + 0.12 * math.sin(TOUR * t * 2)
    return fil_de_fer(_OCT_S, _OCT_A, TOUR * t / 6, TOUR * t / 3, 0.0, 5.6 * s * pouls)


DIAMANT = Animation("diamant-3d", 6.0, _diamant, "Diamant à huit faces qui tourne sur deux axes en battant.")


SCENES_3D = [CROIX_RELIEF, PYRAMIDE, GLOBE, VAGUE, DIAMANT]
CATALOGUE = {a.nom: a for a in SCENES_3D}
