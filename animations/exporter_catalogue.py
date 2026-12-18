"""
Exporte les animations Python vers le catalogue de l'application web (PrarmacieAngela/application/seed/motifs.json).

Chaque animation est échantillonnée à 31,25 images/s (une image toutes les 32 ms = 4 balayages à 1 kHz),
exactement comme dans les .BIN validés dans Proteus. Les anciennes entrées « angela-* » sont remplacées ;
les 26 motifs d'origine gardent leur nom et leur prix mais prennent leur version fluide (motifs_fluides.py).
Leur version d'origine (16 images de 256 ms) est conservée dans motifs_origine_16images.json.

    python exporter_catalogue.py
Puis relancer l'application : les nouveaux motifs sont ajoutés automatiquement à la base au démarrage.
"""
import json
import os

from moteur import niveaux

import motifs_fluides
import scenes
import scenes_3d
import scenes_nouvelles
import scenes_folles
import spectacle_garde

TOUTES = {**scenes.CATALOGUE, **spectacle_garde.CATALOGUE, **scenes_3d.CATALOGUE, **scenes_nouvelles.CATALOGUE,
          **scenes_folles.CATALOGUE}

ICI = os.path.dirname(os.path.abspath(__file__))
SEED = os.path.join(ICI, "..", "PrarmacieAngela", "application", "o-pharm", "seed", "motifs.json")
DUREE_IMAGE_MS = 32

# slug (sans préfixe) : (titre, catégorie, formule, prix en FCFA)
FICHES = {
    "spectacle-pharmacie-angela": ("Spectacle Pharmacie Angela (65 s)", "spectacles", "premium", 15000),
    "eveil-de-la-croix": ("Éveil de la croix", "croix", "gratuite", 0),
    "pharmacie-grandes-lettres": ("PHARMACIE en grandes lettres", "texte", "gratuite", 0),
    "angela-lettres-qui-tombent": ("ANGELA : les lettres tombent", "texte", "essentiel", 2500),
    "coupe-hygie-serpent": ("Coupe d'Hygie et serpent", "symboles", "premium", 5000),
    "croix-3d-et-vagues": ("Croix 3D et vagues de lumière", "3d", "essentiel", 2500),
    "bienvenue-drapeau": ("BIENVENUE en drapeau", "texte", "gratuite", 0),
    "ecg-et-coeur": ("Moniteur ECG et cœur battant", "sante", "essentiel", 3500),
    "feu-artifice-croix": ("Feu d'artifice en croix", "fetes", "premium", 5000),
    "a-votre-service": ("À VOTRE SERVICE", "texte", "gratuite", 0),
    "logo-final": ("Croix et satellites", "croix", "essentiel", 2500),
    # deuxième animation longue et ses meilleures scènes
    "nuit-de-garde": ("Nuit de garde (65 s)", "spectacles", "premium", 15000),
    "pluie-qui-construit-la-croix": ("Pluie qui construit la croix", "croix", "essentiel", 3000),
    "croix-explosion-aimant": ("Explosion et aimant", "effets", "premium", 4000),
    "gelule-qui-s-ouvre": ("Gélule qui s'ouvre", "sante", "essentiel", 3000),
    "tunnel-hyperespace": ("Tunnel hyper-espace", "3d", "essentiel", 3000),
    "cube-3d": ("Cube 3D", "3d", "gratuite", 0),
    "jeu-de-la-vie": ("Jeu de la vie", "effets", "gratuite", 0),
    "ciel-de-nuit": ("Ciel de nuit et étoile filante", "garde", "gratuite", 0),
    "horloge-24h": ("Horloge 24H, 7/7", "garde", "essentiel", 2500),
    # animations 3D (scenes_3d.py)
    "croix-relief-3d": ("Croix en relief 3D", "3d", "essentiel", 3000),
    "pyramide-3d": ("Pyramide 3D qui rebondit", "3d", "gratuite", 0),
    "globe-3d": ("Globe 3D", "3d", "essentiel", 3000),
    "vague-3d": ("Vague de lumière en relief", "3d", "premium", 4000),
    "diamant-3d": ("Diamant 3D", "3d", "essentiel", 2500),
    # nouvelles animations (scenes_nouvelles.py), dont cinq en niveaux de gris
    "croix-respire-douceur": ("Croix qui respire en douceur", "croix", "gratuite", 0),
    "tetris-croix": ("Tetris construit la croix", "croix", "gratuite", 0),
    "sablier-croix": ("Sablier en croix", "croix", "essentiel", 2500),
    "snake-croix": ("Snake trace la croix", "croix", "essentiel", 2500),
    "adn-3d": ("Double hélice d'ADN 3D", "3d", "essentiel", 3000),
    "gelules-fusion": ("Gélules qui fusionnent", "sante", "essentiel", 3000),
    "flammes-croix": ("Croix devant les flammes", "effets", "premium", 4000),
    # lettres qui sautent, illustrations médicales et effets osés (scenes_folles.py)
    "lettres-folles-angela": ("ANGELA : les lettres sautent partout", "texte", "essentiel", 3000),
    "lettres-en-orbite": ("PHARMACIE en orbite 3D", "texte", "premium", 4000),
    "stethoscope": ("Stéthoscope qui écoute le cœur", "sante", "essentiel", 3000),
    "thermometre-fievre": ("Thermomètre et fièvre", "sante", "gratuite", 0),
    "perfusion-goutte": ("Perfusion goutte à goutte", "sante", "essentiel", 2500),
    "vaccin-contre-virus": ("Vaccin contre le virus", "sante", "premium", 4000),
    "trou-noir": ("La croix et le trou noir", "effets", "premium", 5000),
    "plasma-croix": ("Plasma et croix", "effets", "essentiel", 3000),
    "ronds-dans-l-eau": ("Ronds dans l'eau", "effets", "gratuite", 0),
    "glitch-croix": ("Croix piratée (glitch)", "effets", "essentiel", 3000),
    "pong-gelule": ("Pong à la gélule", "effets", "essentiel", 2500),
    "galaxie-spirale": ("Galaxie spirale", "3d", "essentiel", 3000),
}


CARACTERES = ".123#"   # niveau 0 (éteinte) à 4 (pleine) ; 1, 2, 3 = niveaux de gris (moteur.NIVEAUX)


def trames(anim) -> list[list[str]]:
    n = round(anim.duree * 1000 / DUREE_IMAGE_MS)
    out = []
    for k in range(n):
        img = niveaux(anim.image(k * DUREE_IMAGE_MS / 1000))
        out.append(["".join(CARACTERES[v] for v in ligne) for ligne in img])
    return out


def main() -> None:
    with open(SEED, encoding="utf-8") as f:
        seed = [m for m in json.load(f) if not m["slug"].startswith("angela-")]
    for m in seed:                          # les 26 motifs d'origine, refaits en version fluide (31 images/s)
        anim = motifs_fluides.CATALOGUE.get(m["slug"])
        if anim:
            m.update(description=anim.description, duree_image_ms=DUREE_IMAGE_MS, trames=trames(anim))
            print(f"{m['slug']:40s} {len(m['trames']):5d} images (fluide)")
    numero = max(m["numero"] for m in seed)
    for nom, (titre, categorie, formule, prix) in FICHES.items():
        anim = TOUTES[nom]
        numero += 1
        slug = nom if nom.startswith("angela-") else f"angela-{nom}"
        seed.append({"slug": slug, "numero": numero, "titre": titre, "description": anim.description,
                     "categorie": categorie, "formule": formule, "prix": prix,
                     "duree_image_ms": DUREE_IMAGE_MS, "trames": trames(anim)})
        print(f"{slug:40s} {len(seed[-1]['trames']):5d} images")
    with open(SEED, "w", encoding="utf-8") as f:
        json.dump(seed, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(seed)} motifs dans {os.path.normpath(SEED)}")


if __name__ == "__main__":
    main()
