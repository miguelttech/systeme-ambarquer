"""
Les 26 motifs d'origine du catalogue, refaits en version fluide (31 images/s au lieu de 4).

Les motifs d'origine n'avaient que 16 images de 256 ms : le mouvement sautait d'une position à l'autre.
Ici chaque motif est calculé à partir du temps (comme les scènes du spectacle), avec le même sujet,
le même nom et la même catégorie ; tous bouclent sans coupure. Les trois motifs de Noël gardent leur dessin
d'origine (lu dans le catalogue) et gagnent des mouvements continus : neige, pompon, clin d'œil, guirlande.

    python exporter_catalogue.py     (met à jour le catalogue de l'application)
    python generer.py radar          (écrit les .BIN dans Proteus)
"""
from __future__ import annotations

import json
import math
import os

import numpy as np

from moteur import (Animation, CX, CY, N, XX, YY, anneau, bande_diagonale, bande_texte, coeur, coller, contour, croix, disque,
                    entree_quad, entree_sortie, glyphe, grand_glyphe, phase, points, sortie_depassement,
                    sortie_elastique, sortie_quad, sortie_rebond, texte_defilant, vide)
from scenes import COUPE, _ecg, _signal_ecg
from spectacle_garde import _gelule_image, _petit_texte, ligne

TOUR = 2 * math.pi
RNG = np.random.default_rng(404)
CROIX = croix()
CELLULES = [(x, y) for y in range(N) for x in range(N) if CROIX[y, x]]

# trame de Bayer 4 x 4 : allume une fraction des LED de façon régulière (effet « luminosité »)
_BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16
BAYER = np.tile(_BAYER, (4, 4))


def attenuer(img, niveau: float):
    """Garde une fraction `niveau` (0..1) des LED, réparties régulièrement."""
    return img & (BAYER < niveau)


# ------------------------------------------------------------------------------- croix 3D pivotante
def _pivot(t: float):
    c = math.cos(TOUR * t / 2.048)                                     # deux demi-tours par boucle
    if abs(c) < 0.14:
        return (abs(XX - CX) <= 0.6) & (abs(YY - CY) <= 6.2)             # vue de profil : une barre
    u, v = (XX - CX) / abs(c), YY - CY
    img = ((abs(u) <= 2.0) & (abs(v) <= 6)) | ((abs(v) <= 2.0) & (abs(u) <= 6))
    return contour(img) if c < 0 else img                              # le dos de la croix : en contour


PIVOT = Animation("croix-3d-pivotante", 4.096, _pivot,
                  "La croix pivote sur elle-même comme un objet en relief ; on voit son dos en contour.")


# ------------------------------------------------------------------------------- croix en rotation
def _rotation(t: float):
    k, f = divmod(t / 1.024, 1.0)                                      # un quart de tour par seconde, avec élan
    a = (math.pi / 2) * (k + sortie_depassement(min(f / 0.7, 1.0), 1.4))
    return croix(1.0, a)


ROTATION = Animation("croix-en-rotation", 4.096, _rotation,
                     "La croix tourne d'un quart de tour à chaque seconde, avec un petit élan.")


# ------------------------------------------------------------------------------- chenillard
def _contour_ordonne():
    coins = [(6, 2), (9, 2), (9, 6), (13, 6), (13, 9), (9, 9), (9, 13), (6, 13), (6, 9), (2, 9), (2, 6), (6, 6)]
    chemin = []
    for (x0, y0), (x1, y1) in zip(coins, coins[1:] + coins[:1]):
        n = max(abs(x1 - x0), abs(y1 - y0))
        chemin += [(x0 + (x1 - x0) * k // n, y0 + (y1 - y0) * k // n) for k in range(n)]
    return chemin


CONTOUR = _contour_ordonne()                                          # 44 LED, dans l'ordre


def _chenillard(t: float):
    n = len(CONTOUR)
    tete = t * n / 4.096 * 2                                           # deux tours par boucle
    img = vide()
    for serpent in range(4):
        for k in range(6):
            img[CONTOUR[int(tete + serpent * n / 4 - k) % n][::-1]] = True
    centre = (abs(XX - CX) <= 1) & (abs(YY - CY) <= 1)
    return img | (centre if math.sin(TOUR * t / 1.024) > 0 else vide())


CHENILLARD = Animation("chenillard-de-contour", 4.096, _chenillard,
                       "Quatre traînées lumineuses courent le long du contour de la croix.")


# ------------------------------------------------------------------------------- onde jaillissante
def _onde(t: float):
    d = np.hypot(XX - CX, YY - CY)
    if t < 1.4:                                                        # remplissage depuis le centre
        r = 9 * sortie_quad(phase(t, 0, 1.4))
        return (CROIX & (d <= r)) | (anneau(r + 1.5, 0.9) & ~CROIX)
    if t < 2.8:                                                        # ondes qui traversent la croix
        return CROIX & ~(np.sin(d * 1.3 - (t - 1.4) * 12) > 0.6)
    r = 9.5 * entree_quad(phase(t, 2.8, 4.0))                          # se vide depuis le centre
    return CROIX & (d > r)


ONDE = Animation("onde-jaillissante", 4.096, _onde,
                 "Une onde part du centre et remplit la croix, des vagues la traversent, puis elle se vide.")


# ------------------------------------------------------------------------------- remplissage liquide
def _liquide(t: float):
    p = t / 5.12
    niveau = 14.5 - 13.5 * (entree_sortie(p * 2) if p < 0.5 else 1 - entree_sortie(p * 2 - 1))
    surface = niveau + 0.7 * np.sin(XX * 0.9 - t * 7)
    bulles = points([(x, (y - t * 4) % 14 + 1.5) for x, y in [(7, 3), (8, 9), (7, 13)]])
    return contour(CROIX) | (CROIX & (YY >= surface)) ^ (bulles & CROIX & (YY > surface + 1))


LIQUIDE = Animation("remplissage-liquide", 5.12, _liquide,
                    "La croix se remplit comme un flacon, la surface ondule, des bulles remontent ; puis elle se vide.")


# ------------------------------------------------------------------------------- cœur battant
def _battement(p: float) -> float:
    """« Poum-poum » : deux impulsions par seconde de pouls."""
    return max(math.exp(-((p - 0.08) / 0.07) ** 2), 0.65 * math.exp(-((p - 0.32) / 0.07) ** 2))


def _coeur(t: float):
    p = (t / 1.024) % 1.0
    b = _battement(p)
    img = coeur(0.74 + 0.2 * b)
    if p < 0.5:                                                        # une onde part à chaque battement
        img |= anneau(6.5 + 12 * p, 0.9, cy=8.0) & ~coeur(0.95)
    return img


COEUR = Animation("coeur-battant", 4.096, _coeur, "Un cœur qui bat « poum-poum », avec une onde à chaque battement.")


# ------------------------------------------------------------------------------- électrocardiogramme
ECG = Animation("electrocardiogramme", 4.096, lambda t: _ecg(t / 1.024 + 4, base=10.0, vitesse=16.0),
                "Le tracé d'un ECG s'écrit sur l'écran comme sur un moniteur.")


# ------------------------------------------------------------------------------- coupe d'Hygie
# trajet du serpent : spires autour du pied (devant / derrière), cou sur le côté, tête au-dessus de la coupe
_SPIRES = [((4.5, 12.6), (10.5, 11.2), True), ((10.5, 11.2), (4.5, 9.8), False), ((4.5, 9.8), (10.5, 8.4), True),
           ((10.5, 8.4), (12.6, 7.0), True), ((12.6, 7.0), (14.4, 4.5), True), ((14.4, 4.5), (14.4, 1.4), True)]


def _corps():
    pts = []
    for (x0, y0), (x1, y1), devant in _SPIRES:
        n = int(math.dist((x0, y0), (x1, y1)) * 3)
        pts += [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, devant) for k in range(n)]
    return pts


_CORPS = _corps()


def _hygie_boucle(t: float):
    devant = vide()
    derriere = vide()
    for k, (x, y, d) in enumerate(_CORPS):
        if (k - t * 30) % 9 < 1.4:                                     # écaille sombre qui glisse le long du corps
            continue
        (devant if d else derriere)[int(round(y)), int(round(x))] = True
    pos = -4 + 26 * phase(t % 2.048, 0.2, 1.4)                         # un reflet traverse la coupe
    coupe = COUPE & ~(bande_diagonale(pos, 1.6) & (YY <= 6))
    img = coupe | devant | (derriere & ~COUPE)
    img[0:2, 13:15] = True                                             # tête
    if (t % 1.024) < 0.35:                                             # la langue sort
        img[1, 11:13] = True
    return img


HYGIE = Animation("coupe-hygie-serpent", 4.096, _hygie_boucle,
                  "Le symbole de la pharmacie : le serpent glisse autour du pied et sort la langue, un reflet traverse la coupe.")


# ------------------------------------------------------------------------------- gélule qui tourne
def _gelule(t: float):
    a = TOUR * t / 2.048
    y = CY + 0.8 * math.sin(TOUR * t / 1.024)                            # flotte en tournant
    return _gelule_image(CX, y, a)


GELULE = Animation("gelule-qui-tourne", 4.096, _gelule, "Une gélule bicolore tourne sur elle-même en flottant.")


# ------------------------------------------------------------------------------- PHARMACIE défilant
_V_TEXTE = 18.0
TEXTE = Animation("texte-defilant", (bande_texte("PHARMACIE").shape[1] + N) / _V_TEXTE,
                  lambda t: texte_defilant("PHARMACIE", t * _V_TEXTE, y=4)
                  | ((YY == 1) | (YY == 14)) & (((XX + t * _V_TEXTE) // 2) % 2 == 0),
                  "Le mot PHARMACIE défile de droite à gauche entre deux bordures qui glissent.")


# ------------------------------------------------------------------------------- O-PHAM qui rebondit
_PETITE = {
    "O": ["###", "#.#", "#.#", "#.#", "###"], "-": ["...", "...", "###", "...", "..."],
    "P": ["###", "#.#", "###", "#..", "#.."], "H": ["#.#", "#.#", "###", "#.#", "#.#"],
    "A": [".#.", "#.#", "###", "#.#", "#.#"], "M": ["#.#", "###", "###", "#.#", "#.#"],
}
_LETTRES = [("O", 2, 2), ("-", 6, 2), ("P", 1, 9), ("H", 5, 9), ("A", 9, 9), ("M", 13, 9)]


def _rebonds(t: float):
    img = vide()
    sortie = entree_quad(phase(t, 4.4, 5.12))
    for k, (c, x, y) in enumerate(_LETTRES):
        p = sortie_rebond(phase(t, 0.3 * k, 0.3 * k + 0.9))
        yy = round(-6 + (y + 6) * p + 18 * sortie)
        if t > 3.0 and t < 4.4:                                        # petit saut ensemble
            yy -= round(2 * abs(math.sin((t - 3.0) * math.pi / 0.7)))
        motif = np.array([[ch == "#" for ch in l] for l in _PETITE[c]], bool)
        img = coller(img, motif, x, yy)
    return img


REBONDS = Animation("opham-lettres-rebondissantes", 5.12, _rebonds,
                    "Les lettres O-PHAM tombent une à une en rebondissant, sautent ensemble puis repartent.")


# ------------------------------------------------------------------------------- O-PHAM en grand
def _grandes(t: float):
    texte = "O-PHAM"
    k, f = divmod(t / 0.853, 1.0)
    c = texte[int(k) % len(texte)]
    g = grand_glyphe(c)
    entree = sortie_depassement(min(f / 0.35, 1.0))
    sortie = entree_quad(phase(f, 0.8, 1.0))
    x = round(3 + 16 * (1 - entree) - 16 * sortie)
    return coller(vide(), g, x, 1)


GRANDES = Animation("opham-grandes-lettres", 0.853 * 6, _grandes,
                    "Les lettres O-PHAM passent en grand, une par une, en glissant.")


# ------------------------------------------------------------------------------- croix qui rebondit
def _rebondit(t: float):
    x = 2.5 + 10 * abs(((t / 4.096 * 3) % 2) - 1)                      # va-et-vient horizontal
    p = (t / 1.024) % 1.0
    y = 12.5 - 10 * (1 - (2 * p - 1) ** 2)                             # parabole : vraie chute
    ecrase = 0.75 if p < 0.06 or p > 0.94 else 1.0                       # s'écrase au sol
    img = croix(1.0, 0, bras=2.2 * ecrase + 0.3, demi_largeur=0.7, cx=x, cy=y + (1 - ecrase) * 2)
    img[15, :] = ((XX[15] + t * 8) // 2 % 2 == 0)                         # sol qui défile
    return img


REBONDIT = Animation("croix-qui-rebondit", 4.096, _rebondit,
                     "Une petite croix rebondit sur le sol en traversant l'écran, et s'écrase à chaque impact.")


# ------------------------------------------------------------------------------- explosion et retour
_ECLATS = []
for x, y in CELLULES:
    a = math.atan2(y - CY, x - CX) + RNG.uniform(-0.5, 0.5)
    _ECLATS.append((x, y, math.cos(a), math.sin(a), RNG.uniform(7, 13)))


def _explosion(t: float):
    if t < 0.6:
        return croix(1 + 0.15 * math.sin(t * 40) * phase(t, 0.2, 0.6))     # tremble avant d'exploser
    if t < 2.2:
        d = sortie_quad(phase(t, 0.6, 2.2))
    elif t < 2.6:
        d = 1.0
    elif t < 4.0:
        d = 1 - sortie_elastique(phase(t, 2.6, 4.0))
    else:
        return CROIX
    return points([(x + dx * v * d, y + dy * v * d) for x, y, dx, dy, v in _ECLATS])


EXPLOSION = Animation("explosion-et-retour", 4.608, _explosion,
                      "La croix tremble, explose en particules, puis les particules reviennent en place d'un coup.")


# ------------------------------------------------------------------------------- O : clin d'œil
def _visage(t: float):
    img = anneau(6.6, 1.2)
    yeux = phase(t, 0.4, 0.9)
    sourire = phase(t, 0.9, 1.6)
    if yeux > 0:
        h = max(1, round(3 * sortie_quad(yeux)))
        img |= (abs(XX - 5) <= 0.6) & (YY >= 6 - h / 2) & (YY < 6 + h / 2)
        clin = 2.2 < t < 2.6 or 3.3 < t < 3.5
        if clin:
            img |= (YY == 6) & (abs(XX - 10.5) <= 1.1)                   # œil droit fermé : un trait
        else:
            img |= (abs(XX - 10) <= 0.6) & (YY >= 6 - h / 2) & (YY < 6 + h / 2)
    if sourire > 0:
        a0 = math.pi * 0.15
        pts = [(CX + 4 * math.cos(a), 8.2 + 3 * math.sin(a))
               for a in np.linspace(a0, a0 + (math.pi * 0.7) * sortie_quad(sourire), 24)]
        img = points(pts, img)
    if t > 4.2:
        img = anneau(6.6, 1.2) | (img & (YY > 8 + 8 * (1 - phase(t, 4.2, 4.6))))
    return img


VISAGE = Animation("o-clin-d-oeil", 4.608, _visage, "Le O devient un visage : les yeux s'ouvrent, il sourit et fait un clin d'œil.")


# ------------------------------------------------------------------------------- pharmacie de garde
_ETOILES = [(1, 2, 0.0), (5, 1, 2.1), (14, 12, 4.0), (12, 14, 1.0), (2, 13, 3.1)]


def _garde(t: float):
    balance = 0.5 * math.sin(TOUR * t / 4.096)
    cx, cy = 5.5, 6.5 + balance
    img = disque(4.4, cx, cy) & ~disque(3.8, cx + 2.4, cy - 1.4)
    e = 0.45 + 0.08 * math.sin(TOUR * t / 1.024)
    img |= croix(e, 0, cx=11.5, cy=9.5)
    for x, y, ph in _ETOILES:
        if math.sin(TOUR * t / 1.024 + ph) > -0.3:
            img[y, x] = True
    return img


GARDE = Animation("pharmacie-de-garde", 4.096, _garde, "La lune se balance, la croix bat doucement, les étoiles scintillent.")


# ------------------------------------------------------------------------------- ECG en grosses LED
def _ecg8(t: float):
    t, v = t / 1.024 + 4, 8.0                                            # 4 battements pile par boucle
    img8 = np.zeros((8, 8), bool)
    ys = []
    for x in range(8):
        retard = ((t * v - x) % 8) / v
        ys.append(None if retard < 0.15 else int(round(5 - _signal_ecg(t - retard) * 0.5)))
    for x in range(8):
        if ys[x] is None:
            continue
        y1 = ys[x - 1] if x > 0 and ys[x - 1] is not None else ys[x]
        for y in range(min(ys[x], y1), max(ys[x], y1) + 1):
            if 0 <= y < 8:
                img8[y, x] = True
    return np.kron(img8, np.ones((2, 2), bool))


ECG8 = Animation("ecg-8x8", 4.096, _ecg8, "Électrocardiogramme en grosses LED (2 × 2), lisible de loin.")


# ------------------------------------------------------------------------------- morphing croix / cœur
def _distance_signee(masque):
    """Distance de chaque LED au bord de la forme (négative à l'intérieur) : sert à fondre une forme dans l'autre."""
    dedans = np.argwhere(masque)
    dehors = np.argwhere(~masque)
    pos = np.stack([YY, XX], -1).reshape(-1, 2)
    d_in = np.min(np.linalg.norm(pos[:, None] - dehors[None], axis=-1), axis=1).reshape(N, N)
    d_out = np.min(np.linalg.norm(pos[:, None] - dedans[None], axis=-1), axis=1).reshape(N, N)
    return np.where(masque, -d_in, d_out)


_SD_CROIX = _distance_signee(CROIX)
_SD_COEUR = _distance_signee(coeur(0.85))


def _morph(t: float):
    a = entree_sortie(phase(t, 0.6, 1.6)) - entree_sortie(phase(t, 3.0, 4.0))
    sd = (1 - a) * _SD_CROIX + a * _SD_COEUR
    if 1.6 <= t < 3.0:                                                 # le cœur bat une fois
        return coeur(0.85 + 0.12 * _battement((t - 1.6) / 1.4))
    return sd <= 0.05


MORPH = Animation("morphing-croix-coeur", 4.608, _morph,
                  "La croix se fond en cœur, le cœur bat, puis il redevient croix.")


# ------------------------------------------------------------------------------- seringue
def _seringue(t: float):
    p = t / 4.096
    piston = 9 * (entree_sortie(p * 2) if p < 0.5 else 1 - entree_sortie(p * 2 - 1))   # 0 : tiré, 9 : poussé
    img = vide()
    img[5, 2:13] = img[10, 2:13] = True                                 # corps
    img[5:11, 12] = True
    img[7:9, 13:16] = True                                              # aiguille
    img[4, 2] = img[11, 2] = img[3, 2] = img[12, 2] = True              # ailettes
    x = 3 + piston * 0.9
    img |= (abs(XX - x) <= 0.5) & (YY >= 6) & (YY <= 9)                 # joint du piston
    img |= (YY >= 7) & (YY <= 8) & (XX >= 0) & (XX <= x)                # tige
    img |= (YY >= 6) & (YY <= 9) & (XX > x + 0.5) & (XX < 12) & (BAYER < 0.5)   # liquide
    if 0.15 < p < 0.5:                                                  # gouttes qui sortent de l'aiguille
        for k in range(3):
            s = (t * 2.5 + k / 3) % 1.0
            img = points([(15, 9 + s * 7)], img)
    return img


SERINGUE = Animation("seringue", 4.096, _seringue, "Une seringue : le piston pousse le liquide, des gouttes perlent au bout de l'aiguille.")


# ------------------------------------------------------------------------------- radar
_CIBLES_RADAR = [(4.0, 4.5), (11.5, 3.5), (12.0, 11.0), (5.0, 12.0), (9.0, 7.0)]


def _radar(t: float):
    a = TOUR * t / 2.048
    img = anneau(7.2, 0.9) | ((abs(XX - CX) < 0.5) & (abs(YY - CY) < 0.5))
    img = ligne(img, CX, CY, CX + 7 * math.cos(a), CY + 7 * math.sin(a))
    img = ligne(img, CX, CY, CX + 7 * math.cos(a - 0.22), CY + 7 * math.sin(a - 0.22))
    for x, y in _CIBLES_RADAR:                                         # une cible s'allume au passage du faisceau
        ac = math.atan2(y - CY, x - CX)
        depuis = ((a - ac) % TOUR) / TOUR * 2.048
        if depuis < 1.0 and (depuis < 0.6 or int(depuis * 10) % 2 == 0):
            img = points([(x, y), (x + 1, y)], img)
    return img


RADAR = Animation("radar", 4.096, _radar, "Le faisceau d'un radar balaie l'écran et révèle des cibles qui s'éteignent peu à peu.")


# ------------------------------------------------------------------------------- mode de garde
_V_GARDE = 18.0
_L_GARDE = bande_texte("DE GARDE").shape[1] + N


def _mode_garde(t: float):
    t1 = _L_GARDE / _V_GARDE
    if t < 1.2:
        return croix(1 - 0.5 * entree_quad(phase(t, 0.8, 1.2)) + 0.08 * math.sin(t * 12))
    if t < 1.2 + t1:
        return texte_defilant("DE GARDE", (t - 1.2) * _V_GARDE, y=4) | ((YY == 15) & (XX < 16 * phase(t, 1.2, 1.2 + t1)))
    return croix(sortie_elastique(phase(t, 1.2 + t1, 1.2 + t1 + 0.8)))


GARDE_MODE = Animation("mode-de-garde", 2.0 + _L_GARDE / _V_GARDE, _mode_garde,
                       "La croix bat, « DE GARDE » défile avec une barre de progression, puis la croix revient.")


# ------------------------------------------------------------------------------- compte à rebours
_ORDRE = sorted(CELLULES, key=lambda c: (-math.hypot(c[0] - CX, c[1] - CY), math.atan2(c[1] - CY, c[0] - CX)))


def _rebours(t: float):
    if t < 3.2:
        n = int(len(_ORDRE) * phase(t, 0.3, 3.2))
        return points(_ORDRE[n:])
    if t < 3.6:
        return vide()
    return croix(sortie_elastique(phase(t, 3.6, 4.4))) if int((t - 3.6) / 0.12) % 2 == 0 or t > 4.0 else vide()


REBOURS = Animation("compte-a-rebours", 4.608, _rebours,
                    "La croix s'éteint LED par LED de l'extérieur vers le centre, puis revient d'un coup.")


# ------------------------------------------------------------------------------- jour / nuit
def _jour_nuit(t: float):
    p = t / 6.144
    nuit = entree_sortie(phase(p, 0.2, 0.4)) - entree_sortie(phase(p, 0.75, 0.95))
    img = attenuer(CROIX, 0.3 + 0.7 * nuit)                            # croix atténuée le jour, pleine la nuit
    if nuit < 0.5:                                                     # soleil qui tourne, en haut à gauche
        img |= disque(1.2, 1.8, 1.8)
        a = t * 2
        img = points([(1.8 + 2.6 * math.cos(a + k * TOUR / 4), 1.8 + 2.6 * math.sin(a + k * TOUR / 4)) for k in range(4)], img)
    else:                                                              # lune en haut à droite
        img |= disque(2.0, 13.5, 2.0) & ~disque(1.8, 14.6, 1.2)
    return img


JOUR_NUIT = Animation("jour-nuit", 6.144, _jour_nuit,
                      "Le jour, la croix est atténuée sous le soleil ; la nuit tombe et elle s'allume pleinement.")


# ------------------------------------------------------------------------------- Noël (dessins d'origine)
def _dessins_origine():
    """Partie fixe des dessins de Noël d'origine (extraite une fois des 16 images d'origine)."""
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "dessins_noel.json"), encoding="utf-8") as f:
        return {slug: np.array([[c == "#" for c in l] for l in lignes], bool) for slug, lignes in json.load(f).items()}


FIXES = _dessins_origine()
_NEIGE = [(RNG.uniform(0, N), RNG.uniform(0, N), RNG.uniform(1.5, 3.0), RNG.uniform(0, TOUR)) for _ in range(9)]


def neige(t: float, duree: float, masque):
    """Flocons qui tombent en zigzag ; ils passent derrière le dessin. Boucle sur `duree`."""
    pts = []
    for x, y, v, ph in _NEIGE:
        tours = max(1, round(v * duree / N))                           # vitesse ajustée pour boucler pile
        yy = (y + t * tours * N / duree) % N
        pts.append((x + 0.8 * math.sin(t * 2.5 + ph), yy))
    return points(pts) & ~masque


def _pere_noel(t: float):
    base = FIXES["pere-noel"].copy()
    pompon = (YY <= 2) & (XX >= 10)
    corps = base & ~pompon
    dx = round(1.2 * math.sin(TOUR * t / 2.048))                         # le pompon se balance
    img = corps | np.roll(base & pompon, dx, axis=1)
    if (t % 2.048) > 1.7:                                               # clin d'œil
        img[9, 10:12] = False
    if 2.6 < t < 3.6:                                                   # « ho ho » : la bouche s'ouvre
        img[12, 6:10] = int(t * 8) % 2 == 0
    return img | neige(t, 4.096, img | (YY >= 6))


PERE_NOEL = Animation("pere-noel", 4.096, _pere_noel,
                      "Le Père Noël : le pompon se balance, il fait un clin d'œil et rit sous la neige.")


def _chapeau(t: float):
    base = FIXES["chapeau-pere-noel"].copy()
    pompon = (YY <= 2) & (XX >= 10)
    saut = round(1.5 * abs(math.sin(TOUR * t / 2.048)))                 # le pompon rebondit
    img = (base & ~pompon) | np.roll(base & pompon, -saut, axis=0)
    bordure = (YY >= 12) & (YY <= 13)
    img = np.where(bordure, ((XX + YY + int(t * 6)) % 2 == 0), img)    # la fourrure scintille
    return img | neige(t, 4.096, img | (YY >= 11))


CHAPEAU = Animation("chapeau-pere-noel", 4.096, _chapeau,
                    "Le bonnet rouge et blanc : le pompon rebondit, la fourrure scintille sous la neige.")


_BOULES = [(6, 7), (10, 8), (5, 10), (11, 11), (7, 12), (3, 13), (12, 13), (8, 9)]


def _sapin(t: float):
    img = FIXES["sapin-etoile"].copy()
    for k, (x, y) in enumerate(_BOULES):                               # guirlande qui court
        img[y, x] = math.sin(TOUR * t / 1.024 - k * 0.8) > 0
    s = 0.5 + 0.5 * math.sin(TOUR * t / 1.024 * 2)                     # étoile qui scintille
    img[0:4, :] = False
    img[0:2, 7:9] = True
    img[1, :] = abs(XX[1] - 7.5) <= 1.5 + 2.5 * s
    img[2, 6:10] = True
    if s > 0.5:
        img[3, 5:7] = img[3, 9:11] = True
    return img | neige(t, 4.096, img | (YY >= 14) | (YY <= 4) & (abs(XX - CX) < 5))


SAPIN = Animation("sapin-etoile", 4.096, _sapin,
                  "Un sapin à trois étages : la guirlande court, l'étoile scintille, la neige tombe.")


def a_la_duree(anim: Animation, duree: float = 4.096) -> Animation:
    """Joue l'animation un peu plus vite ou plus lentement pour qu'elle dure exactement `duree`.
    4,096 s = la mémoire du montage d'origine à 1 compteur : les motifs restent utilisables sur toutes les croix."""
    if abs(anim.duree - duree) < 1e-6:
        return anim
    k = anim.duree / duree
    return Animation(anim.nom, duree, lambda t: anim.image(t * k), anim.description)


MOTIFS = [PIVOT, ROTATION, CHENILLARD, ONDE, LIQUIDE, COEUR, ECG, HYGIE, GELULE, TEXTE, REBONDS, GRANDES,
          REBONDIT, EXPLOSION, VISAGE, GARDE, ECG8, MORPH, SERINGUE, RADAR, GARDE_MODE, REBOURS, JOUR_NUIT,
          PERE_NOEL, CHAPEAU, SAPIN]
MOTIFS = [a_la_duree(a) for a in MOTIFS]
CATALOGUE = {a.nom: a for a in MOTIFS}
