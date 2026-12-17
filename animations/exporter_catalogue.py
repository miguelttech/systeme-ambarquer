"""
Exporte les animations Python vers le catalogue de l'application web (PrarmacieAngela/application/seed/motifs.json).

Chaque animation est échantillonnée à 31,25 images/s (une image toutes les 32 ms = 4 balayages à 1 kHz),
exactement comme dans les .BIN validés dans Proteus. Les anciennes entrées « angela-* » sont remplacées,
les motifs d'origine (256 ms par image) sont conservés.

    python exporter_catalogue.py
Puis relancer l'application : les nouveaux motifs sont ajoutés automatiquement à la base au démarrage.
"""
import json
import os

import scenes
import spectacle_garde

TOUTES = {**scenes.CATALOGUE, **spectacle_garde.CATALOGUE}

ICI = os.path.dirname(os.path.abspath(__file__))
SEED = os.path.join(ICI, "..", "PrarmacieAngela", "application", "seed", "motifs.json")
DUREE_IMAGE_MS = 32

# slug (sans préfixe) : (titre, catégorie, formule, prix en FCFA)
FICHES = {
    "spectacle-pharmacie-angela": ("Spectacle Pharmacie Angela (65 s)", "spectacles", "premium", 15000),
    "eveil-de-la-croix": ("Éveil de la croix", "croix", "gratuite", 0),
    "pharmacie-grandes-lettres": ("PHARMACIE en grandes lettres", "texte", "gratuite", 0),
    "angela-lettres-qui-tombent": ("ANGELA : les lettres tombent", "texte", "essentiel", 2500),
    "coupe-hygie-serpent": ("Coupe d'Hygie et serpent", "symboles", "premium", 5000),
    "croix-3d-et-vagues": ("Croix 3D et vagues de lumière", "croix", "essentiel", 2500),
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
    "tunnel-hyperespace": ("Tunnel hyper-espace", "effets", "essentiel", 3000),
    "cube-3d": ("Cube 3D", "effets", "gratuite", 0),
    "jeu-de-la-vie": ("Jeu de la vie", "effets", "gratuite", 0),
    "ciel-de-nuit": ("Ciel de nuit et étoile filante", "garde", "gratuite", 0),
    "horloge-24h": ("Horloge 24H, 7/7", "garde", "essentiel", 2500),
}


def trames(anim) -> list[list[str]]:
    n = round(anim.duree * 1000 / DUREE_IMAGE_MS)
    out = []
    for k in range(n):
        img = anim.image(k * DUREE_IMAGE_MS / 1000)
        out.append(["".join("#" if v else "." for v in ligne) for ligne in img])
    return out


def main() -> None:
    with open(SEED, encoding="utf-8") as f:
        seed = [m for m in json.load(f) if not m["slug"].startswith("angela-")]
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
