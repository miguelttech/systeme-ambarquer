"""
Nouvelles animations : niveaux de gris, simulations et jeux, toutes en boucle.

Les niveaux de gris ne demandent aucune modification du circuit. Une image dure 4 balayages (32 ms) ;
une LED de niveau k est allumée pendant k balayages sur 4 (voir NIVEAUX et ORDRE_PWM dans moteur.py).
Une fonction image(t) renvoie donc soit des booléens (noir et blanc, comme avant), soit des réels de 0 à 1.

    python generer.py adn-3d
    python generer.py flammes-croix --cablage direct
"""
from __future__ import annotations

import math

import numpy as np

from moteur import Animation, CX, CY, N, XX, YY, contour, croix, vide

TOUR = 2 * math.pi
IMAGE = 0.032                       # durée d'une image (s) : 4 balayages de 8 ms


def gris() -> np.ndarray:
    return np.zeros((N, N), float)


def tache(img: np.ndarray, x: float, y: float, v: float = 1.0) -> None:
    """Allume un point à une position non entière, réparti sur les 4 LED voisines (bord adouci)."""
    x0, y0 = math.floor(x), math.floor(y)
    fx, fy = x - x0, y - y0
    for dx, dy, w in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        xi, yi = x0 + dx, y0 + dy
        if 0 <= xi < N and 0 <= yi < N:
            img[yi, xi] = max(img[yi, xi], v * w * 1.6)


def boucle_images(images: list, nom: str, description: str) -> Animation:
    """Animation qui rejoue une liste d'images précalculées (simulations), 32 ms chacune."""
    n = len(images)

    def image(t: float):
        return images[int(round(t / IMAGE)) % n]
    return Animation(nom, n * IMAGE, image, description)


def fondu_boucle(images: list, recouvrement: int) -> list:
    """Raccorde la fin d'une simulation à son début par un fondu enchaîné : la boucle n'a pas de saut."""
    n = len(images) - recouvrement
    out = [np.asarray(im, float).copy() for im in images[:n]]
    for k in range(recouvrement):
        w = (k + 1) / (recouvrement + 1)
        out[k] = (1 - w) * np.asarray(images[n + k], float) + w * out[k]
    return out


# ------------------------------------------------------------------------------ ADN en double hélice 3D
def _adn(t: float):
    img = gris()
    rot = TOUR * t / 3.2
    for y in range(N):
        a = y * 0.52 + rot
        xa, za = CX + 5.2 * math.sin(a), math.cos(a)
        xb, zb = CX + 5.2 * math.sin(a + math.pi), math.cos(a + math.pi)
        if y % 3 == 1:                                   # barreaux entre les deux brins, en retrait
            for x in range(int(round(min(xa, xb))) + 1, int(round(max(xa, xb)))):
                img[y, x] = max(img[y, x], 0.25)
        for x, z in ((xa, za), (xb, zb)):
            tache(img, x, y, 1.0 if z > 0 else 0.45)     # brin de devant brillant, brin de derrière sombre
    return np.clip(img, 0, 1)


ADN = Animation("adn-3d", 6.4, _adn,
                "Une double hélice d'ADN tourne sur elle-même ; le brin du fond est plus sombre (niveaux de gris).")


# ------------------------------------------------------------------------------ flammes autour de la croix
def _flammes_images() -> list:
    rng = np.random.default_rng(5)
    h = N + 3
    feu = np.zeros((h, N))
    silhouette = croix(0.85)
    bord = contour(silhouette)
    images = []
    for k in range(260):
        feu[-1] = 0.55 + 0.45 * rng.random(N)            # braises au sol
        nouveau = np.zeros_like(feu)
        nouveau[-1] = feu[-1]
        for y in range(h - 1):
            for x in range(N):
                sx = min(N - 1, max(0, x + int(rng.integers(-1, 2))))
                nouveau[y, x] = max(0.0, feu[y + 1, sx] - rng.random() * 0.19)
        feu = nouveau
        img = feu[h - N:].copy()
        img[silhouette] = 0.0                            # la croix se découpe en noir devant le feu
        img[bord] = 1.0
        images.append(img)
    return fondu_boucle(images[40:], 30)                 # on attend que le feu ait pris, puis on boucle


FLAMMES = boucle_images(_flammes_images(), "flammes-croix",
                        "La croix se découpe devant un feu qui monte et ondule (niveaux de gris).")


# ------------------------------------------------------------------------------ sablier : le sable remplit la croix
def _sable_images() -> list:
    rng = np.random.default_rng(3)
    forme = croix()
    paroi = contour(forme)
    dedans = forme & ~paroi
    places = int(dedans.sum())
    sable = np.zeros((N, N), bool)
    haut = int(np.argmax(dedans.any(axis=1)))            # première ligne intérieure
    cols = np.flatnonzero(dedans[haut])
    images, vide_ok = [], False

    bas = int(N - 1 - np.argmax(dedans[::-1].any(axis=1)))    # dernière ligne intérieure
    sortie = set(np.flatnonzero(dedans[bas]).tolist())      # colonnes du goulot, ouvert pour vider

    def libre(y, x, fond_ouvert=False):
        if fond_ouvert and y > bas and x in sortie:
            return y >= N or not sable[y, x]
        return 0 <= y < N and 0 <= x < N and dedans[y, x] and not sable[y, x]

    phase, attente = "remplir", 0
    for k in range(600):
        if phase == "remplir" and k % 2 == 0 and not sable[haut, cols].all():
            sable[haut, int(rng.choice(cols))] = True
        ouvert = phase == "vider"
        for y in range(N - 1, -1, -1):
            xs = np.flatnonzero(sable[y])
            rng.shuffle(xs)
            for x in xs:
                if libre(y + 1, x, ouvert):
                    sable[y, x] = False
                    if y + 1 < N:
                        sable[y + 1, x] = True
                    continue
                for dx in rng.permutation([-1, 1]):
                    if libre(y + 1, x + dx, ouvert):
                        sable[y, x] = False
                        if y + 1 < N and 0 <= x + dx < N:
                            sable[y + 1, x + dx] = True
                        break
                else:
                    dx = int(rng.choice([-1, 1]))
                    if rng.random() < 0.5 and libre(y, x + dx):
                        sable[y, x] = False
                        sable[y, x + dx] = True
        img = np.where(paroi, 0.5, 0.0)                  # le verre, en demi-teinte
        if ouvert:
            for x in sortie:
                img[bas + 1:, x] = 0.0                   # le goulot s'ouvre
        img[sable] = 1.0
        images.append(img)
        if phase == "remplir" and sable.sum() >= places:
            phase, attente = "plein", 0
        elif phase == "plein":
            attente += 1
            if attente > 45:
                phase = "vider"
        elif phase == "vider" and not sable.any():
            vide_ok = True
            break
    assert vide_ok, "le sablier ne s'est pas vidé"
    return images + [images[-1]] * 8


SABLE = boucle_images(_sable_images(), "sablier-croix",
                      "Des grains de sable remplissent la croix comme un sablier, puis s'écoulent par le bas.")


# ------------------------------------------------------------------------------ Tetris : les blocs construisent la croix
def _tetris_images() -> list:
    cible = [(3, r) for r in range(1, 7)] + [(4, r) for r in range(1, 7)] \
        + [(c, r) for r in (3, 4) for c in (1, 2, 5, 6)]   # cases de 2 x 2 LED (colonne, ligne)
    cible.sort(key=lambda p: (-p[1], abs(p[0] - 3.5)))
    poses, images = [], []

    def dessiner(blocs, extra=None):
        img = vide()
        for c, r in blocs + ([extra] if extra else []):
            x, y = c * 2, int(round(r * 2))
            img[max(0, y):max(0, y + 2), x:x + 2] = True
        return img

    for c, r in cible:
        y, x = -1.0, 3.5 if c >= 3.5 else 3.0
        while y < r:
            y = min(r, y + 1.0)
            if x != c:
                x += 0.5 if c > x else -0.5
            images.append(dessiner(poses, (round(x), y)))
        poses.append((c, r))
        images.append(dessiner(poses))
    plein = dessiner(poses)
    for k in range(6):                                   # « ligne complète » : la croix clignote
        images += [plein] * 4 + [vide()] * 3
    for k in range(8):                                   # puis s'efface de haut en bas
        img = plein.copy()
        img[:2 * k + 2] = False
        images += [img] * 2
    return images + [vide()] * 6


TETRIS = boucle_images(_tetris_images(), "tetris-croix",
                       "Des blocs tombent comme dans Tetris et s'emboîtent pour construire la croix.")


# ------------------------------------------------------------------------------ Snake trace la croix
def _chemin_croix() -> list:
    coins = [(6, 1), (9, 1), (9, 6), (14, 6), (14, 9), (9, 9), (9, 14), (6, 14), (6, 9), (1, 9), (1, 6), (6, 6)]
    pts = []
    for (x0, y0), (x1, y1) in zip(coins, coins[1:] + coins[:1]):
        n = max(abs(x1 - x0), abs(y1 - y0))
        pts += [(x0 + (x1 - x0) * i // n, y0 + (y1 - y0) * i // n) for i in range(n)]
    return pts


def _snake_images() -> list:
    chemin = _chemin_croix()
    forme = croix(bras=6.5, demi_largeur=1.6)
    images = []
    for k in range(len(chemin) + 6):                     # le serpent fait le tour, sa trace reste en gris
        img = gris()
        for x, y in chemin[:max(0, k - 5)]:
            img[y, x] = 0.25
        for i in range(6):
            j = k - i
            if 0 <= j < len(chemin):
                x, y = chemin[j]
                img[y, x] = 1.0
        images.append(img)
    d = np.hypot(XX - CX, YY - CY)
    for k in range(30):                                  # la croix se remplit depuis le centre
        img = gris()
        for x, y in chemin:
            img[y, x] = 1.0
        img[forme & (d <= k * 0.35)] = 0.75
        images.append(img)
    plein = images[-1]
    images += [plein] * 25
    for k in range(16):                                  # fondu au noir, sur 5 niveaux
        images.append(plein * (1 - (k + 1) / 16))
    return images + [gris()] * 6


SNAKE = boucle_images(_snake_images(), "snake-croix",
                      "Un serpent fait le tour de la croix en laissant sa trace, puis la croix se remplit et s'éteint en fondu.")


# ------------------------------------------------------------------------------ gélules qui fusionnent (métaballs)
def _metaballs(t: float):
    w = TOUR * t / 6.4
    centres = [(CX + 4.5 * math.sin(w), CY + 3.0 * math.sin(2 * w)),
               (CX + 4.5 * math.sin(w + 2.1), CY + 3.5 * math.cos(w)),
               (CX + 3.0 * math.cos(2 * w), CY + 4.5 * math.sin(w + 1.0))]
    champ = sum(3.2 / ((XX - x) ** 2 + (YY - y) ** 2 + 0.5) for x, y in centres)
    return np.clip((champ - 0.75) / 0.5, 0, 1)            # bord adouci : la matière se fond en gris


METABALLS = Animation("gelules-fusion", 6.4, _metaballs,
                      "Trois gouttes lumineuses se cherchent, fusionnent comme du mercure puis se séparent.")


# ------------------------------------------------------------------------------ croix qui respire, avec halo
def _respire(t: float):
    s = 0.5 - 0.5 * math.cos(TOUR * t / 3.2)
    forme = croix(0.82)
    grande = croix(1.05)
    img = gris()
    img[grande & ~forme] = 0.35 * s                      # halo autour de la croix
    img[forme] = 0.3 + 0.7 * s
    reflet = np.abs((XX + YY) / 2 - (-6 + 28 * ((t / 3.2) % 1))) <= 1.0
    img[forme & reflet] = 1.0                            # reflet qui traverse la croix
    return img


RESPIRE = Animation("croix-respire-douceur", 6.4, _respire,
                    "La croix s'allume et s'éteint en douceur, entourée d'un halo, avec un reflet qui passe.")


# ------------------------------------------------------------------------------ test des niveaux de gris dans Proteus
def _test_gris(t: float):
    """En haut : 4 bandes fixes à 25, 50, 75 et 100 %. En bas : la croix monte et descend sur les 5 niveaux."""
    img = gris()
    for b in range(4):
        img[0:7, b * 4:(b + 1) * 4] = (b + 1) / 4
    p = (t % 2.0) / 2.0
    niveau = round(4 * (1 - abs(2 * p - 1))) / 4
    bas = np.zeros((N, N), bool)
    bas[8:16, 6:10] = True
    bas[10:14, 2:14] = True
    img[bas] = niveau
    return img


TEST_GRIS = Animation("test-niveaux-de-gris", 4.096, _test_gris,
                      "Mire de test : 4 bandes de luminosité différente et une croix qui passe par les 5 niveaux.")

NOUVELLES = [ADN, FLAMMES, SABLE, TETRIS, SNAKE, METABALLS, RESPIRE]
CATALOGUE = {a.nom: a for a in NOUVELLES + [TEST_GRIS]}
