# Feu de pharmacie – montage Proteus (ISIS)

## Projet prêt à l'emploi
- `feu_pharmacie.pdsprj` : montage complet, EPROM chargées, horloge 1 kHz. Ouvrir et lancer ▶. Testé sous Proteus 8.4 (voir `capture_schema.png` et `capture_simulation.png`).
- `feu_pharmacie_base.pdsprj` : composants placés, sans câblage.
- `cabler.py` : régénère `feu_pharmacie.pdsprj` à partir de la base (utilise `../outils/proteus-mcp`, corrigé pour Proteus 8.4). Après régénération, il faut recharger les fichiers .BIN dans les EPROM (double-clic → Image File).
- **Disposition** : décodeur et compteur à gauche ; écran 16×16 au centre ; une EPROM à chaque coin de l'écran, reliée à sa matrice par 8 fils directs en équerre (sans croisement). Les EPROM de droite (U4, U6) sont retournées gauche/droite. Seuls le bus d'adresse (ADR0–11), les lignes (L0–7), l'alimentation et la masse passent par des terminaux nommés.
- **Écran unique** : les 4 matrices sont jointives. Les matrices du haut sont retournées verticalement : leurs broches de lignes A..H sont à la jonction, face à celles du bas, et reliées par des fils cachés sous les boîtiers (étiquetés L0..L7). Compensation dans `generer_bins.py` : `RETOURNER_HAUT` (lignes des matrices du haut) et `COLONNES_INVERSEES` (U3, U6 : D0 → colonne de droite à cause du câblage en équerre).
- Option d'animation « Show Logic State of Pins » désactivée (System → Set Animation Options), sinon les petits carrés d'état des broches de la jonction masquent la rangée du milieu.
- **Plus à jour ci-dessous** : les tableaux suivants décrivent le premier câblage, fait à la main avec des terminaux. Les numéros de broches et les rôles restent valables, mais la disposition et la liaison EPROM → matrices (fils directs, ordre des colonnes) ont changé.
- Note : dans le modèle Proteus du 74HC138, **E1 (broche 6) est actif haut** (LOGICSTATE = 1), E2/E3 actifs bas (masse).

## Composants (Pick Devices – touche P)
| Réf | Mot-clé Proteus | Qté |
|---|---|---|
| U1 | 74HC4040 | 1 |
| U2 | 74HC138 | 1 |
| U3–U6 | 27C64 | 4 |
| — | MATRIX-8X8-GREEN | 4 |
| — | LOGICSTATE | 2 |
| — | Générateur DCLOCK (mode Generator, icône onde) | 1 |
| — | Terminaux GROUND et POWER | — |

Disposition des matrices : MAT1 haut-gauche, MAT2 haut-droite, MAT3 bas-gauche, MAT4 bas-droite.

## Horloge
DCLOCK → broche **CLK (10)** de U1. Fréquence : **1 kHz** (balayage visible comme image stable ; chaque trame dure 256 ms).
> 1 Hz (valeur du rapport) ne permet pas la persistance rétinienne : on verrait les lignes une par une.

## U1 – 74HC4040 (compteur)
| Broche | Signal | Vers |
|---|---|---|
| 10 CLK | horloge | DCLOCK |
| 11 MR | reset | LOGICSTATE n°1 (laisser à **0**) |
| 9 Q0, 7 Q1, 6 Q2 | ADR0, ADR1, ADR2 | U2 A, B, C **et** A0, A1, A2 des 4 EPROM |
| 5 Q3, 3 Q4, 2 Q5, 4 Q6, 13 Q7 | ADR3…ADR7 | A3…A7 des 4 EPROM |
| 12 Q8, 14 Q9, 15 Q10, 1 Q11 | ADR8…ADR11 | A8…A11 des 4 EPROM |

Astuce : poser un **bus** et des **étiquettes de fil (net labels)** ADR0…ADR11 au lieu de tirer chaque fil.

## U2 – 74HC138 (sélection de ligne)
| Broche | Vers |
|---|---|
| 1 A, 2 B, 3 C | ADR0, ADR1, ADR2 |
| 4 E1, 5 E2 | GROUND |
| 6 E3 | LOGICSTATE n°2 (mettre à **1**) |
| Y0 (15) … Y7 (7) | Étiquettes L0…L7 |

L0…L7 → les 8 broches **du haut** des 4 matrices (ligne k du décodeur sur la même broche k des 4 matrices).

## U3…U6 – 27C64 (mémoires)
Communs aux 4 : A0…A11 = ADR0…ADR11, **A12 → GROUND**, **CE (20) et OE (22) → GROUND**, **PGM (27) et VPP (1) → POWER**.

| EPROM | Fichier (Image File, double-clic sur le composant) | D0…D7 → broches du bas de |
|---|---|---|
| U3 | `U3_HG.BIN` | MAT1 (haut-gauche) |
| U4 | `U4_HD.BIN` | MAT2 (haut-droite) |
| U5 | `U5_BG.BIN` | MAT3 (bas-gauche) |
| U6 | `U6_BD.BIN` | MAT4 (bas-droite) |

Étiquettes conseillées : MAT1_0…MAT1_7, etc. D0 = colonne la plus à gauche.

## Si l'affichage n'est pas correct
- LED allumées/éteintes inversées ou rien ne s'allume → inverser haut/bas des matrices (lignes ↔ colonnes), ou mettre `INVERSER_DONNEES = True` dans `generer_bins.py`.
- Image en miroir gauche/droite → `MIROIR_COLONNES = True`.
- Puis relancer `python generer_bins.py` (les EPROM relisent le fichier au lancement de la simulation).

## Animation (16 trames, voir apercu_trames.txt)
0–3 la croix grandit · 4–7 clignotement · 8–11 contour/plein · 12–15 cadre autour de la croix.
