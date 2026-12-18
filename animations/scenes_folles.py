"""
Animations « folles » : lettres qui sautent partout, illustrations médicales et effets osés.
Toutes bouclent sans saut ; la plupart utilisent les niveaux de gris (aucune modification du circuit).

    python generer.py lettres-folles-angela
    python generer.py stethoscope --cablage direct
"""
from __future__ import annotations

import math

import numpy as np

from moteur import (Animation, CX, CY, N, POLICE_ETROITE, XX, YY, contour, croix, entree_sortie, glyphe,
                    sortie_elastique)
from scenes_nouvelles import IMAGE, TOUR, boucle_images, fondu_boucle, gris, tache


def coller_gris(img: np.ndarray, motif: np.ndarray, x: float, y: float, v: float = 1.0) -> None:
    """Pose un motif booléen à une position arrondie, avec la luminosité v (le plus clair l'emporte)."""
    xi, yi = int(round(x)), int(round(y))
    h, w = motif.shape
    for j in range(h):
        for i in range(w):
            if motif[j, i] and 0 <= yi + j < N and 0 <= xi + i < N:
                img[yi + j, xi + i] = max(img[yi + j, xi + i], v)


def trait(img: np.ndarray, pts, v: float = 1.0, pas: float = 0.25) -> None:
    """Ligne brisée tracée point par point (coordonnées flottantes arrondies)."""
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / pas))
        for k in range(n + 1):
            x, y = x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n
            xi, yi = int(round(x)), int(round(y))
            if 0 <= xi < N and 0 <= yi < N:
                img[yi, xi] = max(img[yi, xi], v)


def le_long(pts, s: float):
    """Point situé à la fraction s (0..1) de la longueur d'une ligne brisée."""
    longueurs = [math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:])]
    reste = max(0.0, min(1.0, s)) * sum(longueurs)
    for (a, b), l in zip(zip(pts, pts[1:]), longueurs):
        if reste <= l or l == 0:
            f = reste / l if l else 0
            return a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
        reste -= l
    return pts[-1]


# ====================================================================================== LETTRES QUI SAUTENT
def _lettres_folles_images() -> list:
    """ANG / ELA : les 6 lettres sautent dans tous les sens (rebonds sur les bords), puis reviennent en place."""
    rng = np.random.default_rng(21)
    lettres = [POLICE_ETROITE[c] for c in "ANGELA"]
    maison = [(1, 1), (6, 1), (11, 1), (1, 9), (6, 9), (11, 9)]
    pos = np.array(maison, float)
    images = []

    def dessiner(p, traine=None):
        img = gris()
        if traine is not None:
            for (x, y), l in zip(traine, lettres):
                coller_gris(img, l, x, y, 0.25)          # traînée : où la lettre était juste avant
        for (x, y), l in zip(p, lettres):
            coller_gris(img, l, x, y, 1.0)
        return img

    images += [dessiner(pos)] * 40                         # le mot, posé
    for k in range(12):                                    # les lettres tremblent : ça va partir…
        p = pos + rng.integers(-1, 2, pos.shape) * (k % 2)
        images.append(dessiner(p))
    vit = np.column_stack([rng.uniform(-0.55, 0.55, 6), rng.uniform(-0.9, -0.5, 6)])  # tout saute vers le haut
    g = 0.045                                              # gravité, en LED par image²
    for k in range(170):
        avant = pos.copy()
        vit[:, 1] += g
        pos += vit
        for i in range(6):
            if pos[i, 0] < -1 or pos[i, 0] > N - 3:        # murs : la lettre peut dépasser d'une LED
                vit[i, 0] *= -1
                pos[i, 0] = min(max(pos[i, 0], -1), N - 3)
            if pos[i, 1] > N - 6:                          # sol : rebond, avec un coup de pied au hasard
                pos[i, 1] = N - 6
                vit[i, 1] = -rng.uniform(0.75, 1.05)
                vit[i, 0] += rng.uniform(-0.25, 0.25)
            if pos[i, 1] < -2:
                vit[i, 1] = abs(vit[i, 1])
        vit[:, 0] = np.clip(vit[:, 0], -0.7, 0.7)
        images.append(dessiner(pos, avant))
    depart = pos.copy()
    cible = np.array(maison, float)
    for k in range(45):                                    # aimant : chaque lettre retourne à sa place
        s = sortie_elastique((k + 1) / 45)
        images.append(dessiner(depart + (cible - depart) * s))
    return images


LETTRES_FOLLES = boucle_images(_lettres_folles_images(), "lettres-folles-angela",
                               "ANGELA : les six lettres tremblent, sautent dans tous les sens en rebondissant "
                               "sur les bords, puis reviennent se ranger comme aimantées.")


# ------------------------------------------------------------------------------ lettres en orbite autour de la croix
def _orbite(t: float):
    texte = "PHARMACIE"
    n = len(texte)
    th = TOUR * t / 9.6
    img = gris()
    devant = []
    for i, c in enumerate(texte):
        a = th - i * TOUR / n
        x = CX - 10.5 * math.sin(a) - 2
        y = CY + 2.2 * math.cos(a) - 3
        z = math.cos(a)
        if z < 0:
            coller_gris(img, glyphe(c), x, y, 0.25)       # lettres du fond : sombres, derrière la croix
        else:
            devant.append((x, y, c))
    pulse = 0.5 + 0.25 * math.sin(TOUR * t / 1.2)
    img[croix(0.55)] = np.maximum(img[croix(0.55)], pulse)
    for x, y, c in devant:
        coller_gris(img, glyphe(c), x, y, 1.0)
    return img


ORBITE = Animation("lettres-en-orbite", 9.6, _orbite,
                   "Les lettres de PHARMACIE tournent en anneau 3D autour d'une petite croix ; "
                   "celles qui passent derrière s'assombrissent.")


# ====================================================================================== ILLUSTRATIONS MÉDICALES
# Stéthoscope : deux embouts en haut, deux tubes qui se rejoignent, un tube qui descend vers le pavillon.
_EMBOUT_G = [(3, 0), (3, 4), (5, 7), (7.5, 8.5)]
_EMBOUT_D = [(12, 0), (12, 4), (10, 7), (7.5, 8.5)]
_TUBE = [(7.5, 8.5), (7.5, 11), (8.5, 13), (10, 13.5)]
_PAVILLON = (12.2, 12.6)


def _stethoscope(t: float):
    img = gris()
    for chemin in (_EMBOUT_G, _EMBOUT_D, _TUBE):
        trait(img, chemin, 0.4)
    for x in (2, 3, 12, 13):
        img[0, x] = 0.75                                   # les embouts d'oreille
    d = np.hypot(XX - _PAVILLON[0], YY - _PAVILLON[1])
    # battement « boum-boum » : deux coups rapprochés toutes les 1,6 s
    p = t % 1.6
    coup = max(math.exp(-((p - 0.0) / 0.09) ** 2), math.exp(-((p - 0.3) / 0.09) ** 2))
    img[d <= 2.4] = 0.5 + 0.5 * coup
    img[d <= 1.0] = 1.0
    for depart in (0.0, 0.3):                              # onde sonore autour du pavillon
        age = (p - depart) % 1.6
        if age < 0.6:
            r = 2.8 + age * 6
            anneau = np.abs(d - r) < 0.55
            img[anneau] = np.maximum(img[anneau], 0.5 * (1 - age / 0.6))
        # le son remonte le tube jusqu'aux deux oreilles
        s = age / 0.5
        if s <= 1:
            montee = list(reversed(_TUBE))
            for branche in (_EMBOUT_G, _EMBOUT_D):
                chemin = montee + list(reversed(branche))[1:]
                for retard, v in ((0, 1.0), (0.06, 0.5), (0.12, 0.25)):
                    x, y = le_long(chemin, s - retard)
                    if s - retard >= 0:
                        tache(img, x, y, v)
    return np.clip(img, 0, 1)


STETHOSCOPE = Animation("stethoscope", 3.2, _stethoscope,
                        "Un stéthoscope : le pavillon bat « boum-boum », des ondes en sortent et le son remonte "
                        "les tubes jusqu'aux deux oreilles.")


def _thermometre(t: float):
    """Le mercure monte jusqu'à la fièvre (le bulbe clignote), puis redescend à 37 °C."""
    img = gris()
    tube = (XX >= 6) & (XX <= 9) & (YY >= 0) & (YY <= 11)
    bulbe = np.hypot(XX - 7.5, YY - 13) <= 2.6
    forme = tube | bulbe
    img[contour(forme)] = 0.35
    for y in range(2, 11, 2):
        img[y, 11] = 0.25                                  # graduations
        if y % 4 == 2:
            img[y, 12] = 0.25
    if t < 2.6:
        niveau = 5 + 6.6 * entree_sortie(t / 2.6)           # hauteur de mercure au-dessus du bulbe (en LED)
    elif t < 4.0:
        niveau = 11.6
    else:
        niveau = 11.6 - 6.6 * entree_sortie((t - 4.0) / 1.6)
    fievre = 2.6 <= t < 4.0
    eclat = 1.0 if not fievre or int((t - 2.6) / 0.2) % 2 == 0 else 0.5
    img[np.hypot(XX - 7.5, YY - 13) <= 1.6] = eclat
    haut = 11.0 - niveau + 1                               # y du sommet (réel)
    for y in range(0, 12):
        remplissage = max(0.0, min(1.0, (y + 1) - haut))   # dernière ligne partiellement remplie : gris
        if remplissage > 0:
            img[y, 7:9] = np.maximum(img[y, 7:9], remplissage * eclat)
    if fievre:                                             # petits traits de chaleur
        for x, y in ((3, 2), (12, 4), (3, 6)):
            if int((t - 2.6) / 0.2) % 2 == 0:
                img[y, x] = 0.75
    return img


THERMOMETRE = Animation("thermometre-fievre", 5.6, _thermometre,
                        "Un thermomètre : le mercure monte, la fièvre fait clignoter le bulbe, puis tout redescend.")


def _perfusion(t: float):
    """Poche de perfusion, goutte qui se forme et tombe dans la chambre, perle qui descend le tube."""
    img = gris()
    poche = (XX >= 4) & (XX <= 11) & (YY >= 0) & (YY <= 5)
    img[contour(poche)] = 0.5
    surface = 2.2 + 0.35 * math.sin(TOUR * t / 0.8)        # le liquide clapote
    liquide = poche & ~contour(poche) & (YY >= surface)
    img[liquide] = 0.25
    img[6, 7:9] = 0.5                                      # col de la poche
    chambre = (XX >= 6) & (XX <= 9) & (YY >= 7) & (YY <= 11)
    img[contour(chambre)] = 0.35
    img[11, 7:9] = 0.5                                     # fond de la chambre (liquide)
    p = (t % 0.8) / 0.8
    if p < 0.55:                                           # la goutte grossit au bout du col
        img[7, 7:9] = 0.25 + 0.75 * p / 0.55
    else:                                                  # elle tombe
        y = 7 + 3.2 * ((p - 0.55) / 0.45) ** 2
        tache(img, 7.5, y, 1.0)
    trait(img, [(7.5, 12), (7.5, 15)], 0.3)               # tubulure
    perle = 12 + 3.0 * ((t % 0.8) / 0.8)
    tache(img, 7.5, perle, 0.75)
    return np.clip(img, 0, 1)


PERFUSION = Animation("perfusion-goutte", 3.2, _perfusion,
                      "Une poche de perfusion : le liquide clapote, une goutte se forme, tombe, et descend le tube.")


def _vaccin(t: float):
    """Un virus hérissé tourne ; quatre anticorps en Y foncent dessus, il éclate, la croix apparaît."""
    img = gris()
    d = np.hypot(XX - CX, YY - CY)
    if t < 3.6:
        taille = 1.0 if t < 2.8 else 1.0 - 0.35 * (t - 2.8) / 0.8
        r = 2.6 * taille + 0.25 * math.sin(TOUR * t * 1.5)
        corps = d <= r
        img[corps] = 0.5
        img[contour(corps)] = 1.0
        for k in range(8):                                 # pointes qui tournent
            a = TOUR * k / 8 + t * 0.9
            for rr in (r + 1.0, r + 2.0):
                tache(img, CX + rr * math.cos(a), CY + rr * math.sin(a), 0.75 if rr > r + 1.5 else 0.5)
        if t > 2.8 and int(t / 0.1) % 2 == 0:
            img[corps] = 1.0                               # il clignote : touché !
        for k, (cx, cy) in enumerate(((0, 0), (15, 0), (0, 15), (15, 15))):   # anticorps
            s = entree_sortie(min(1.0, max(0.0, (t - 0.8 - 0.25 * k) / 1.8)))
            x = cx + (CX - cx) * s * 0.62
            y = cy + (CY - cy) * s * 0.62
            ux, uy = (CX - cx) / 10.6, (CY - cy) / 10.6    # direction vers le virus
            px, py = -uy, ux
            for b in (1, -1):                              # les deux bras du Y
                tache(img, x + ux + b * px, y + uy + b * py, 1.0)
            tache(img, x, y, 1.0)
            tache(img, x - ux, y - uy, 0.75)
    elif t < 4.6:                                          # éclatement en débris
        age = (t - 3.6) / 1.0
        for k in range(14):
            a = TOUR * k / 14 + 0.3
            r = 1.5 + age * 9
            tache(img, CX + r * math.cos(a), CY + r * math.sin(a), 1.0 - age)
        flash = d <= 2.5 * (1 - age)
        img[flash] = 1.0
    else:                                                  # la croix pousse, avec un halo qui respire
        p = min(1.0, (t - 4.6) / 0.8)
        forme = croix(0.2 + 0.65 * sortie_elastique(p))
        halo = croix(0.2 + 0.85 * sortie_elastique(p)) & ~forme
        fin = 1.0 if t < 7.4 else max(0.0, 1 - (t - 7.4) / 0.6)
        img[halo] = 0.25 * fin
        img[forme] = fin
        reflet = np.abs((XX + YY) / 2 - (-6 + 26 * ((t - 5.4) / 1.6))) <= 0.8
        if 5.4 < t < 7.0:
            img[forme & reflet] = 0.5
            img[forme & ~reflet] = 1.0
    return img


VACCIN = Animation("vaccin-contre-virus", 8.0, _vaccin,
                   "Un virus hérissé tourne au centre ; quatre anticorps en Y foncent dessus, il clignote, "
                   "éclate en débris, et la croix pousse à sa place.")


# ====================================================================================== EFFETS OSÉS
def _trou_noir(t: float):
    """La croix est aspirée en spirale par un trou noir, qui la recrache (trou blanc)."""
    forme = croix()
    ys, xs = np.nonzero(forme)
    r0 = np.hypot(xs - CX, ys - CY)
    a0 = np.arctan2(ys - CY, xs - CX)
    img = gris()
    if t < 1.0 or t >= 7.0:
        img[forme] = 1.0
        return img
    if t < 3.4:
        p = entree_sortie((t - 1.0) / 2.4)                 # aspiration
    elif t < 4.6:
        p = 1.0
    else:
        p = 1.0 - entree_sortie((t - 4.6) / 2.4)           # recrachée
    r = r0 * (1 - p) ** 1.3
    a = a0 + 5.5 * p * (1.2 - r0 / 12)                     # l'intérieur tourne plus vite
    for x, y, rr in zip(CX + r * np.cos(a), CY + r * np.sin(a), r):
        if p < 0.97:
            tache(img, x, y, 1.0 if rr > 0.6 else 0.5)
    # disque d'accrétion : anneau penché qui tourne, plus intense au milieu de l'effet
    force = math.sin(math.pi * min(1.0, max(0.0, (t - 1.0) / 6.0)))
    for k in range(14):
        th = TOUR * k / 14 + t * 3.0
        x = CX + 3.6 * math.cos(th)
        y = CY + 1.4 * math.sin(th)
        tache(img, x, y, 0.5 * force * (1.0 if math.sin(th) > 0 else 0.5))
    img[np.hypot(XX - CX, YY - CY) <= 1.0] = 0.0          # l'horizon : noir absolu
    if 4.6 <= t < 4.8:
        img[np.hypot(XX - CX, YY - CY) <= 3] = 1.0          # éclair du trou blanc
    return np.clip(img, 0, 1)


TROU_NOIR = Animation("trou-noir", 8.0, _trou_noir,
                      "La croix est aspirée en spirale par un trou noir entouré d'un disque qui tourne, "
                      "puis un éclair la recrache intacte.")


def _plasma(t: float):
    w = TOUR * t / 6.4
    v = (np.sin(XX / 2.3 + w) + np.sin(YY / 3.1 - 2 * w) + np.sin((XX + YY) / 4.0 + w)
         + np.sin(np.hypot(XX - CX - 4 * math.sin(w), YY - CY - 4 * math.cos(w)) / 1.8 - 3 * w))
    v = (v + 4) / 8                                        # 0..1
    img = 0.75 * v
    forme = croix(0.9)
    img[forme] = 0.25                                      # la croix en creux, sombre…
    img[contour(forme)] = 1.0                              # … et son contour bien net
    return img


PLASMA = Animation("plasma-croix", 6.4, _plasma,
                   "Un plasma de démo-scène ondule sur tout l'écran ; la croix se découpe au milieu.")


def _goutte(t: float):
    """Deux gouttes tombent dans une eau calme ; les ronds dans l'eau se croisent puis s'apaisent."""
    img = gris()
    for t0, (x, y) in ((0.0, (CX, CY)), (1.6, (4.5, 5.0)), (2.4, (11.0, 10.5))):
        age = ((t - t0 + 0.4) % 4.8) - 0.4
        if -0.4 < age < 0:                                 # la goutte tombe (elle grossit en approchant)
            tache(img, x, y - 0.0, 0.25 + 0.75 * (age + 0.4) / 0.4)
        elif 0 <= age < 2.4:
            d = np.hypot(XX - x, YY - y)
            front = age * 6.5
            onde = np.cos((d - front) * 1.6) * (d <= front) * np.exp(-age / 0.9) * np.exp(-((d - front) / 4) ** 2)
            img += np.clip(onde, 0, None)
            if age < 0.12:
                img[d <= 1.2] = 1.0                        # éclaboussure
    return np.clip(img, 0, 1)


GOUTTE = Animation("ronds-dans-l-eau", 4.8, _goutte,
                   "Des gouttes tombent dans une eau calme ; les ronds s'élargissent, se croisent et s'apaisent.")


def _glitch_images() -> list:
    """Croix « piratée » : décalages de lignes, blocs de bruit, image en négatif, puis retour au calme."""
    rng = np.random.default_rng(13)
    base = np.where(croix(), 1.0, 0.0)
    images = []
    for k in range(200):
        img = base.copy()
        crise = (40 <= k < 70) or (110 <= k < 125) or (150 <= k < 185)
        if crise:
            force = rng.random()
            for y in range(N):
                if rng.random() < 0.35 * force + 0.1:
                    img[y] = np.roll(img[y], int(rng.integers(-5, 6)))
            if rng.random() < 0.4:                         # fantôme décalé, en gris
                fantome = np.roll(base, int(rng.integers(-3, 4)), axis=1) * 0.25
                img = np.maximum(img, fantome)
            if rng.random() < 0.3:
                y0, x0 = int(rng.integers(0, 12)), int(rng.integers(0, 12))
                w = min(5, N - x0)
                img[y0:y0 + 3, x0:x0 + w] = rng.integers(0, 5, (3, w)) / 4
            if rng.random() < 0.12:
                img = 1.0 - img                            # négatif
            if rng.random() < 0.08:
                img[:] = 0.0                               # coupure
        elif rng.random() < 0.03:
            y = int(rng.integers(0, N))
            img[y] = np.roll(img[y], int(rng.choice([-2, 2])))   # petit raté isolé
        images.append(np.clip(img, 0, 1))
    return images


GLITCH = boucle_images(_glitch_images(), "glitch-croix",
                       "La croix est « piratée » : lignes décalées, blocs de bruit, négatif, coupures… "
                       "puis elle reprend son calme.")


def _pong(t: float):
    """Pong automatique : la balle est une gélule, les raquettes la suivent ; trajectoire périodique."""
    img = gris()
    for y in range(0, N, 2):
        img[y, 7] = 0.25                                   # filet
    k = t / IMAGE                                          # numéro d'image
    def rebond(u, periode, lo, hi):
        f = (u % (2 * periode)) / periode
        return lo + (hi - lo) * (f if f < 1 else 2 - f)
    bx = rebond(k, 40, 1.0, 13.0)                          # la gélule fait 2 LED de large
    by = rebond(k + 17, 60, 0.0, 15.0)
    for cote, xr in ((0, 0), (1, 15)):
        vers_moi = (cote == 0 and (k % 80) >= 40) or (cote == 1 and (k % 80) < 40)
        proche = 1 - min(1.0, abs((bx + 1) - xr) / 13)
        cible = by if vers_moi else CY
        yr = CY + (cible - CY) * (proche if vers_moi else 0.3)
        y0 = int(round(min(max(yr - 1.5, 0), N - 4)))
        img[y0:y0 + 4, xr] = 1.0
    xi, yi = int(round(bx)), int(round(by))
    img[yi, xi] = 1.0
    img[yi, xi + 1] = 0.5                                  # gélule bicolore : une moitié pleine, l'autre en gris
    trace_x, trace_y = int(round(rebond(k - 3, 40, 1.0, 13.0))), int(round(rebond(k + 14, 60, 0.0, 15.0)))
    img[trace_y, trace_x] = max(img[trace_y, trace_x], 0.25)
    return img


PONG = Animation("pong-gelule", 7.68, _pong,
                 "Une partie de Pong sans fin : la balle est une gélule bicolore, les raquettes la suivent.")


def _galaxie(t: float):
    """Galaxie à deux bras qui tourne ; le cœur brille et des étoiles scintillent."""
    rng = np.random.default_rng(8)
    img = gris()
    rot = math.pi * t / 6.4                                # un demi-tour : la galaxie à 2 bras se superpose
    for k in range(36):                                    # les étoiles vont par paires, une sur chaque bras
        u = rng.random()
        r = 0.8 + 7.5 * u
        bruit = rng.normal(0, 0.25)
        scint = 0.5 + 0.5 * math.sin(TOUR * t / 3.2 * (1 + k % 2) + k)
        for bras in (0.0, math.pi):
            a = bras + 2.2 * math.log(1 + r) + bruit + rot
            x, y = CX + r * math.cos(a), CY + 0.75 * r * math.sin(a)
            tache(img, x, y, (1.0 - 0.6 * u) * (0.6 + 0.4 * scint))
    img[np.hypot(XX - CX, YY - CY) <= 1.3] = 1.0
    return np.clip(img, 0, 1)


GALAXIE = Animation("galaxie-spirale", 6.4, _galaxie,
                    "Une galaxie spirale à deux bras tourne lentement ; son cœur brille et les étoiles scintillent.")


FOLLES = [LETTRES_FOLLES, ORBITE, STETHOSCOPE, THERMOMETRE, PERFUSION, VACCIN,
          TROU_NOIR, PLASMA, GOUTTE, GLITCH, PONG, GALAXIE]
CATALOGUE = {a.nom: a for a in FOLLES}
