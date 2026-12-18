"""
Écrit les .BIN de référence de chaque motif du catalogue (montage 27C512), calculés par ce moteur Python à partir
des images de seed/motifs.json (niveaux de gris compris). Le script de l'application scripts/verifier-catalogue.ts
les compare ensuite, octet par octet, aux fichiers que l'application fabrique à partir des mêmes images : on
vérifie ainsi que les deux encodeurs (balayages, niveaux de gris, corrections du câblage) sont identiques.

    python verifier_catalogue.py <dossier>
    cd ../PrarmacieAngela/application/o-pharm && npm run verifier:catalogue -- <dossier>
"""
import json
import os
import sys

import numpy as np

import moteur as m
from exporter_catalogue import CARACTERES, SEED


def balayages(motif: dict, materiel: m.Materiel) -> list:
    """Une image par balayage, comme l'application : chaque image dure duree_image_ms / 8 balayages."""
    par_image = motif["duree_image_ms"] // 8
    images = [np.array([[CARACTERES.index(c) for c in ligne] for ligne in t], np.int8) for t in motif["trames"]]
    liste = [m.balayage_pwm(lvl, rang) for lvl in images for rang in range(par_image)]
    total = min(len(liste), materiel.balayages)
    return [liste[b % total] for b in range(materiel.balayages)]


def main(dossier: str) -> None:
    with open(SEED, encoding="utf-8") as f:
        seed = json.load(f)
    for motif in seed:
        bins = m.encoder(balayages(motif, m.MONTAGE_27C512), m.MONTAGE_27C512)
        os.makedirs(os.path.join(dossier, motif["slug"]), exist_ok=True)
        m.ecrire_bins(bins, os.path.join(dossier, motif["slug"]))
    print(f"références écrites dans {dossier}")


if __name__ == "__main__":
    main(sys.argv[1])
