"""
Generateur des fichiers binaires des 4 EPROM 27C64 du feu de pharmacie.

Cablage suppose (voir CABLAGE.md) :
  74HC4040 Q0..Q11  ->  A0..A11 des 4 EPROM (A12 a la masse)
  Q0,Q1,Q2          ->  A,B,C du 74HC138 (ligne active 0..7)
  Q8..Q11           ->  numero de trame (16 trames)

Donc pour une adresse 'addr' :  ligne = addr & 7 ; trame = (addr >> 8) & 15
Chaque trame est donc affichee pendant 256 coups d'horloge (32 balayages complets).

U3 = haut-gauche, U4 = haut-droite, U5 = bas-gauche, U6 = bas-droite.
Usage : python generer_bins.py   (ecrit U3_HG.BIN ... U6_BD.BIN a cote du script)
"""
import os

# --- Reglages si l'affichage est inverse dans Proteus -----------------------
INVERSER_DONNEES = False   # True si les LED allumees/eteintes sont inversees
MIROIR_COLONNES = False    # True si l'image est inversee gauche/droite (D0 <-> D7)
RETOURNER_HAUT = True      # matrices du haut retournees verticalement dans Proteus (ecran unique 16x16)
COLONNES_INVERSEES = {"U3_HG.BIN", "U6_BD.BIN"}   # cablage en equerre : D0 -> colonne 8 sur ces matrices
# ---------------------------------------------------------------------------

N = 16
TAILLE_EPROM = 8192  # 27C64 = 8 Ko


def vide():
    return [[0] * N for _ in range(N)]


def croix(epaisseur, longueur):
    """Croix de pharmacie centree. epaisseur/longueur en pixels (pairs)."""
    m = vide()
    c0, c1 = 8 - epaisseur // 2, 8 + epaisseur // 2
    l0, l1 = 8 - longueur // 2, 8 + longueur // 2
    for y in range(N):
        for x in range(N):
            if (c0 <= x < c1 and l0 <= y < l1) or (c0 <= y < c1 and l0 <= x < l1):
                m[y][x] = 1
    return m


def contour(m):
    """Garde seulement le bord de la forme."""
    r = vide()
    for y in range(N):
        for x in range(N):
            if m[y][x]:
                voisins = [m[y + dy][x + dx] if 0 <= y + dy < N and 0 <= x + dx < N else 0
                           for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))]
                if not all(voisins):
                    r[y][x] = 1
    return r


def cadre(k):
    """Carre de rayon k autour du centre."""
    m = vide()
    a, b = 8 - k, 8 + k - 1
    for i in range(a, b + 1):
        for j in (a, b):
            m[i][j] = m[j][i] = 1
    return m


def union(*ms):
    return [[max(m[y][x] for m in ms) for x in range(N)] for y in range(N)]


PLEINE = croix(6, 16)
TRAMES = [
    croix(2, 2), croix(2, 6), croix(4, 10), croix(6, 14),   # 0-3  la croix grandit
    PLEINE, vide(), PLEINE, vide(),                          # 4-7  clignotement
    contour(PLEINE), PLEINE, contour(PLEINE), PLEINE,        # 8-11 contour / plein
    union(croix(6, 12), cadre(8)), union(croix(4, 10), cadre(7)),  # 12-13 cadre
    union(croix(6, 12), cadre(8)), PLEINE,                   # 14-15
]
assert len(TRAMES) == 16


def octet(m, ligne, col0, inverse=False):
    v = 0
    for bit in range(8):
        x = col0 + (7 - bit if MIROIR_COLONNES != inverse else bit)
        if m[ligne][x]:
            v |= 1 << bit
    return v ^ 0xFF if INVERSER_DONNEES else v


def main():
    dossier = os.path.dirname(os.path.abspath(__file__))
    quadrants = {"U3_HG.BIN": (0, 0), "U4_HD.BIN": (0, 8),
                 "U5_BG.BIN": (8, 0), "U6_BD.BIN": (8, 8)}
    for nom, (l0, c0) in quadrants.items():
        data = bytearray(TAILLE_EPROM)
        for addr in range(TAILLE_EPROM):
            ligne = addr & 7
            trame = (addr >> 8) & 15
            if RETOURNER_HAUT and l0 == 0:
                ligne = 7 - ligne
            data[addr] = octet(TRAMES[trame], l0 + ligne, c0, nom in COLONNES_INVERSEES)
        with open(os.path.join(dossier, nom), "wb") as f:
            f.write(data)
        print("ecrit", nom)

    # Apercu texte des trames
    with open(os.path.join(dossier, "apercu_trames.txt"), "w", encoding="utf-8") as f:
        for i, m in enumerate(TRAMES):
            f.write(f"Trame {i}\n")
            for row in m:
                f.write("".join("#" if v else "." for v in row) + "\n")
            f.write("\n")
    print("ecrit apercu_trames.txt")


if __name__ == "__main__":
    main()
