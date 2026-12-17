"""
Passage du feu de pharmacie à 4 EPROM 27C512 + un second compteur 74HC4040 (U7).

Avant : U1 (12 bits) -> A0..A11 des 27C64, A12 à la masse  -> 4 096 adresses = 4,1 s d'animation.
Après : U1 Q0..Q11 -> A0..A11 (inchangé)
        U7 (horloge = Q11 de U1, c.-à-d. le net ADR11) Q0..Q3 -> A12..A15 (nets ADR12..ADR15)
        -> 65 536 adresses = 8 192 balayages de 8 ms = 65,5 s d'animation à 1 kHz.

U7 avance quand Q11 de U1 retombe, c'est-à-dire exactement quand U1 repasse de 4095 à 0 : l'adresse
complète U7:U1 est donc un compteur 16 bits continu. Remise à zéro commune (net RST).

Usage :  python passer_27c512.py <projet.pdsprj>     (modifie le fichier sur place)
"""
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
OUTIL = os.path.join(ICI, "..", "outils", "pm_zagorneanuadrian")
os.environ.setdefault("PROTEUS_HOME", os.path.join(ICI, "..", "Labcenter Electronics", "Proteus 8 Professional"))
sys.path.insert(0, OUTIL)
import builder  # noqa: E402
from proteus_lib import schematic as s  # noqa: E402

P = sys.argv[1]
G = s.GRID
MAT = {"MAT1": "MATRIX-8X8-GREEN#0008", "MAT2": "MATRIX-8X8-GREEN#0009",
       "MAT3": "MATRIX-8X8-GREEN#000A", "MAT4": "MATRIX-8X8-GREEN#000B"}
EPROM = {  # ref: (x, y, miroir, fichier)
    "U3": (-13, 21, "none", "U3_HG.BIN"), "U4": (28, 21, "x", "U4_HD.BIN"),
    "U5": (-13, -8, "none", "U5_BG.BIN"), "U6": (28, -8, "x", "U6_BD.BIN"),
}
ECHECS = []


def T(broche, net):
    """Terminal nommé sur une broche (même nom = même net)."""
    err = None
    for d in (2, 3, 4):
        try:
            return s.add_terminal(P, broche, net, distance_grid=d)
        except Exception as e:  # noqa: BLE001
            err = e
    ECHECS.append((broche, net, str(err)))


def fil(a, b, coudes=()):
    """Fil entre deux broches passant par les coudes donnés (pas de grille) — repris de cabler.py."""
    sheet = s.load(P)
    ca, pa = s.find_pin(sheet, *a.split(".", 1))
    cb, pb = s.find_pin(sheet, *b.split(".", 1))
    points = [list(pa["xy"])] + [[round(x * G), round(y * G)] for x, y in coudes] + [list(pb["xy"])]
    order = {id(o): i for i, o in enumerate(sheet.objects)}
    if (order[id(ca)], pa["slot"]) > (order[id(cb)], pb["slot"]):
        points = points[::-1]
    key = sheet.new_key()
    sheet.objects.append({"type": "wire", "start": key, "flags": 0, "style": s._wire_style(sheet, 0),
                          "labels": [], "points": points})
    ca["pointers"][pa["slot"]] = key
    cb["pointers"][pb["slot"]] = key
    sheet.reschedule()
    s.save(P, sheet)


# 1. Les 4 EPROM : 27C64 -> 27C512, à la même place et avec la même orientation
for ref, (x, y, miroir, fichier) in EPROM.items():
    s.delete_part(P, ref)            # enlève aussi ses fils et les terminaux qui ne servaient qu'à elle
    r = builder.place_component(P, "27C512", x, y, ref=ref, mirror=miroir, properties={"FILE": fichier},
                                check_collision=False)
    for i in range(16):
        T(f"{ref}.A{i}", f"ADR{i}")
    T(f"{ref}.$CE$", "GND")
    T(f"{ref}.$OE$/VPP", "GND")

# 2. Données : fils directs en équerre vers les matrices (même tracé que le câblage d'origine)
X0 = 0
for j in range(8):
    fil(f"U3.D{j}", f"{MAT['MAT1']}.{8 - j}", [(X0 + 7 - j, 20 - j)])
    fil(f"U4.D{j}", f"{MAT['MAT2']}.{j + 1}", [(X0 + 8 + j, 20 - j)])
    fil(f"U5.D{j}", f"{MAT['MAT3']}.{j + 1}", [(X0 + j, -9 - j)])
    fil(f"U6.D{j}", f"{MAT['MAT4']}.{8 - j}", [(X0 + 15 - j, -9 - j)])

# 3. Second compteur U7 (copie de U1), sous U1
s.add_part(P, like="U1", x_grid=-40, y_grid=-20, ref="U7")
T("U7.CLK", "ADR11")                       # horloge = Q11 de U1
for i in range(4):
    T(f"U7.Q{i}", f"ADR{12 + i}")
s.add_wire_label(P, "U1.MR", "RST")        # remise à zéro commune
T("U7.MR", "RST")

print("Échecs :", len(ECHECS))
for e in ECHECS:
    print("  ", e)
print(s.check(P))
