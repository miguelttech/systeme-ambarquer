"""
Moteur d'animation du feu de pharmacie « Pharmacie Angela ».

Idée clé
--------
Le compteur 74HC4040 envoie son adresse directement aux EPROM :
    bits 0..2  -> la ligne balayée (0..7)
    bits 3..   -> le numéro de « balayage » (un balayage = les 8 lignes = 8 coups d'horloge)
Le circuit ne sait pas ce qu'est une « image » : c'est le CONTENU des EPROM qui décide combien de
balayages consécutifs montrent la même image. L'ancien générateur répétait chaque image 32 fois
(256 ms -> 4 images/s). Ici on choisit librement : 4 balayages par image = 32 ms -> 31 images/s.

Une animation est une fonction  image(t) -> tableau 16x16 de booléens  (t en secondes).
Le moteur l'échantillonne au rythme voulu et fabrique les 4 fichiers .BIN.
"""
from __future__ import annotations

import math
import os
import random
from dataclasses import dataclass
from typing import Callable, Iterable

import numpy as np

N = 16                     # écran 16 x 16
Image = np.ndarray         # (16, 16) bool, [ligne, colonne], ligne 0 = haut


# =====================================================================================================
# Matériel
# =====================================================================================================
@dataclass(frozen=True)
class Materiel:
    nom: str
    horloge_hz: float        # fréquence du générateur DCLOCK
    bits_adresse: int        # nombre de bits d'adresse réellement pilotés par les compteurs
    taille_eprom: int        # octets du fichier .BIN (taille de la puce)

    @property
    def balayages(self) -> int:            # nombre de balayages distincts avant que le compteur reboucle
        return (1 << self.bits_adresse) // 8

    @property
    def duree_balayage(self) -> float:     # secondes
        return 8 / self.horloge_hz

    @property
    def duree_totale(self) -> float:
        return self.balayages * self.duree_balayage


# Montage actuel (celui du camarade) : un 74HC4040 (Q0..Q11 -> A0..A11), A12 à la masse, 27C64, 1 kHz.
MONTAGE_ACTUEL = Materiel("1 compteur, 4 x 27C64, 1 kHz", 1000, 12, 8192)

# Montage amélioré : U7 (horloge = Q11 de U1) pilote A12..A15 de 4 x 27C512 -> 16 bits d'adresse, 65,5 s.
MONTAGE_27C512 = Materiel("2 compteurs, 4 x 27C512, 1 kHz", 1000, 16, 65536)

# Câblage du groupe (voir proteus/CABLAGE.md) : à compenser dans les octets.
# Un montage refait avec le tutoriel (D0 -> broche 1 partout) : COLONNES_INVERSEES = set() (generer.py --cablage direct).
RETOURNER_HAUT = True                      # matrices du haut retournées verticalement
COLONNES_INVERSEES = {"U3_HG.BIN", "U6_BD.BIN"}   # D0 -> colonne de droite sur ces deux matrices
QUADRANTS = {"U3_HG.BIN": (0, 0), "U4_HD.BIN": (0, 8), "U5_BG.BIN": (8, 0), "U6_BD.BIN": (8, 8)}


# =====================================================================================================
# Outils de dessin (coordonnées continues : le centre de l'écran est (7.5, 7.5))
# =====================================================================================================
YY, XX = np.mgrid[0:N, 0:N].astype(float)
CX = CY = (N - 1) / 2


def vide() -> Image:
    return np.zeros((N, N), bool)


def plein() -> Image:
    return np.ones((N, N), bool)


def depuis_texte(lignes: Iterable[str]) -> Image:
    return np.array([[c == "#" for c in l] for l in lignes], bool)


def coller(fond: Image, motif: Image, x: int, y: int, mode: str = "ou") -> Image:
    """Colle un motif (petit tableau) avec son coin haut-gauche en (x, y). Découpe ce qui dépasse."""
    out = fond.copy()
    h, w = motif.shape
    for j in range(h):
        yy = y + j
        if not 0 <= yy < N:
            continue
        for i in range(w):
            xx = x + i
            if 0 <= xx < N and motif[j, i]:
                if mode == "ou":
                    out[yy, xx] = True
                elif mode == "xor":
                    out[yy, xx] = not out[yy, xx]
                elif mode == "efface":
                    out[yy, xx] = False
    return out


def decaler(img: Image, dx: int, dy: int) -> Image:
    out = vide()
    for y in range(N):
        for x in range(N):
            sx, sy = x - dx, y - dy
            if 0 <= sx < N and 0 <= sy < N:
                out[y, x] = img[sy, sx]
    return out


def croix(echelle: float = 1.0, angle: float = 0.0, bras: float = 6.0, demi_largeur: float = 2.0,
          cx: float = CX, cy: float = CY) -> Image:
    """Croix de pharmacie lissée (évaluée au centre de chaque LED), avec zoom et rotation continus."""
    if echelle <= 0.01:
        return vide()
    c, s = math.cos(angle), math.sin(angle)
    u = ((XX - cx) * c + (YY - cy) * s) / echelle
    v = (-(XX - cx) * s + (YY - cy) * c) / echelle
    return ((abs(u) <= demi_largeur) & (abs(v) <= bras)) | ((abs(v) <= demi_largeur) & (abs(u) <= bras))


def contour(img: Image) -> Image:
    p = np.pad(img, 1)
    interieur = p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return img & ~interieur


def anneau(rayon: float, epaisseur: float = 1.0, cx: float = CX, cy: float = CY) -> Image:
    d = np.hypot(XX - cx, YY - cy)
    return abs(d - rayon) <= epaisseur / 2 + 0.15


def disque(rayon: float, cx: float = CX, cy: float = CY) -> Image:
    return np.hypot(XX - cx, YY - cy) <= rayon


def bande_diagonale(position: float, largeur: float = 2.5) -> Image:
    """Bande en diagonale (reflet qui balaie l'écran). position de -16 à 32."""
    return abs((XX + YY) / 2 - position) <= largeur / 2


def dissolution(img: Image, progres: float, graine: int = 7) -> Image:
    """Fait disparaître les LED dans un ordre pseudo-aléatoire fixe (progres 0 -> 1)."""
    ordre = np.random.default_rng(graine).permutation(N * N).reshape(N, N) / (N * N)
    return img & (ordre >= progres)


def apparition(img: Image, progres: float, graine: int = 11) -> Image:
    ordre = np.random.default_rng(graine).permutation(N * N).reshape(N, N) / (N * N)
    return img & (ordre < progres)


# =====================================================================================================
# Courbes d'animation (easing) : rendent les mouvements naturels (rebond, élastique...)
# =====================================================================================================
def borne(t: float) -> float:
    return 0.0 if t < 0 else 1.0 if t > 1 else t


def lineaire(t): return borne(t)
def entree_quad(t): t = borne(t); return t * t
def sortie_quad(t): t = borne(t); return 1 - (1 - t) ** 2
def entree_sortie(t): t = borne(t); return 3 * t * t - 2 * t * t * t


def sortie_rebond(t: float) -> float:
    t = borne(t)
    n, d = 7.5625, 2.75
    if t < 1 / d:
        return n * t * t
    if t < 2 / d:
        t -= 1.5 / d; return n * t * t + 0.75
    if t < 2.5 / d:
        t -= 2.25 / d; return n * t * t + 0.9375
    t -= 2.625 / d
    return n * t * t + 0.984375


def sortie_elastique(t: float) -> float:
    t = borne(t)
    if t in (0, 1):
        return t
    return 2 ** (-10 * t) * math.sin((t * 10 - 0.75) * (2 * math.pi / 3)) + 1


def sortie_depassement(t: float, s: float = 1.9) -> float:
    t = borne(t) - 1
    return t * t * ((s + 1) * t + s) + 1


def phase(t: float, debut: float, fin: float) -> float:
    """Avancement 0 -> 1 de t dans l'intervalle [debut, fin]."""
    return borne((t - debut) / (fin - debut))


# =====================================================================================================
# Police 5 x 7
# =====================================================================================================
_POLICE = """
A .###. #...# #...# ##### #...# #...# #...#
B ####. #...# #...# ####. #...# #...# ####.
C .###. #...# #.... #.... #.... #...# .###.
D ####. #...# #...# #...# #...# #...# ####.
E ##### #.... #.... ####. #.... #.... #####
F ##### #.... #.... ####. #.... #.... #....
G .###. #...# #.... #.### #...# #...# .###.
H #...# #...# #...# ##### #...# #...# #...#
I .###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.
J ..### ...#. ...#. ...#. ...#. #..#. .##..
K #...# #..#. #.#.. ##... #.#.. #..#. #...#
L #.... #.... #.... #.... #.... #.... #####
M #...# ##.## #.#.# #.#.# #...# #...# #...#
N #...# #...# ##..# #.#.# #..## #...# #...#
O .###. #...# #...# #...# #...# #...# .###.
P ####. #...# #...# ####. #.... #.... #....
Q .###. #...# #...# #...# #.#.# #..#. .##.#
R ####. #...# #...# ####. #.#.. #..#. #...#
S .#### #.... #.... .###. ....# ....# ####.
T ##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..
U #...# #...# #...# #...# #...# #...# .###.
V #...# #...# #...# #...# #...# .#.#. ..#..
W #...# #...# #...# #.#.# #.#.# #.#.# .#.#.
X #...# #...# .#.#. ..#.. .#.#. #...# #...#
Y #...# #...# .#.#. ..#.. ..#.. ..#.. ..#..
Z ##### ....# ...#. ..#.. .#... #.... #####
0 .###. #...# #..## #.#.# ##..# #...# .###.
1 ..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.
2 .###. #...# ....# ...#. ..#.. .#... #####
3 ##### ...#. ..#.. ...#. ....# #...# .###.
4 ...#. ..##. .#.#. #..#. ##### ...#. ...#.
5 ##### #.... ####. ....# ....# #...# .###.
6 ..##. .#... #.... ####. #...# #...# .###.
7 ##### ....# ...#. ..#.. .#... .#... .#...
8 .###. #...# #...# .###. #...# #...# .###.
9 .###. #...# #...# .#### ....# ...#. .##..
! ..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..
- ..... ..... ..... ##### ..... ..... .....
: ..... ..#.. ..#.. ..... ..#.. ..#.. .....
. ..... ..... ..... ..... ..... ..... ..#..
+ ..... ..#.. ..#.. ##### ..#.. ..#.. .....
' ..#.. ..#.. ..... ..... ..... ..... .....
"""
POLICE: dict[str, Image] = {}
for _l in _POLICE.strip().splitlines():
    _c, *_rangs = _l.split()
    POLICE[_c] = depuis_texte(_rangs)
POLICE[" "] = np.zeros((7, 3), bool)
POLICE["/"] = depuis_texte([".....", "....#", "...#.", "..#..", ".#...", "#....", "....."])
for _a, _b in {"É": "E", "È": "E", "À": "A", "Ç": "C"}.items():
    POLICE[_a] = POLICE[_b]

# Police étroite 4 x 7 : permet 3 lettres par ligne sur 16 LED (ex. « ANG » / « ELA » sur deux lignes)
_ETROITE = """
A .##. #..# #..# #### #..# #..# #..#
N #..# ##.# ##.# #.## #.## #..# #..#
G .### #... #... #.## #..# #..# .###
E #### #... #... ###. #... #... ####
L #... #... #... #... #... #... ####
"""
POLICE_ETROITE = {l.split()[0]: depuis_texte(l.split()[1:]) for l in _ETROITE.strip().splitlines()}


def grand_glyphe(c: str) -> Image:
    """Lettre 10 x 14 (police 5x7 doublée) : traits de 2 LED, lisible de loin sur l'écran 16 x 16."""
    return np.kron(glyphe(c), np.ones((2, 2), bool))


def glyphe(c: str) -> Image:
    return POLICE.get(c.upper(), POLICE[" "])


def bande_texte(texte: str, espace: int = 1) -> Image:
    """Le texte entier rendu sur une bande de 7 LED de haut (pour les défilements)."""
    morceaux = []
    for c in texte:
        morceaux += [glyphe(c), np.zeros((7, espace), bool)]
    return np.hstack(morceaux) if morceaux else np.zeros((7, 1), bool)


def grande_bande(texte: str, espace: int = 3) -> Image:
    morceaux = []
    for c in texte:
        morceaux += [grand_glyphe(c), np.zeros((14, espace), bool)]
    return np.hstack(morceaux)


def texte_vague(texte: str, decalage: float, t: float, amplitude: float = 3.5, longueur: float = 14.0,
                vitesse: float = 6.0) -> Image:
    """Texte 5x7 défilant dont chaque colonne ondule verticalement (drapeau)."""
    bande = bande_texte(texte)
    out = vide()
    x0 = N - int(round(decalage))
    for i in range(bande.shape[1]):
        x = x0 + i
        if not 0 <= x < N:
            continue
        dy = int(round(amplitude * math.sin(2 * math.pi * x / longueur - vitesse * t)))
        for j in range(7):
            y = 4 + j + dy
            if bande[j, i] and 0 <= y < N:
                out[y, x] = True
    return out


def points(liste, img: Image | None = None) -> Image:
    """Allume les LED aux positions (x, y) flottantes données (arrondies, hors écran ignorées)."""
    out = vide() if img is None else img.copy()
    for x, y in liste:
        xi, yi = int(round(x)), int(round(y))
        if 0 <= xi < N and 0 <= yi < N:
            out[yi, xi] = True
    return out


def coeur(echelle: float = 1.0, cx: float = CX, cy: float = 8.0) -> Image:
    """Cœur plein (courbe implicite (x²+y²-1)³ - x²y³ <= 0)."""
    x = (XX - cx) / (6.4 * echelle)
    y = -(YY - cy) / (6.4 * echelle) + 0.1
    return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0


def texte_defilant(texte: str, decalage: float, y: int = 4) -> Image:
    """Le texte glisse de droite à gauche ; decalage = nombre de colonnes déjà passées."""
    bande = bande_texte(texte)
    return coller(vide(), bande, N - int(round(decalage)), y)


# =====================================================================================================
# Échantillonnage, encodage EPROM, aperçus
# =====================================================================================================
@dataclass
class Animation:
    nom: str
    duree: float                                  # secondes
    image: Callable[[float], Image]               # t (s) -> image 16x16
    description: str = ""


def enchainer(nom: str, morceaux: list[Animation], description: str = "") -> Animation:
    """Joue plusieurs animations à la suite."""
    debuts, t0 = [], 0.0
    for a in morceaux:
        debuts.append(t0)
        t0 += a.duree

    def image(t: float) -> Image:
        for a, d in zip(reversed(morceaux), reversed(debuts)):
            if t >= d:
                return a.image(min(t - d, a.duree - 1e-9))
        return vide()
    return Animation(nom, t0, image, description)


# Niveaux de gris par modulation de largeur d'impulsion (PWM), sans toucher au circuit.
# Une image dure au moins 4 balayages : une LED de niveau k (0..4) est allumée pendant k balayages sur 4,
# répartis le plus régulièrement possible. L'œil voit une luminosité de k/4.
NIVEAUX = 4
ORDRE_PWM = {0: (), 1: (0,), 2: (0, 2), 3: (0, 1, 2), 4: (0, 1, 2, 3)}


def niveaux(img) -> np.ndarray:
    """Image -> niveaux entiers 0..4. Booléens : 0 ou 4. Réels : luminosité 0..1 arrondie au quart."""
    a = np.asarray(img)
    if a.dtype == bool:
        return a.astype(np.int8) * NIVEAUX
    return np.clip(np.rint(a.astype(float) * NIVEAUX), 0, NIVEAUX).astype(np.int8)


def balayage_pwm(lvl: np.ndarray, rang: int) -> Image:
    """LED allumées pendant le balayage n° rang (0, 1, 2, 3, 4…) d'une image en niveaux."""
    p = rang % 4
    return np.isin(lvl, [k for k, rangs in ORDRE_PWM.items() if p in rangs])


def echantillonner(anim: Animation, materiel: Materiel, balayages_par_image: int = 4) -> list[Image]:
    """Une image par balayage (8 coups d'horloge), sur toute la mémoire adressée.
    L'animation est jouée une fois puis répétée si elle est plus courte que la mémoire.
    Une image en niveaux de gris (tableau de réels 0..1) est répartie sur ses balayages (PWM) ;
    une image en booléens donne exactement les mêmes octets qu'avant."""
    total = materiel.balayages
    dt = materiel.duree_balayage
    cache: dict[int, np.ndarray] = {}
    out = []
    for b in range(total):
        k = b // balayages_par_image                      # numéro d'image
        t = (k * balayages_par_image * dt) % anim.duree
        cle = int(round(t * 1e6))
        if cle not in cache:
            cache[cle] = niveaux(anim.image(t))
        lvl = cache[cle]
        if np.all((lvl == 0) | (lvl == NIVEAUX)):
            out.append(lvl == NIVEAUX)                     # image en noir et blanc : inchangé
        else:
            out.append(balayage_pwm(lvl, b % balayages_par_image))
    return out


def images_niveaux(anim: Animation, duree_image: float = 0.032) -> list[np.ndarray]:
    """Les images d'une animation en niveaux 0..4 (pour les aperçus et le catalogue de l'application)."""
    n = max(1, int(round(anim.duree / duree_image)))
    return [niveaux(anim.image(k * duree_image)) for k in range(n)]


def _octet(img: Image, ligne: int, col0: int, inverse: bool) -> int:
    v = 0
    for bit in range(8):
        x = col0 + (7 - bit if inverse else bit)
        if img[ligne, x]:
            v |= 1 << bit
    return v


def encoder(balayages: list[Image], materiel: Materiel) -> dict[str, bytes]:
    """Adresse = 8 x balayage + ligne. Les adresses au-delà de ce que pilotent les compteurs sont
    remplies en boucle (inoffensif, et utile si on câble un bit d'adresse de plus)."""
    n = len(balayages)
    out = {}
    for nom, (l0, c0) in QUADRANTS.items():
        data = bytearray(materiel.taille_eprom)
        inverse = nom in COLONNES_INVERSEES
        for adr in range(materiel.taille_eprom):
            ligne = adr & 7
            img = balayages[(adr >> 3) % n]
            if RETOURNER_HAUT and l0 == 0:
                ligne = 7 - ligne
            data[adr] = _octet(img, l0 + ligne, c0, inverse)
        out[nom] = bytes(data)
    return out


def ecrire_bins(bins: dict[str, bytes], dossier: str) -> None:
    os.makedirs(dossier, exist_ok=True)
    for nom, data in bins.items():
        with open(os.path.join(dossier, nom), "wb") as f:
            f.write(data)


def apercu_gif(images: list[Image], chemin: str, fps: float, taille_led: int = 14) -> None:
    """GIF animé façon écran LED (pour vérifier sans Proteus)."""
    from PIL import Image as PImage, ImageDraw
    cadres = []
    for img in images:
        im = PImage.new("RGB", (N * taille_led, N * taille_led), (8, 14, 8))
        d = ImageDraw.Draw(im)
        for y in range(N):
            for x in range(N):
                v = img[y, x] / NIVEAUX if img.dtype != bool else float(img[y, x])
                c = (int(20 + 40 * v), int(45 + 210 * v), int(20 + 40 * v)) if v > 0 else (20, 45, 20)
                m = taille_led // 6
                d.ellipse([x * taille_led + m, y * taille_led + m,
                           (x + 1) * taille_led - m, (y + 1) * taille_led - m], fill=c)
        cadres.append(im)
    cadres[0].save(chemin, save_all=True, append_images=cadres[1:], duration=int(1000 / fps), loop=0)


def planche(images: list[Image], chemin: str, colonnes: int = 16, taille_led: int = 6, pas: int = 1) -> None:
    """Planche contact (une vignette par image) pour relire une animation d'un coup d'œil."""
    from PIL import Image as PImage, ImageDraw
    images = images[::pas]
    lignes = math.ceil(len(images) / colonnes)
    w = N * taille_led + 4
    im = PImage.new("RGB", (colonnes * w, lignes * w), (40, 40, 40))
    d = ImageDraw.Draw(im)
    for k, img in enumerate(images):
        ox, oy = (k % colonnes) * w + 2, (k // colonnes) * w + 2
        d.rectangle([ox, oy, ox + N * taille_led - 1, oy + N * taille_led - 1], fill=(5, 10, 5))
        for y in range(N):
            for x in range(N):
                v = img[y, x] / NIVEAUX if img.dtype != bool else float(img[y, x])
                if v > 0:
                    d.rectangle([ox + x * taille_led + 1, oy + y * taille_led + 1,
                                 ox + (x + 1) * taille_led - 1, oy + (y + 1) * taille_led - 1],
                                fill=(int(5 + 65 * v), int(10 + 245 * v), int(5 + 65 * v)))
    im.save(chemin)
