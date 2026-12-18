"""
Génère les 4 .BIN d'une animation dans le dossier du projet Proteus, plus un aperçu.

    python generer.py eveil-de-la-croix
    python generer.py flammes-croix --cablage direct      # montage du tutoriel (D0 -> broche 1 partout)
    python generer.py adn-3d --dossier D:\\essai           # écrire ailleurs que dans ../proteus
    python generer.py --liste                             # toutes les animations disponibles

Câblage :
  - « equerre » (par défaut) : le projet proteus/feu_pharmacie.pdsprj, où U3 et U6 sont câblées en équerre ;
  - « direct » : un montage refait avec le tutoriel, où D0 va à la broche 1 des 4 matrices.
Avec le mauvais câblage, les quarts haut-gauche et bas-droite s'affichent en miroir.

Ensuite, dans Proteus : Stop puis Play (les EPROM relisent leurs fichiers au lancement).
"""
import argparse
import os

import moteur as m
from scenes import CATALOGUE as _A
from spectacle_garde import CATALOGUE as _B
from scenes_3d import CATALOGUE as _C
from motifs_fluides import CATALOGUE as _M
from scenes_nouvelles import CATALOGUE as _N
from scenes_folles import CATALOGUE as _F

CATALOGUE = {**_M, **_A, **_B, **_C, **_N, **_F}   # en cas de nom commun, la scène du spectacle l'emporte

ICI = os.path.dirname(os.path.abspath(__file__))
PROTEUS = os.path.join(ICI, "..", "proteus")
APERCUS = os.path.join(ICI, "apercus")
BALAYAGES_PAR_IMAGE = 4   # 4 x 8 ms = 32 ms par image -> 31 images/s à 1 kHz
CABLAGES = {"equerre": {"U3_HG.BIN", "U6_BD.BIN"}, "direct": set()}


def main(nom: str, materiel: m.Materiel = m.MONTAGE_27C512, cablage: str = "equerre",
         dossier: str = PROTEUS, apercu: bool = True) -> None:
    anim = CATALOGUE[nom]
    m.COLONNES_INVERSEES = CABLAGES[cablage]
    bal = m.echantillonner(anim, materiel, BALAYAGES_PAR_IMAGE)
    m.ecrire_bins(m.encoder(bal, materiel), dossier)
    duree_image = BALAYAGES_PAR_IMAGE * materiel.duree_balayage
    fps = 1 / duree_image
    if apercu:
        os.makedirs(APERCUS, exist_ok=True)
        images = m.images_niveaux(anim, duree_image)
        m.apercu_gif(images, os.path.join(APERCUS, f"{nom}.gif"), fps)
        m.planche(images, os.path.join(APERCUS, f"{nom}.png"))
    n = int(anim.duree * fps + 0.5)
    print(f"{nom} : {n} images à {fps:.1f} images/s, boucle de {materiel.duree_totale:.2f} s, "
          f"câblage {cablage} -> .BIN écrits dans {os.path.normpath(dossier)}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Écrit les 4 .BIN d'une animation pour le montage 27C512.")
    ap.add_argument("nom", nargs="?", default="spectacle-pharmacie-angela")
    ap.add_argument("--cablage", choices=sorted(CABLAGES), default="equerre")
    ap.add_argument("--dossier", default=PROTEUS)
    ap.add_argument("--sans-apercu", action="store_true")
    ap.add_argument("--liste", action="store_true")
    a = ap.parse_args()
    if a.liste:
        for k in sorted(CATALOGUE):
            print(k)
    else:
        main(a.nom, cablage=a.cablage, dossier=a.dossier, apercu=not a.sans_apercu)
