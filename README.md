# Feu de pharmacie « Pharmacie Angela »

Projet de systèmes embarqués (ENSPY) : enseigne lumineuse de pharmacie en **logique câblée**, simulée sous
**Proteus 8**. Elle passe en boucle un spectacle de 65 s d'animations (croix qui s'éveille, lettres qui tombent,
serpent d'Hygie, croix 3D, feu d'artifice…). L'application web **O-Pharm** génère les fichiers EPROM (`.BIN`)
de n'importe quelle animation.

![Aperçu du spectacle](animations/apercus/spectacle-pharmacie-angela.gif)

## Le circuit en bref

```
DCLOCK 1 kHz ─► 74HC4040 (U1) ─► adresses A0..A11 ─┬─► 74HC138 : ligne active (L0..L7)
                    │ Q11                          └─► 4 × EPROM 27C512 ─► colonnes (D0..D7)
                    └─► 74HC4040 (U7) ─► A12..A15
4 matrices LED 8×8 vertes = un écran de 16 × 16
```

- Une adresse = 8 × balayage + ligne. Un balayage dure 8 ms (8 lignes à 1 kHz).
- Une image tient 4 balayages (32 ms), soit 31 images par seconde.
- Les 65 536 adresses d'une 27C512 font 65,5 s d'animation, puis le spectacle reboucle.
- **Niveaux de gris sans changer le circuit** : une LED peut briller à 25, 50, 75 ou 100 %. Elle est allumée
  1, 2, 3 ou 4 balayages sur les 4 de son image (modulation de largeur d'impulsion).

Détails : [proteus/CABLAGE.md](proteus/CABLAGE.md). Historique complet du travail :
[JOURNAL_DES_TRAVAUX.md](JOURNAL_DES_TRAVAUX.md).

## Contenu du dépôt

| Dossier | Rôle |
|---|---|
| `proteus/` | Schéma Proteus `feu_pharmacie.pdsprj` et les 4 EPROM `U3_HG.BIN`, `U4_HD.BIN`, `U5_BG.BIN`, `U6_BD.BIN` (déjà générées). L'ancien montage à 27C64 est rangé dans `proteus/ancien_montage_27c64/` |
| `animations/` | Moteur Python d'animations 16×16, les scènes, et les aperçus GIF/PNG |
| `PrarmacieAngela/application/o-pharm/` | Application web O-Pharm (Next.js) : catalogue, génération des `.BIN`, séquences |
| `PrarmacieAngela/application/seed/` | Catalogue de départ de l'application (`motifs.json`) |
| `PrarmacieAngela/rapport_projet_latex/` | Rapport LaTeX |
| `outils/` | Pilotage de Proteus par script (Windows) et bibliothèque de lecture/écriture du schéma |

## 1. Voir la simulation (Proteus)

**Proteus n'est pas dans le dépôt** : c'est un logiciel propriétaire, chacun doit installer le sien
(version 8.4 ou plus récente).

1. Ouvrir `proteus/feu_pharmacie.pdsprj` dans Proteus.
2. Lancer la simulation (bouton ▶ en bas à gauche).

Les fichiers `.BIN` sont référencés par un chemin relatif : rien à régler. Le spectacle commence tout de
suite et dure 65,5 s avant de reboucler.

## 2. Régénérer les animations (Python)

Il faut Python 3.10 ou plus récent.

```bash
pip install -r requirements.txt
cd animations
python generer.py spectacle-pharmacie-angela      # écrit les 4 .BIN dans proteus/ et un aperçu dans animations/apercus/
```

Animations disponibles :

- `eveil-de-la-croix`
- `pharmacie-grandes-lettres`
- `angela-lettres-qui-tombent`
- `coupe-hygie-serpent`
- `croix-3d-et-vagues`
- `bienvenue-drapeau`
- `ecg-et-coeur`
- `feu-artifice-croix`
- `a-votre-service`
- `logo-final`
- `spectacle-pharmacie-angela` (tout le spectacle)
- nouveautés (`scenes_nouvelles.py`) : `croix-respire-douceur`, `tetris-croix`, `sablier-croix`, `snake-croix`,
  `adn-3d`, `gelules-fusion`, `flammes-croix`, et la mire `test-niveaux-de-gris`
- lettres, santé et effets osés (`scenes_folles.py`) : `lettres-folles-angela`, `lettres-en-orbite`,
  `stethoscope`, `thermometre-fievre`, `perfusion-goutte`, `vaccin-contre-virus`, `trou-noir`, `plasma-croix`,
  `ronds-dans-l-eau`, `glitch-croix`, `pong-gelule`, `galaxie-spirale`
- `python generer.py --liste` affiche toutes les animations (motifs, scènes, 3D, nouveautés)

**Câblage.** Par défaut, les fichiers suivent le projet fourni (U3 et U6 câblées en équerre). Pour un montage
refait avec le tutoriel (D0 → broche 1 sur les 4 matrices), ajoutez `--cablage direct`, sinon deux quarts de
l'écran s'affichent en miroir :

```bash
python generer.py flammes-croix --cablage direct
```

**Niveaux de gris.** Une fonction d'animation peut renvoyer des réels de 0 à 1 au lieu de booléens : le moteur
les arrondit au quart et les répartit sur les 4 balayages de l'image. Avant de compter dessus dans Proteus,
lancez la mire `python generer.py test-niveaux-de-gris` : les 4 bandes du haut doivent avoir 4 luminosités
différentes.

**Couleurs.** Les .BIN sont les mêmes quelle que soit la couleur : elle dépend des matrices posées dans
Proteus (`MATRIX-8X8-GREEN`, `-RED`, `-BLUE`, `-ORANGE`…). On peut même mettre une couleur différente par
matrice. Voir `proteus/CABLAGE.md`, section « Changer la couleur ». Sur le site, les pastilles sous les aperçus
montrent le rendu de chaque couleur.

Ajouter une animation : écrire une fonction dans `animations/scenes.py`, puis l'ajouter à `CATALOGUE`.
Pour la publier dans l'application web, lancer `python exporter_catalogue.py`, qui met à jour `seed/motifs.json`.

## 3. Lancer l'application web O-Pharm

Il faut **Node.js 22.13 ou plus récent**, car l'application utilise la base `node:sqlite` intégrée.

```bash
cd PrarmacieAngela/application/o-pharm
npm install
npm run dev
```

1. Ouvrir http://localhost:3000.
2. La base de données est créée toute seule au premier lancement, dans `data/`, avec les comptes de démonstration.
3. Les comptes sont listés dans [COMPTES_TEST.md](PrarmacieAngela/application/o-pharm/COMPTES_TEST.md). Le mot de passe commun est `demo1234`.

Parcours :

1. Choisir une animation dans le catalogue.
2. Cliquer « Appliquer à ma croix ».
3. Télécharger le zip des 4 `.BIN`.
4. Copier ces fichiers dans `proteus/`.
5. Relancer la simulation.

Vérifier que l'application et le moteur Python produisent les mêmes fichiers :

```bash
cd animations && python verifier_catalogue.py ../references          # .BIN de référence de tout le catalogue
cd ../PrarmacieAngela/application/o-pharm && npm run verifier:catalogue -- ../../../references
npm run verifier:27c512                                              # les .BIN de proteus/ (spectacle)
```

## 4. Piloter Proteus par script (facultatif, Windows)

```bash
python outils/proteus.py ouvrir     # ouvre le projet dans Proteus
python outils/proteus.py play       # lance la simulation (aussi : stop, pause, relancer)
python outils/proteus.py capture    # capture d'écran de la fenêtre Proteus
```

Si Proteus n'est pas installé dans `C:\Program Files (x86)\Labcenter Electronics\Proteus 8 Professional`,
définir la variable `PROTEUS_HOME`.

`outils/pm_zagorneanuadrian/` est une copie du projet libre
[proteus-mcp](https://github.com/zagorneanuadrian/proteus-mcp) (licence MIT, voir son `LICENSE`). Elle a été
adaptée pour lire les schémas de Proteus 8.4 (en-tête de broche de 5 octets au lieu de 9).

## Points ouverts

La liste à jour est à la fin de [JOURNAL_DES_TRAVAUX.md](JOURNAL_DES_TRAVAUX.md). Principaux points :

- Valider dans Proteus la mire `test-niveaux-de-gris` (le rendu des niveaux de gris dépend de la cadence d'affichage de Proteus).
- Corriger le trait de jonction rouge au milieu de l'écran Proteus.
- Mettre à jour le rapport LaTeX.
