"""
Deuxième animation longue : « Nuit de garde » (65,5 s, exactement la mémoire des 27C512 : boucle parfaite).

Elle mise sur des interactions physiques plutôt que sur des formes fixes :
gravité et rebonds, empilement, aimantation, automate cellulaire, perspective 3D.

    python generer.py nuit-de-garde
"""
from __future__ import annotations

import math

import numpy as np

from moteur import (Animation, CX, CY, N, XX, YY, anneau, bande_diagonale, bande_texte, coller, croix,
                    disque, dissolution, enchainer, entree_quad, entree_sortie, glyphe, grande_bande, phase,
                    points, sortie_elastique, sortie_quad, texte_defilant, vide)

DUREE_MEMOIRE = 65.536
RNG = np.random.default_rng(1977)


def ligne(img, x0: float, y0: float, x1: float, y1: float):
    """Segment entre deux points flottants (échantillonné finement)."""
    n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
    return points([(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n + 1)], img)


CIBLES = [(x, y) for y in range(N) for x in range(N) if croix()[y, x]]


# ----------------------------------------------------------------------------------------------- 1. pluie
# Des gouttes tombent du ciel ; chacune finit sa chute sur une LED de la croix : la croix s'empile de bas en haut.
_ORDRE_PLUIE = sorted(CIBLES, key=lambda c: (-c[1], RNG.uniform()))
_ARRIVEES = [0.25 + 4.6 * k / len(_ORDRE_PLUIE) + RNG.uniform(0, 0.25) for k in range(len(_ORDRE_PLUIE))]
_PLUIE_FOND = [(RNG.uniform(0, N), RNG.uniform(0, 7), RNG.uniform(9, 16)) for _ in range(14)]


def _pluie(t: float):
    img = vide()
    if t < 5.2:                                                     # gouttes de fond, qui ne se posent pas
        for x, phase0, v in _PLUIE_FOND:
            y = (phase0 + t * v) % (N + 6) - 3
            img = points([(x, y), (x, y - 1)], img)
    for (x, y), ta in zip(_ORDRE_PLUIE, _ARRIVEES):
        chute = 0.55                                                # durée de la chute
        if t >= ta:
            img[y, x] = True
        elif t >= ta - chute:
            p = entree_quad((t - (ta - chute)) / chute)             # accélère (gravité)
            yy = -2 + (y + 2) * p
            img = points([(x, yy), (x, yy - 1)], img)
    if 5.6 <= t < 6.4:                                              # reflet sur la croix terminée
        img = croix() & ~bande_diagonale(-4 + 24 * phase(t, 5.6, 6.4), 2.2)
    elif t >= 6.4:
        img = croix() if int((t - 6.4) / 0.15) % 2 == 0 else vide()
    return img


PLUIE = Animation("pluie-qui-construit-la-croix", 7.0, _pluie,
                  "Une pluie de LED tombe et chaque goutte se pose : la croix se construit de bas en haut.")


# ----------------------------------------------------------------------------------------------- 2. lune
_ETOILES = [(int(RNG.integers(0, N)), int(RNG.integers(0, 11)), RNG.uniform(0, 2 * math.pi)) for _ in range(16)]


def _lune(t: float):
    img = vide()
    for x, y, ph in _ETOILES:                                       # scintillement
        if math.sin(t * 5 + ph) > -0.2:
            img[y, x] = True
    p = sortie_quad(phase(t, 0.0, 3.0))                             # la lune monte en arc
    cx, cy = 13 - 4 * p, 15 - 9.5 * p
    croissant = disque(4.2, cx, cy) & ~disque(3.6, cx + 2.2, cy - 1.3)
    img = (img & ~disque(4.6, cx, cy)) | croissant
    if 3.4 <= t < 4.4:                                              # étoile filante
        s = phase(t, 3.4, 4.4)
        x, y = -2 + 20 * s, 1 + 6 * s
        img = ligne(img, x, y, x - 3.5, y - 1.05)
    if t > 5.0:
        img = dissolution(img, phase(t, 5.0, 6.0), graine=3)
    return img


LUNE = Animation("ciel-de-nuit", 6.0, _lune, "Ciel étoilé : la lune se lève, une étoile filante le traverse.")


# ----------------------------------------------------------------------------------------------- 3. DE GARDE
_BANDE_GARDE = grande_bande("DE GARDE")


def _de_garde(t: float):
    v = (_BANDE_GARDE.shape[1] + N) / 6.0
    img = coller(vide(), _BANDE_GARDE, N - int(round(t * v)), 1)
    if int(t * 6) % 7 == 0:                                         # étincelle de temps en temps
        img[15, int(t * 37) % N] = True
    return img


DE_GARDE = Animation("de-garde-grandes-lettres", 6.0, _de_garde, "« DE GARDE » en lettres de 14 LED.")


# ----------------------------------------------------------------------------------------------- 4. horloge
# petite police 3 x 5 : « 24H » et « 7/7 » tiennent sur 11 colonnes
_PETITE = {
    "2": ["###", "..#", "###", "#..", "###"], "4": ["#.#", "#.#", "###", "..#", "..#"],
    "H": ["#.#", "#.#", "###", "#.#", "#.#"], "7": ["###", "..#", ".#.", ".#.", ".#."],
    "/": ["..#", "..#", ".#.", "#..", "#.."],
}


def _petit_texte(texte: str, y: int, img=None):
    img = vide() if img is None else img
    x0 = (N - (4 * len(texte) - 1)) // 2
    for k, c in enumerate(texte):
        motif = np.array([[ch == "#" for ch in l] for l in _PETITE[c]], bool)
        img = coller(img, motif, x0 + 4 * k, y)
    return img


def _horloge(t: float):
    if t < 4.2:
        img = anneau(7.1, 0.9)
        for k in range(4):                                          # repères 12, 3, 6, 9
            a = k * math.pi / 2
            img = points([(CX + 5.4 * math.sin(a), CY - 5.4 * math.cos(a))], img)
        tours = 2.2 * entree_sortie(phase(t, 0, 4.0))               # les aiguilles tournent puis ralentissent
        am, ah = 2 * math.pi * tours * 12, 2 * math.pi * tours
        img = ligne(img, CX, CY, CX + 5.5 * math.sin(am), CY - 5.5 * math.cos(am))
        img = ligne(img, CX, CY, CX + 3.6 * math.sin(ah), CY - 3.6 * math.cos(ah))
        return img
    haut = _petit_texte("24H", 2)                                   # « 24H » tombe, « 7/7 » monte
    bas = _petit_texte("7/7", 9)
    p1, p2 = sortie_elastique(phase(t, 4.2, 5.0)), sortie_elastique(phase(t, 4.8, 5.6))
    img = vide()
    for y in range(N):
        ys = y + int(round(9 * (1 - p1)))
        if 0 <= ys < N and ys <= 7:
            img[ys] |= haut[y]
        yb = y - int(round(9 * (1 - p2)))
        if 0 <= yb < N and y >= 9:
            img[yb] |= bas[y]
    img = img & ~((YY > 7) & (YY < 9)) | (((YY == 8) & (abs(XX - CX) <= 6 * p2)) if t > 5.6 else vide())
    return img if t < 6.6 else dissolution(img, phase(t, 6.6, 7.0), graine=9)


HORLOGE = Animation("horloge-24h", 7.0, _horloge, "Les aiguilles s'emballent, puis « 24H » et « 7/7 ».")


# ----------------------------------------------------------------------------------------------- 5. tunnel
def _tunnel(t: float):
    img = vide()
    vitesse = 4 + 10 * entree_quad(phase(t, 0, 5.0))
    d = np.hypot(XX - CX, YY - CY)
    depl = (t * vitesse) if t < 5 else 5 * 9 + (t - 5) * 14
    anneaux = (np.mod(d - depl * 0.6, 3.2) < 0.9) & (d > 2.2)       # anneaux qui sortent de l'écran
    img |= anneaux
    if t < 5.0:
        img = (img & ~croix(0.45)) | croix(0.42, angle=t * 2.5)     # petite croix qui tourne au centre
    else:
        e = sortie_quad(phase(t, 5.0, 6.2))
        img = (img & ~croix(0.42 + 0.6 * e)) | croix(0.42 + 0.58 * e, angle=(t * 2.5) * (1 - e))
        if t > 6.2:
            img = croix()
    return img


TUNNEL = Animation("tunnel-hyperespace", 7.0, _tunnel,
                   "Tunnel en hyper-espace qui accélère, puis la croix en sort et se pose.")


# ----------------------------------------------------------------------------------------------- 6. gélule
_GRAINS = [(RNG.uniform(-3, 3), RNG.uniform(-6, -1)) for _ in range(18)]


def _gelule_image(cx, cy, angle, ouverture=0.0):
    c, s = math.cos(angle), math.sin(angle)
    u = (XX - cx) * c + (YY - cy) * s
    v = -(XX - cx) * s + (YY - cy) * c
    corps = lambda uu: ((abs(uu) <= 3.2) & (abs(v) <= 2.2)) | (np.hypot(abs(uu) - 3.2, v) <= 2.2)
    gauche = corps(u + ouverture) & (u + ouverture < 0)
    droite = corps(u - ouverture) & (u - ouverture >= 0)
    contour_d = droite & ~corps_interieur(u - ouverture, v)
    return gauche | contour_d                                         # moitié pleine, moitié en contour


def corps_interieur(u, v):
    return ((abs(u) <= 2.2) & (abs(v) <= 1.2)) | (np.hypot(abs(u) - 2.2, v) <= 1.2)


def _gelule(t: float):
    if t < 4.0:                                                       # rebondit sur les bords en tournant
        x = 7.5 + 2.2 * math.sin(t * 2.1)
        y = 7.5 - abs(4.0 * math.sin(t * 3.2)) + 2.0
        return _gelule_image(x, y, t * 1.7)
    if t < 4.6:                                                       # se stabilise à l'horizontale
        p = sortie_elastique(phase(t, 4.0, 4.6))
        return _gelule_image(7.5, 7.5, (4.0 * 1.7 % math.pi) * (1 - p))
    s = t - 4.6                                                       # s'ouvre, les grains tombent et rebondissent
    ouv = min(3.5, 6 * s)
    img = _gelule_image(7.5, 7.5 - min(2.5, s * 2), 0.0, ouv)
    pts = []
    for vx, vy in _GRAINS:
        x, y = 7.5 + vx * s, 7.5 + vy * s + 14 * s * s
        if y > 15:                                                    # rebond amorti sur le sol
            y = 15 - abs(math.sin(s * 9)) * 2.0 * math.exp(-3 * s)
        pts.append((min(15, max(0, x)), y))
    img = points(pts, img)
    return img if t < 6.5 else dissolution(img, phase(t, 6.5, 7.0), graine=4)


GELULE = Animation("gelule-qui-s-ouvre", 7.0, _gelule,
                   "Une gélule bicolore rebondit, se stabilise, s'ouvre et libère ses grains qui tombent.")


# ----------------------------------------------------------------------------------------------- 7. jeu de la vie
def _generations(n: int):
    g = np.random.default_rng(98).random((N, N)) < 0.33             # graine choisie : reste active 60 générations
    out = [g]
    for _ in range(n):
        v = sum(np.roll(np.roll(g, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dx, dy) != (0, 0))
        g = (v == 3) | (g & (v == 2))
        out.append(g)
    return out


_VIE = _generations(60)


def _vie(t: float):
    if t < 0.6:                                                     # la croix se dissout en cellules
        p = phase(t, 0, 0.6)
        return (croix() & ~disque(9 * p)) | (_VIE[0] & disque(9 * p))
    k = min(len(_VIE) - 1, int((t - 0.6) / 0.09))
    img = _VIE[k].copy()
    if t > 5.6:
        img = dissolution(img, phase(t, 5.6, 6.0), graine=8)
    return img


VIE = Animation("jeu-de-la-vie", 6.0, _vie, "Automate cellulaire : des cellules naissent, migrent et s'éteignent.")


# ----------------------------------------------------------------------------------------------- 8. explosion et aimant
_VITESSES = [((x - CX) * RNG.uniform(0.8, 1.6) + RNG.uniform(-2, 2), -RNG.uniform(6, 13)) for x, y in CIBLES]


def _trajectoire(x0, y0, vx, vy, s):
    """Gravité, rebonds amortis sur le sol et les murs (intégration simple, 120 pas par seconde)."""
    x, y, dt = x0, y0, 1 / 120
    for _ in range(int(s / dt)):
        vy += 30 * dt
        x += vx * dt
        y += vy * dt
        if y > 15:
            y, vy, vx = 15, -vy * 0.55, vx * 0.8
        if x < 0 or x > 15:
            x, vx = min(15, max(0, x)), -vx * 0.7
    return x, y


_TEMPS_EXPLOSION = [round(k / 31.25, 3) for k in range(int(2.6 * 31.25) + 1)]
_POSITIONS = {s: [_trajectoire(x, y, vx, vy, s) for (x, y), (vx, vy) in zip(CIBLES, _VITESSES)] for s in _TEMPS_EXPLOSION}


def _explosion(t: float):
    if t < 0.8:                                                       # la croix gonfle, prête à exploser
        return croix(1 + 0.12 * math.sin(t * 25) * (t / 0.8))
    if t < 3.4:
        s = min(_TEMPS_EXPLOSION, key=lambda v: abs(v - (t - 0.8)))
        img = points(_POSITIONS[s])
        if t - 0.8 < 0.15:
            img |= anneau(3 + 30 * (t - 0.8), 1.0)
        return img
    depart = _POSITIONS[_TEMPS_EXPLOSION[-1]]                         # aimantation : retour en ressort
    p = sortie_elastique(phase(t, 3.4, 4.8))
    img = points([(sx + (cx - sx) * p, sy + (cy - sy) * p) for (sx, sy), (cx, cy) in zip(depart, CIBLES)])
    if t > 4.8:
        img = croix() & ~bande_diagonale(-4 + 24 * phase(t, 4.9, 5.7), 2.2)
    return img


EXPLOSION = Animation("croix-explosion-aimant", 6.2, _explosion,
                      "La croix explose : les LED tombent, rebondissent au sol, puis un aimant les ramène en place.")


# ----------------------------------------------------------------------------------------------- 9. cube 3D
_SOMMETS = [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
_ARETES = [(i, j) for i in range(8) for j in range(i + 1, 8) if sum(a != b for a, b in zip(_SOMMETS[i], _SOMMETS[j])) == 1]


def _cube(t: float):
    ax, ay = t * 1.3, t * 0.9
    taille = 4.0 * sortie_elastique(phase(t, 0, 1.0)) * (1 - entree_quad(phase(t, 6.8, 7.3)))
    proj = []
    for x, y, z in _SOMMETS:
        y, z = y * math.cos(ax) - z * math.sin(ax), y * math.sin(ax) + z * math.cos(ax)
        x, z = x * math.cos(ay) + z * math.sin(ay), -x * math.sin(ay) + z * math.cos(ay)
        f = 4.0 / (4.0 + z)                                           # perspective
        proj.append((CX + x * taille * f, CY + y * taille * f))
    img = vide()
    for i, j in _ARETES:
        img = ligne(img, *proj[i], *proj[j])
    return img


CUBE = Animation("cube-3d", 7.3, _cube, "Cube en fil de fer qui tourne en perspective.")


# ----------------------------------------------------------------------------------------------- 10. final
def final(duree: float) -> Animation:
    texte = "OUVERT 24H/24"
    v = (bande_texte(texte).shape[1] + N) / max(1.0, duree - 1.2)

    def image(t):
        if t < duree - 1.2:
            return texte_defilant(texte, t * v)
        p = phase(t, duree - 1.2, duree - 0.1)
        return croix(sortie_elastique(min(1, p * 2))) & ~disque(12 * max(0, p - 0.6) / 0.4) if p < 1 else vide()
    return Animation("ouvert-24h", duree, image, "« OUVERT 24H/24 » défile, la croix apparaît puis s'éteint.")


_SCENES = [PLUIE, LUNE, DE_GARDE, HORLOGE, TUNNEL, GELULE, VIE, EXPLOSION, CUBE]
FINAL = final(DUREE_MEMOIRE - sum(a.duree for a in _SCENES))
NUIT_DE_GARDE = enchainer("nuit-de-garde", _SCENES + [FINAL],
                          "Spectacle de nuit (65 s) : pluie qui construit la croix, lune, horloge 24H, tunnel, "
                          "gélule, jeu de la vie, explosion aimantée, cube 3D.")

CATALOGUE = {a.nom: a for a in _SCENES + [FINAL, NUIT_DE_GARDE]}
