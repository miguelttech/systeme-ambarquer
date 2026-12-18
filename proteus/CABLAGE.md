# Montage actuel : 2 compteurs et 4 EPROM 27C512

Projet : `feu_pharmacie.pdsprj` (Proteus 8.4). Brochage relevé sur le schéma (rapport final, annexe B).
L'ancien montage à un compteur et 27C64 est décrit dans `ancien_montage_27c64/`.

## Principe

```
DCLOCK 1 kHz ─► U1 74HC4040 (Q0..Q11 = ADR0..ADR11) ─┬─► U2 74HC138 : ADR0..ADR2 → ligne L0..L7
                     │ Q11 = ADR11                    └─► 4 × 27C512 : A0..A15 → colonnes D0..D7
                     └─► U7 74HC4040 (Q0..Q3 = ADR12..ADR15)
```

| Bits d'adresse | Rôle | Durée |
|---|---|---|
| ADR0–ADR2 | ligne allumée (0 à 7) | 1 ms par ligne, 8 ms par balayage |
| ADR3–ADR4 | balayage dans l'image (0 à 3) : sert aussi aux niveaux de gris | 32 ms par image |
| ADR5–ADR15 | numéro d'image (0 à 2 047) | boucle de 65,536 s |

## Compteurs

| U1 | Broche | Réseau | U7 | Broche | Réseau |
|---|---|---|---|---|---|
| CLK | 10 | horloge 1 kHz | CLK | 10 | ADR11 |
| MR | 11 | RST (0) | MR | 11 | RST (0) |
| Q0, Q1, Q2 | 9, 7, 6 | ADR0–ADR2 | Q0, Q1 | 9, 7 | ADR12, ADR13 |
| Q3, Q4, Q5, Q6, Q7 | 5, 3, 2, 4, 13 | ADR3–ADR7 | Q2, Q3 | 6, 5 | ADR14, ADR15 |
| Q8, Q9, Q10, Q11 | 12, 14, 15, 1 | ADR8–ADR11 | Q4–Q11 | – | non reliées |

U7 avance quand Q11 de U1 retombe, c'est-à-dire quand U1 repasse de 4 095 à 0 : adresse = 4 096 × U7 + U1.

## Décodeur et mémoires

| U2 (74HC138) | Broche | Réseau | 27C512 (U3 à U6) | Broche | Réseau |
|---|---|---|---|---|---|
| A, B, C | 1, 2, 3 | ADR0–ADR2 | A0–A7 | 10 à 3 | ADR0–ADR7 |
| E1 | 6 | état logique 1 | A8, A9 | 25, 24 | ADR8, ADR9 |
| E2, E3 | 4, 5 | masse | A10, A11 | 21, 23 | ADR10, ADR11 |
| Y0–Y7 | 15 à 7 | L0–L7 | A12, A13, A14, A15 | 2, 26, 27, 1 | ADR12–ADR15 |
| | | | CE, OE/VPP | 20, 22 | masse |
| | | | D0–D7 | 11–13, 15–19 | colonnes |

## Fichiers et câblage

| EPROM | Fichier (Image File) | Quart | Lignes retournées | Colonnes inversées |
|---|---|---|---|---|
| U3 | `U3_HG.BIN` | haut-gauche | oui | oui (équerre) |
| U4 | `U4_HD.BIN` | haut-droite | oui | non |
| U5 | `U5_BG.BIN` | bas-gauche | non | non |
| U6 | `U6_BD.BIN` | bas-droite | non | oui (équerre) |

Un montage refait avec le tutoriel (D0 → broche 1 sur les 4 matrices) n'a pas de colonnes inversées :
générez alors avec `python generer.py <animation> --cablage direct`.

Option d'animation « Show Logic State of Pins » désactivée (System → Set Animation Options).

## Changer la couleur des LED

La couleur ne dépend que des 4 matrices : les fichiers .BIN et le câblage ne changent pas.

1. Dans Proteus, ouvrez *Pick Devices* (touche **P**) et tapez `MATRIX-8X8` : la liste montre les couleurs
   disponibles (`MATRIX-8X8-GREEN`, `MATRIX-8X8-RED`, `MATRIX-8X8-BLUE`, `MATRIX-8X8-ORANGE`… selon la
   version de la bibliothèque).
2. Choisissez la nouvelle couleur et posez-la **exactement par-dessus** l'ancienne matrice : Proteus propose de la
   remplacer en gardant les fils. Sinon, supprimez l'ancienne, posez la nouvelle au même endroit et refaites
   les 16 liaisons (8 lignes L0–L7, 8 colonnes D0–D7) en suivant le tableau ci-dessus.
3. Recommencez pour les 4 matrices, ou mettez une couleur par matrice (par exemple U3 rouge, U4 verte, U5 bleue,
   U6 orange : c'est le mode « une couleur par matrice » de l'aperçu du site).
4. Stop puis Play, et vérifiez avec la mire `python generer.py test-niveaux-de-gris`. Si l'image d'une matrice
   apparaît en négatif (fond allumé, motif éteint), ce composant a ses anodes et cathodes dans l'autre sens :
   reprenez la matrice verte, ou demandez un encodage inversé.
