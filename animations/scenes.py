"""
Bibliothèque d'animations de la Pharmacie Angela (chaque scène : t en secondes -> image 16x16).

Règles de lisibilité sur un écran de 16 x 16 LED :
  - traits d'au moins 2 LED pour les formes principales ;
  - une LED de marge autour des formes quand c'est possible ;
  - grande police 10 x 14 pour les mots-clés, police 5 x 7 au centre pour les phrases ;
  - chaque information reste affichée assez longtemps pour être lue (pauses).
"""
from __future__ import annotations

import math

import numpy as np

from moteur import (POLICE_ETROITE, Animation, CX, CY, N, XX, YY, anneau, bande_diagonale, bande_texte,
                    coeur, coller, contour, croix, depuis_texte, disque, dissolution, enchainer, entree_quad,
                    entree_sortie, grande_bande, phase, points, sortie_depassement, sortie_elastique,
                    sortie_quad, sortie_rebond, texte_defilant, texte_vague, vide)

DUREE_MEMOIRE = 65.536   # 2 compteurs + 27C512 à 1 kHz


# =====================================================================================================
# 1. Éveil de la croix (4,1 s)
# =====================================================================================================
def _eveil(t: float):
    img = vide()
    if t < 0.25:                                         # étincelle
        return disque(0.8 + 1.0 * phase(t, 0, 0.25))
    if t < 0.85:                                         # onde de choc
        p = phase(t, 0.25, 0.85)
        img |= anneau(1 + 11 * sortie_quad(p), 1.2)
        if p > 0.3:
            img |= anneau(1 + 11 * sortie_quad((p - 0.3) / 0.7), 0.8)
    if 0.7 <= t:
        if t < 1.6:                                      # croix élastique
            img |= croix(echelle=max(0.05, sortie_elastique(phase(t, 0.7, 1.6))))
        elif t < 2.3:                                    # reflet
            img |= croix() & ~bande_diagonale(-4 + 24 * entree_sortie(phase(t, 1.6, 2.3)), 2.2)
        elif t < 3.3:                                    # battements
            b = max(0.0, math.sin(phase(t, 2.3, 3.3) * 4 * math.pi)) ** 3
            img |= croix(echelle=1 + 0.25 * b)
            if b > 0.6:
                img |= anneau(9.5 + 2 * b, 0.9)
        else:                                            # poussière
            img |= dissolution(croix(), phase(t, 3.3, 4.0))
    return img


EVEIL = Animation("eveil-de-la-croix", 4.096, _eveil,
                  "Étincelle, onde de choc, croix élastique, reflet, battement, dissolution.")


# =====================================================================================================
# Outils texte
# =====================================================================================================
def defilement(nom: str, texte: str, vitesse: float = 16.0) -> Animation:
    """Texte 5x7 qui entre par la droite et sort par la gauche (vitesse en colonnes par seconde)."""
    duree = (bande_texte(texte).shape[1] + N) / vitesse
    return Animation(nom, duree, lambda t: texte_defilant(texte, t * vitesse, y=4), f"« {texte} » défilant.")


def grand_defilement(nom: str, texte: str, vitesse: float = 20.0) -> Animation:
    """Texte en grandes lettres 10x14 (traits de 2 LED)."""
    bande = grande_bande(texte)
    duree = (bande.shape[1] + N) / vitesse
    return Animation(nom, duree, lambda t: coller(vide(), bande, N - int(round(t * vitesse)), 1),
                     f"« {texte} » en lettres de 14 LED de haut.")


# =====================================================================================================
# 2. « PHARMACIE » en grandes lettres
# =====================================================================================================
PHARMACIE = grand_defilement("pharmacie-grandes-lettres", "PHARMACIE")


# =====================================================================================================
# 3. « ANGELA » : les lettres tombent, rebondissent, se synchronisent, puis repartent
# =====================================================================================================
_CASES = [(1, 0), (6, 0), (11, 0), (1, 9), (6, 9), (11, 9)]      # 3 lettres par ligne, 2 lignes


def _angela(t: float):
    img = vide()
    for k, c in enumerate("ANGELA"):
        x, y_fin = _CASES[k]
        debut = 0.3 * k
        y = -8 + (y_fin + 8) * sortie_rebond(phase(t, debut, debut + 0.7))   # chute avec rebonds
        if 2.6 <= t < 3.8:                                                     # sautent toutes ensemble
            y -= 2.2 * abs(math.sin(phase(t, 2.6, 3.8) * 3 * math.pi))
        if t >= 4.6:                                                           # repartent vers le bas
            y += 20 * entree_quad(phase(t, 4.6 + 0.08 * k, 5.4 + 0.08 * k))
        img = coller(img, POLICE_ETROITE[c], x, int(round(y)))
    if 3.8 <= t < 4.4 and int((t - 3.8) / 0.1) % 2 == 0:                       # clignotement final
        img = vide()
    return img


ANGELA = Animation("angela-lettres-qui-tombent", 5.9, _angela,
                   "Les lettres d'ANGELA tombent une à une, rebondissent, sautent ensemble et clignotent.")


# =====================================================================================================
# 4. Coupe d'Hygie : la coupe se remplit de lumière, le serpent s'enroule autour du pied
# =====================================================================================================
COUPE = depuis_texte([
    "................",
    "................",
    "..############..",
    "..############..",
    "...##########...",
    "....########....",
    ".....######.....",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".....######.....",
    "....########....",
    "................",
])


def _chemin_serpent(n: int = 400):
    """Trajet du serpent : spirale autour du pied, puis le long de la coupe, tête au-dessus du bord."""
    pts = []
    for i in range(120):                                   # 1,5 tour autour du pied (lignes 12 -> 7)
        s = i / 119
        pts.append((7.5 + 3.3 * math.sin(2 * math.pi * 1.5 * s + math.pi / 2), 12.3 - 5.3 * s))
    pts += [(11.5, 6.3), (12.8, 5.3), (14.0, 4.2), (14.6, 2.6), (14.3, 1.2), (13.0, 0.4), (11.5, 0.4)]
    seg = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    total, out, acc, j = sum(seg), [], 0.0, 0
    for k in range(n):                                     # rééchantillonnage à pas constant
        d = total * k / (n - 1)
        while j < len(seg) - 1 and acc + seg[j] < d:
            acc += seg[j]
            j += 1
        u = 0 if seg[j] == 0 else (d - acc) / seg[j]
        out.append((pts[j][0] + u * (pts[j + 1][0] - pts[j][0]), pts[j][1] + u * (pts[j + 1][1] - pts[j][1])))
    return out


CHEMIN = _chemin_serpent()


def _hygie(t: float):
    niveau = 16 - 16 * sortie_quad(phase(t, 0, 1.4))      # 0 - 1.4 : la coupe apparaît de bas en haut
    coupe = COUPE & (YY >= niveau)
    tete = int((len(CHEMIN) - 1) * entree_sortie(phase(t, 1.4, 4.8)))
    serpent = vide()
    if t >= 1.4:                                           # 1.4 - 4.8 : le serpent glisse
        serpent = points(CHEMIN[max(0, tete - 260):tete + 1])
        hx, hy = CHEMIN[tete]
        serpent = points([(hx, hy), (hx - 1, hy), (hx, hy + 1), (hx - 1, hy + 1)], serpent)   # tête 2x2
        if t > 4.8 and int(t / 0.18) % 3 == 0:                                                   # langue
            serpent = points([(hx - 2, hy + 1), (hx - 3, hy + 1.6)], serpent)
    img = coupe ^ serpent                                  # XOR : le serpent passe devant / derrière le pied
    if 5.2 <= t < 6.6 and int((t - 5.2) / 0.35) % 2 == 1:  # la coupe pulse (plein / contour)
        img = contour(coupe) | serpent
    if t >= 6.8:                                           # l'emblème s'évapore
        img = dissolution(img, phase(t, 6.8, 7.9), graine=3)
    return img


HYGIE = Animation("coupe-hygie-serpent", 8.0, _hygie,
                  "La coupe d'Hygie se dessine, le serpent s'enroule autour du pied et sort la langue.")


# =====================================================================================================
# 5. Croix 3D pivotante puis illuminée par vagues
# =====================================================================================================
def _croix_3d(t: float):
    if t < 3.2:                                                     # deux tours sur elle-même
        c = math.cos(4 * math.pi * entree_sortie(phase(t, 0, 3.2)))
        if abs(c) < 0.18:                                           # vue de profil : une barre épaisse
            return (abs(XX - CX) <= 1.0) & (abs(YY - CY) <= 6)
        u, v = (XX - CX) / c, YY - CY
        return ((abs(u) <= 2.0) & (abs(v) <= 6)) | ((abs(v) <= 2.0) & (abs(u) <= 6))
    c = croix()
    d = np.hypot(XX - CX, YY - CY)
    if t < 4.2:                                                     # remplissage depuis le centre
        return c & (d <= 9 * sortie_quad(phase(t, 3.2, 4.2)))
    if t < 6.2:                                                     # vagues sombres qui traversent la croix
        return c & ~(np.sin(d * 1.1 - (t - 4.2) * 9) > 0.55)
    if t < 7.0:                                                     # contour qui clignote puis plein
        return contour(c) if int((t - 6.2) / 0.2) % 2 == 0 else c
    return c


CROIX_3D = Animation("croix-3d-et-vagues", 7.2, _croix_3d,
                     "La croix pivote en 3D, se remplit depuis le centre, des vagues de lumière la traversent.")


# =====================================================================================================
# 6. « BIENVENUE » qui ondule comme un drapeau
# =====================================================================================================
BIENVENUE = Animation("bienvenue-drapeau", (bande_texte("BIENVENUE").shape[1] + N) / 17,
                      lambda t: texte_vague("BIENVENUE", t * 17, t, amplitude=3.0),
                      "« BIENVENUE » défile en ondulant comme un drapeau.")


# =====================================================================================================
# 7. Moniteur cardiaque (ECG) puis cœur qui bat
# =====================================================================================================
def _signal_ecg(u: float) -> float:
    """Hauteur (en LED, vers le haut) d'un battement ECG ; période 1 s."""
    p = u % 1.0
    if 0.10 < p < 0.20:
        return 1.2 * math.sin((p - 0.10) / 0.10 * math.pi)        # onde P
    if 0.26 < p < 0.29:
        return -1.5                                                # Q
    if 0.29 <= p < 0.33:
        return 7.5                                                 # R
    if 0.33 <= p < 0.36:
        return -3.0                                                # S
    if 0.50 < p < 0.68:
        return 2.0 * math.sin((p - 0.50) / 0.18 * math.pi)        # onde T
    return 0.0


def _ecg(t: float, base: float = 10.0, vitesse: float = 16.0):
    """Balayage façon moniteur : un curseur écrit la courbe de gauche à droite, avec un trou devant lui."""
    img = vide()
    curseur = t * vitesse
    ys = []
    for x in range(N):
        retard = ((curseur - x) % N) / vitesse                  # depuis quand le curseur est passé ici
        ys.append(None if retard < 0.12 or t - retard < 0 else int(round(base - _signal_ecg(t - retard))))
    for x in range(N):
        if ys[x] is None:
            continue
        y1 = ys[x - 1] if x > 0 and ys[x - 1] is not None else ys[x]
        for y in range(min(ys[x], y1), max(ys[x], y1) + 1):     # relie les colonnes : trait continu
            if 0 <= y < N:
                img[y, x] = True
    return img


def _cardio(t: float):
    if t < 4.0:
        return _ecg(t)
    p = (t - 4.0) % 1.0                                         # 4.0 - 8.0 : le cœur bat « poum-poum »
    b = max(math.exp(-((p - 0.05) / 0.06) ** 2), 0.7 * math.exp(-((p - 0.28) / 0.06) ** 2))
    e = 0.78 * sortie_depassement(phase(t, 4.0, 4.5)) * (1 - entree_quad(phase(t, 7.5, 8.0))) * (1 + 0.16 * b)
    img = coeur(e) if e > 0.05 else vide()
    if t < 7.5 and p < 0.45:                                    # une onde part à chaque battement
        img |= anneau(6 + 14 * p, 0.9, cy=8.0) & ~coeur(e + 0.1)
    return img


CARDIO = Animation("ecg-et-coeur", 8.0, _cardio,
                   "Moniteur cardiaque qui trace un ECG, puis un cœur qui bat avec une onde à chaque battement.")


# =====================================================================================================
# 8. Feu d'artifice puis les étincelles se rassemblent en croix
# =====================================================================================================
_RNG = np.random.default_rng(2026)
_FUSEES = [(0.0, 4.0, 4.5), (1.5, 11.5, 5.0), (3.0, 7.5, 3.5)]       # (départ, x, hauteur d'explosion)
_ETINCELLES = [[(math.cos(a) * v, math.sin(a) * v) for a, v in
                zip(np.linspace(0, 2 * math.pi, 16, endpoint=False) + _RNG.uniform(0, 0.4),
                    _RNG.uniform(6.5, 9.0, 16))] for _ in _FUSEES]
_CIBLES = [(x, y) for y in range(N) for x in range(N) if croix()[y, x]]
_DEPARTS = [(float(_RNG.uniform(-4, 20)), float(_RNG.uniform(-4, 20))) for _ in _CIBLES]


def _artifice(t: float):
    img = vide()
    if t < 5.5:
        for (t0, x, h), etincelles in zip(_FUSEES, _ETINCELLES):
            dt = t - t0
            if 0 <= dt < 0.7:                                              # la fusée monte (avec traînée)
                y = 15 - (15 - h) * sortie_quad(dt / 0.7)
                img = points([(x, y), (x, y + 1), (x, y + 2.2)], img)
            elif 0.7 <= dt < 2.1:                                          # explosion + gravité
                s = dt - 0.7
                if s < 0.12:
                    img |= disque(1.6, x, h)
                if s < 1.0 or int(s / 0.07) % 2 == 0:                      # scintillent en mourant
                    img = points([(x + vx * s, h + vy * s + 5 * s * s) for vx, vy in etincelles], img)
        return img
    p = entree_sortie(phase(t, 5.5, 7.6))                                  # les étincelles se posent sur la croix
    img = points([(sx + (cx - sx) * p, sy + (cy - sy) * p) for (sx, sy), (cx, cy) in zip(_DEPARTS, _CIBLES)])
    if t >= 7.6:
        img = croix()
        if t < 8.4:
            img &= ~bande_diagonale(-4 + 24 * phase(t, 7.6, 8.4), 2.2)
    return img


ARTIFICE = Animation("feu-artifice-croix", 9.0, _artifice,
                     "Trois fusées éclatent, puis les étincelles se rassemblent pour former la croix.")


# =====================================================================================================
# 9. « A VOTRE SERVICE » puis logo final (croix + deux satellites en orbite), retour au noir
# =====================================================================================================
SERVICE = defilement("a-votre-service", "A VOTRE SERVICE", vitesse=18)


def logo_final(duree: float) -> Animation:
    def image(t):
        if t < 1.0:                                                     # la croix se construit ligne par ligne
            return croix() & (YY <= 16 * phase(t, 0, 1.0))
        fin = duree - 2.0
        a = 2 * math.pi * 0.6 * (t - 1.0)
        orbite = [(CX + 7.2 * math.cos(a + k * math.pi - d), CY + 7.2 * math.sin(a + k * math.pi - d))
                  for k in (0, 1) for d in (0, 0.25)]
        img = points(orbite, croix(echelle=1 + 0.08 * math.sin(math.pi * (t - 1.0))))
        if t >= fin:
            img = dissolution(img, phase(t, fin, duree - 0.15), graine=5)
        return img
    return Animation("logo-final", duree, image, "Croix qui respire, deux satellites en orbite, fondu au noir.")


# =====================================================================================================
# Le spectacle complet : exactement la durée de la mémoire, donc la boucle est parfaite
# =====================================================================================================
_SCENES = [EVEIL, PHARMACIE, ANGELA, HYGIE, CROIX_3D, BIENVENUE, CARDIO, ARTIFICE, SERVICE]
LOGO = logo_final(DUREE_MEMOIRE - sum(a.duree for a in _SCENES))
SPECTACLE = enchainer("spectacle-pharmacie-angela", _SCENES + [LOGO],
                      "Le spectacle complet de 65 s de la Pharmacie Angela.")

CATALOGUE = {a.nom: a for a in _SCENES + [LOGO, SPECTACLE]}
