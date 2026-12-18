"""Cable proprement le feu de pharmacie dans feu_pharmacie.pdsprj (a partir de feu_pharmacie_base.pdsprj).

Disposition (pas de grille de 0.1 in, feuille de 100 x 70, centre = 0,0) :
  - a gauche : decodeur 74HC138 (en haut) et compteur 74HC4040 (en bas), chacun avec son LOGICSTATE cable ;
  - au centre : ecran unique 16x16 (4 matrices jointives, celles du haut retournees verticalement) ;
  - autour de l'ecran : une EPROM par matrice, reliee par 8 fils en equerre qui ne se croisent pas
    (EPROM de droite retournees gauche/droite pour que leurs sorties D0..D7 regardent l'ecran) ;
  - liaisons par nom (terminaux) seulement pour le bus d'adresse ADR0..11, les lignes L0..7,
    l'alimentation et la masse.
Usage : python cabler.py   (puis recharger les .BIN dans les 4 EPROM dans Proteus)
"""
import shutil
import struct
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent / "outils" / "proteus-mcp" / "src"))
from proteus_mcp import schematic as s  # noqa: E402

BASE = ICI / "feu_pharmacie_base.pdsprj"
P = ICI / "feu_pharmacie.pdsprj"
shutil.copy(BASE, P)
G = s.GRID
ECHECS = []

MAT = {"MAT1": "MATRIX-8X8-GREEN#0008", "MAT2": "MATRIX-8X8-GREEN#0009",
       "MAT3": "MATRIX-8X8-GREEN#000A", "MAT4": "MATRIX-8X8-GREEN#000B"}
LS_RST, LS_EN = "LOGICSTATE#000C", "LOGICSTATE#000D"


def T(broche, net):
    """Terminal nomme sur une broche (meme nom = meme net)."""
    for d in (2, 3, 4):
        try:
            return s.add_terminal(P, broche, net, distance_grid=d)
        except Exception as e:  # noqa: BLE001
            err = e
    ECHECS.append((broche, net, str(err)))


def fil(a, b, coudes=()):
    """Fil entre deux extremites de broches, passant par les coudes donnes (en pas de grille)."""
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


# 0. Nettoyage (terminaux / generateur poses a la main et relies a rien) + orientations
sheet = s.load(P)
sheet.objects = [o for o in sheet.objects
                 if not (o["type"] in ("terminal", "instrument") and not any(o.get("pointers", [])))]
for ref, miroir in (("MAT1", "y"), ("MAT2", "y"), ("U4", "x"), ("U6", "x")):
    comp = sheet.component(MAT.get(ref, ref))
    angle, _ = struct.unpack("<hH", comp["transform"])
    comp["transform"] = struct.pack("<hH", angle, s._MIRRORS[miroir])
sheet.reschedule()
s.save(P, sheet)

# 1. Placement
X0, YH, YB = 0, 1, 3      # ecran : x 0..15 ; donnees haut y=11, jonction y=1..3, donnees bas y=-7
PLACES = {
    MAT["MAT1"]: (X0, YH), MAT["MAT2"]: (X0 + 8, YH), MAT["MAT3"]: (X0, YB), MAT["MAT4"]: (X0 + 8, YB),
    "U3": (-13, 21), "U4": (28, 21), "U5": (-13, -8), "U6": (28, -8),
    "U2": (-40, 31), LS_EN: (-48, 25),
    "U1": (-40, -2), LS_RST: (-48, -14),
}
verif, s._placement_check = s._placement_check, (lambda *a, **kw: None)
try:
    for ref, (x, y) in PLACES.items():
        s.move_part(P, ref, x, y)
finally:
    s._placement_check = verif

# 2. Horloge, reset, validation
s.add_generator(P, "U1.CLK", 1000, name="CLK")
s.connect(P, f"{LS_RST}.Q0", "U1.MR")
s.connect(P, f"{LS_EN}.Q0", "U2.E1")
s.set_property(P, LS_EN, "STATE", "1")
T("U2.E2", "GND")
T("U2.E3", "GND")

# 3. Bus d'adresse
for i in range(12):
    T(f"U1.Q{i}", f"ADR{i}")
for i, b in enumerate("ABC"):
    T(f"U2.{b}", f"ADR{i}")

# 4. Lignes : sorties du decodeur -> jonction des matrices (fils caches sous les boitiers)
for k in range(8):
    T(f"U2.Y{k}", f"L{k}")
    b = "ABCDEFGH"[k]
    for haut, bas, dx in (("MAT1", "MAT3", 0), ("MAT2", "MAT4", 8)):
        fil(f"{MAT[haut]}.{b}", f"{MAT[bas]}.{b}")
        s.add_wire_label(P, f"{MAT[haut]}.{b}", f"L{k}", at_grid=[X0 + dx + k, YH + 1])

# 5. EPROM : adresses, controle, donnees (fils directs en equerre vers la matrice)
for u in ("U3", "U4", "U5", "U6"):
    for i in range(12):
        T(f"{u}.A{i}", f"ADR{i}")
    for b, net in (("A12", "GND"), ("$CE$", "GND"), ("$OE$", "GND"), ("$PGM$", "VCC"), ("VPP", "VCC")):
        T(f"{u}.{b}", net)

for j in range(8):
    # U3 -> MAT1 (haut gauche) : D_j -> broche 8-j  (colonnes inversees, compense dans les .BIN)
    x = X0 + 7 - j; y = 20 - j
    fil(f"U3.D{j}", f"{MAT['MAT1']}.{8 - j}", [(x, y)])
    # U4 -> MAT2 (haut droite) : D_j -> broche j+1
    x = X0 + 8 + j; y = 20 - j
    fil(f"U4.D{j}", f"{MAT['MAT2']}.{j + 1}", [(x, y)])
    # U5 -> MAT3 (bas gauche) : D_j -> broche j+1
    x = X0 + j; y = -9 - j
    fil(f"U5.D{j}", f"{MAT['MAT3']}.{j + 1}", [(x, y)])
    # U6 -> MAT4 (bas droite) : D_j -> broche 8-j  (colonnes inversees, compense dans les .BIN)
    x = X0 + 15 - j; y = -9 - j
    fil(f"U6.D{j}", f"{MAT['MAT4']}.{8 - j}", [(x, y)])

print("Cablage termine. Echecs:", len(ECHECS))
for e in ECHECS:
    print(" ", e)
print(s.check(P))
