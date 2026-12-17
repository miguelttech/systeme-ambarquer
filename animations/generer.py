"""
Génère les 4 .BIN d'une animation dans le dossier du projet Proteus, plus un aperçu.

    python generer.py eveil-de-la-croix

Ensuite, dans Proteus : Stop puis Play (les EPROM relisent leurs fichiers au lancement).
"""
import os
import sys

import moteur as m
from scenes import CATALOGUE as _A
from spectacle_garde import CATALOGUE as _B
from scenes_3d import CATALOGUE as _C
from motifs_fluides import CATALOGUE as _M

CATALOGUE = {**_M, **_A, **_B, **_C}   # en cas de nom commun, la scène du spectacle l'emporte

ICI = os.path.dirname(os.path.abspath(__file__))
PROTEUS = os.path.join(ICI, "..", "proteus")
APERCUS = os.path.join(ICI, "apercus")
BALAYAGES_PAR_IMAGE = 4   # 4 x 8 ms = 32 ms par image -> 31 images/s à 1 kHz


def main(nom: str, materiel: m.Materiel = m.MONTAGE_27C512) -> None:
    anim = CATALOGUE[nom]
    bal = m.echantillonner(anim, materiel, BALAYAGES_PAR_IMAGE)
    m.ecrire_bins(m.encoder(bal, materiel), PROTEUS)
    os.makedirs(APERCUS, exist_ok=True)
    images = bal[::BALAYAGES_PAR_IMAGE]
    fps = 1 / (BALAYAGES_PAR_IMAGE * materiel.duree_balayage)
    n = min(len(images), int(anim.duree * fps + 0.5))
    m.apercu_gif(images[:n], os.path.join(APERCUS, f"{nom}.gif"), fps)
    m.planche(images[:n], os.path.join(APERCUS, f"{nom}.png"))
    print(f"{nom} : {n} images à {fps:.1f} images/s, boucle de {materiel.duree_totale:.2f} s -> .BIN écrits")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "demo-27c512")
