# Feu de pharmacie « Pharmacie Angela » : journal des travaux

> Dernière mise à jour : 17 décembre 2026
> Ce document résume tout ce qui a été fait sur le projet, pourquoi, et comment le refaire.

---

## Sommaire

1. [Point de départ](#1-point-de-départ)
2. [Comment fonctionne le circuit](#2-comment-fonctionne-le-circuit)
3. [Étape 1 : piloter Proteus depuis le terminal](#3-étape-1--piloter-proteus-depuis-le-terminal)
4. [Étape 2 : animation fluide sans toucher au circuit](#4-étape-2--animation-fluide-sans-toucher-au-circuit)
5. [Étape 3 : passage aux 27C512 et second compteur](#5-étape-3--passage-aux-27c512-et-second-compteur)
6. [Étape 4 : le spectacle complet de 65 s](#6-étape-4--le-spectacle-complet-de-65-s)
7. [Organisation des fichiers](#7-organisation-des-fichiers)
7 bis. [Étape 5 : application web O-Pharm](#7-bis-étape-5--application-web-o-pharm)
8. [Mode d'emploi](#8-mode-demploi)
9. [Points ouverts et suite](#9-points-ouverts-et-suite)

---

## 1. Point de départ

Le dossier du projet contenait trois choses :

| Dossier | Contenu | Rôle |
|---|---|---|
| `proteus/` | Le schéma Proteus du camarade (`feu_pharmacie.pdsprj`), 4 fichiers `.BIN`, les scripts `generer_bins.py` et `cabler.py` | Le **matériel** simulé |
| `PrarmacieAngela/` | L'application web **O-Pharm** (Next.js) et le rapport LaTeX | Le **logiciel** : choisir ou dessiner une animation, puis télécharger les `.BIN` |
| `Labcenter Electronics/` | **Proteus 8 Professional** complet (version 8.4) | Le logiciel de simulation, qu'on utilise sans le modifier |

**Ce qui existait au départ :**

- un écran de 16×16 LED fait de 4 matrices 8×8 ;
- 16 images au maximum, chacune affichée 256 ms : **4 images par seconde**, pour une animation de 4,1 s en boucle ;
- des animations simples : une croix qui grandit, clignote, puis s'entoure d'un cadre.

**Fichiers manquants** (jamais reçus du camarade) :

- `seed/motifs.json` : l'application plante au démarrage sans lui ([lib/db.ts:125](PrarmacieAngela/application/o-pharm/lib/db.ts#L125)) ;
- le dossier `Motifs/` (scripts Python des motifs) ;
- `outils/proteus-mcp` (l'outil d'édition des schémas utilisé par `cabler.py`).

---

## 2. Comment fonctionne le circuit

Le circuit est en **logique câblée** : il n'y a **ni microcontrôleur ni programme**. Toute l'animation est rangée dans des mémoires EPROM, que le circuit lit en boucle.

```
 Horloge 1 kHz ──► Compteur(s) 74HC4040 ──┬─► Décodeur 74HC138 ──► choisit la LIGNE allumée (L0..L7)
                                          │
                                          └─► 4 EPROM ──► donnent les COLONNES allumées (D0..D7)
                                                               │
                                                               ▼
                                              4 matrices 8×8 = écran 16×16
```

| Composant | Rôle |
|---|---|
| **DCLOCK** (1 000 Hz) | Le battement de cœur : chaque impulsion fait avancer le système d'un pas |
| **74HC4040** (compteur 12 bits) | Compte les impulsions. Sa valeur sert d'**adresse** pour lire les mémoires |
| **74HC138** (décodeur 3 vers 8) | Lit les 3 premiers bits de l'adresse et allume **une seule ligne sur 8** |
| **EPROM ×4** | Chacune pilote un quart de l'écran. À chaque adresse, elle renvoie 1 octet : les 8 LED de la ligne active |
| **LOGICSTATE ×2** | Interrupteurs : la remise à zéro des compteurs, et l'activation du décodeur |

**Le principe du balayage (multiplexage).** On n'allume jamais tout l'écran en même temps. On allume la ligne 0, puis la ligne 1, et ainsi de suite jusqu'à la ligne 7, puis on recommence. Un balayage complet des 8 lignes dure 8 ms (125 fois par seconde), donc l'œil voit une image fixe : c'est la **persistance rétinienne**.

**L'astuce de l'adresse.** Les bits 0 à 2 du compteur vont **à la fois** au décodeur et aux mémoires. La ligne allumée et l'octet lu sont donc toujours synchronisés.

**Deux corrections de câblage**, que les fichiers `.BIN` doivent compenser :

- les 2 matrices du haut sont **retournées verticalement**, pour que l'écran forme un seul bloc ;
- les EPROM U3 et U6 sont câblées « en équerre » : leurs colonnes sont dans l'ordre inverse.

---

## 3. Étape 1 : piloter Proteus depuis le terminal

**Objectif :** modifier le schéma et lancer la simulation depuis le terminal, sans clics à la main.

1. **Sauvegarde** du projet d'origine dans `sauvegardes/proteus_original_2026-12-17/`.
2. **Outil retrouvé.** `cabler.py` appelle une bibliothèque `proteus_mcp.schematic`. Ses fonctions correspondent exactement au projet public **`zagorneanuadrian/proteus-mcp`** (licence MIT), qui a été cloné dans `outils/pm_zagorneanuadrian/` (commit `a179d3f`).
   - Le code a été relu avant toute exécution : aucun accès réseau ; il lit et écrit seulement les fichiers Proteus et pilote la fenêtre.
   - Il est installé dans un environnement Python isolé (`.venv`), avec pillow, pyautogui, pygetwindow, pyperclip, pywin32, mss et numpy.
   - On l'utilise comme une simple bibliothèque Python : aucune configuration MCP n'est nécessaire.
3. **Deux corrections pour Proteus 8.4.** L'outil a été écrit pour la version 8.6.
   - `proteus_lib/dsn.py` : dans un fichier 8.4, l'en-tête des broches d'un composant fait **5 octets au lieu de 9**. Le lecteur essaie maintenant les deux formats.
     - Vérification : le schéma du camarade est relu puis réécrit **à l'identique, octet pour octet**.
   - `builder.py` : un composant ajouté reçoit un en-tête de la bonne longueur.
4. **Script de pilotage [outils/proteus.py](outils/proteus.py).** Il ouvre le projet, lance, arrête ou relance la simulation et capture l'écran.
   - Il envoie à Proteus les commandes de son menu Debug (Run = 560, Pause = 565, Stop = 566). Elles fonctionnent même si Proteus n'est pas au premier plan, et **aucune touche n'est tapée sur le clavier**.

---

## 4. Étape 2 : animation fluide sans toucher au circuit

**Ce qui a été remarqué.** Le compteur envoie son adresse **directement** aux mémoires. Le circuit ne sait pas ce qu'est une « image » : c'est le **contenu des mémoires** qui décide combien de temps chaque image reste affichée.

| | Ancien générateur | Nouveau moteur |
|---|---|---|
| Durée d'une image | 32 balayages = 256 ms | 4 balayages = 32 ms |
| Fluidité | 4 images/s | **31 images/s** |
| Images dans 4,1 s | 16 | 128 |

**Le moteur d'animation [animations/moteur.py](animations/moteur.py).** Une animation y est une fonction « temps → image 16×16 ». Le moteur contient :

- des formes (croix lissée avec zoom et rotation, anneaux, disques, cœur, reflet diagonal) ;
- des courbes de mouvement (rebond, élastique, dépassement, accélération) ;
- des effets (dissolution, apparition, particules) ;
- 3 polices : 5×7, étroite 4×7, et grande 10×14 ;
- l'encodage vers les 4 fichiers `.BIN`, avec les deux corrections de câblage ;
- des aperçus (GIF animé et planche d'images) pour vérifier une animation sans Proteus.

**Vérification.** Sur l'animation d'origine du camarade, le nouvel encodeur produit **exactement les mêmes 4 fichiers** que son `generer_bins.py`, octet pour octet.

**Résultat.** La première animation, « Éveil de la croix », a été vue fonctionner dans Proteus.

---

## 5. Étape 3 : passage aux 27C512 et second compteur

**Problème.** Avec un seul compteur et des 27C64, l'animation est limitée à **4,1 s**, ce qui est trop court pour un vrai spectacle.

**Modification du schéma**, faite par le script [proteus/passer_27c512.py](proteus/passer_27c512.py) :

| Avant | Après |
|---|---|
| 4 × 27C64 (8 Ko) | 4 × **27C512** (64 Ko), à la même place, même orientation, mêmes fils vers les matrices |
| Un compteur U1 ; A12 relié à la masse | **U7**, un second 74HC4040, cadencé par Q11 de U1 ; ses sorties Q0 à Q3 donnent les adresses ADR12 à ADR15 |
| Reset de U1 seulement | Reset commun à U1 et U7 (fil nommé `RST`) |
| 4 096 adresses → **4,1 s** | 65 536 adresses → **65,5 s à 31 images/s** (2 048 images) |

**Pourquoi ça marche.** U7 avance au moment où Q11 de U1 retombe, c'est-à-dire exactement quand U1 repasse de 4 095 à 0. Les deux compteurs forment donc un seul compteur continu de 16 bits. Il n'y a toujours qu'**une seule horloge**.

**L'écran ne change pas** : toujours 4 matrices, soit 16×16 LED.

**Vérifications :**

1. Le script a d'abord été testé sur une copie du projet.
2. Un aperçu du schéma a été généré sans passer par Proteus.
3. Contrôle intégré : les seules broches libres sont Q4 à Q11 de U7, ce qui est normal.
4. Proteus charge le nouveau schéma sans erreur.
5. À 31 secondes de simulation, l'animation continue au lieu de recommencer à zéro : la preuve que U7 pilote bien les adresses hautes.

---

## 6. Étape 4 : le spectacle complet de 65 s

Les scènes sont écrites dans [animations/scenes.py](animations/scenes.py). Le spectacle dure **exactement** la taille de la mémoire (65,536 s), donc la boucle ne présente aucun saut.

| Début | Scène | Contenu |
|---|---|---|
| 0:00 | Éveil de la croix | Étincelle, onde de choc, croix élastique, reflet, deux battements, dissolution |
| 0:04 | PHARMACIE | Grandes lettres de 14 LED de haut qui défilent |
| 0:11 | ANGELA | Les lettres tombent une à une et rebondissent (ANG / ELA), sautent ensemble, clignotent, puis tombent |
| 0:17 | Coupe d'Hygie | La coupe se construit, le serpent s'enroule autour du pied et sort la langue, l'emblème s'évapore |
| 0:25 | Croix 3D | Deux tours sur elle-même, remplissage depuis le centre, vagues de lumière, contour qui clignote |
| 0:32 | BIENVENUE | Le texte ondule comme un drapeau |
| 0:36 | Cardio | Moniteur ECG avec curseur de balayage, puis un cœur qui bat avec une onde à chaque battement |
| 0:44 | Feu d'artifice | 3 fusées avec gravité et scintillement, puis les étincelles se rassemblent en croix |
| 0:53 | À VOTRE SERVICE | Message qui défile |
| 0:59 | Final | La croix respire, deux satellites tournent autour, fondu au noir |

**Règles de lisibilité appliquées** (l'écran 16×16 est petit) :

- traits d'au moins 2 LED pour les formes principales ;
- une LED de marge autour de la croix ;
- grande police pour les mots-clés, police 5×7 au centre pour les phrases, police étroite pour faire tenir 3 lettres par ligne ;
- des pauses pour laisser le temps de lire ;
- aucun flash plein écran, car il rend tout illisible.

**Vérification dans Proteus.** Un cycle complet a été capturé toutes les 1,5 s : toutes les scènes s'affichent, en temps réel, avec 2 à 5 % de charge processeur.

---

## 7. Organisation des fichiers

```
projet proteus/
├── JOURNAL_DES_TRAVAUX.md        ← ce document
├── animations/                   ← NOUVEAU : moteur et scènes
│   ├── moteur.py                 formes, polices, mouvements, encodage .BIN, aperçus
│   ├── scenes.py                 les 10 scènes et le spectacle complet
│   ├── generer.py                écrit les 4 .BIN dans proteus/ et les aperçus
│   └── apercus/                  GIF et planches d'images de chaque scène
├── outils/                       ← NOUVEAU
│   ├── proteus.py                pilotage de Proteus (ouvrir / play / stop / relancer / capture)
│   ├── pm_zagorneanuadrian/      outil d'édition des schémas (+ 2 corrections pour Proteus 8.4)
│   └── tmp/                      captures de vérification
├── proteus/
│   ├── feu_pharmacie.pdsprj      MODIFIÉ : 4 × 27C512 + U7
│   ├── U3_HG.BIN … U6_BD.BIN     MODIFIÉS : le spectacle (64 Ko chacun)
│   ├── passer_27c512.py          NOUVEAU : la modification du schéma, rejouable
│   └── generer_bins.py, cabler.py, CABLAGE.md, apercu_trames.txt
│                                 fichiers du camarade, décrivent l'ANCIEN montage (27C64)
├── sauvegardes/
│   └── proteus_original_2026-12-17/   le projet du camarade, intact
├── PrarmacieAngela/              application web + rapport (pas encore modifiés)
└── Labcenter Electronics/        Proteus 8.4 (non modifié)
```

---

## 7 bis. Étape 5 : application web O-Pharm

**Remise en route**

- `seed/motifs.json` (absent) a été **recréé** à partir de la base : 26 motifs d'origine.
- `npm install` a été lancé avec le cache npm et les fichiers temporaires sur D:, car C: est plein.

**Le générateur [lib/croix.ts](PrarmacieAngela/application/o-pharm/lib/croix.ts)**

- **Nouveau montage** « 2 compteurs, 27C512 (Pharmacie Angela) » : 4 × 64 Ko, 65,5 s.
- **Chaque animation a sa propre durée d'image** : 256 ms pour les motifs d'origine, 32 ms (31 images/s) pour les nouvelles.
- L'adressage par balayage du moteur Python est repris tel quel.
- Les **séquences** acceptent maintenant des animations de durées différentes, dans la limite de la mémoire du montage.
- **Anciens montages inchangés.** Test de non-régression sur les 26 motifs d'origine : 212 fichiers comparés aux formules d'origine, **0 écart**.

**Le catalogue**

- `animations/exporter_catalogue.py` ajoute **11 animations** au seed, avec le préfixe `angela-` : le spectacle de 65 s (2 048 images) et les 10 scènes. Il y a maintenant 37 motifs.
- Une nouvelle catégorie « Spectacles » a été créée.
- La pharmacie de démonstration (compte `gerant@o-pharm.cm`) s'appelle maintenant **Pharmacie Angela** et utilise le montage 27C512.
- Sauvegarde de la base avant modification : `sauvegardes/o-pharm.db.avant-angela`.

**Les aperçus**

- `CroixLed` dessine à la vitesse de chaque animation. Il calcule l'image à afficher d'après l'heure (requestAnimationFrame), ce qui garde la bonne vitesse à 31 images/s.
- Les vignettes du catalogue et de l'administration reçoivent un **aperçu allégé** (`lib/apercu.ts`, 160 images au plus), pour ne pas envoyer les 2 048 images du spectacle sur chaque carte.
- La vitrine de la page publique montre désormais les animations « Angela ».

**Vérifications**

| Test | Résultat |
|---|---|
| `tsc --noEmit` (typage de toute l'application) | aucune erreur |
| `npm run verifier:27c512` | les 4 `.BIN` de l'application sont **identiques octet pour octet** à ceux validés dans Proteus |
| Toutes les pages, connecté en gérant | réponse 200 (la page admin redirige, ce qui est normal pour un gérant) |
| Téléchargement du zip du spectacle | 4 × 64 Ko, identiques aux `.BIN` de Proteus, avec une notice adaptée |
| Séquence mixte (animation à 32 ms + motif d'origine à 256 ms) | zip généré |
| Animation fluide sur un montage 27C64 (compte « Gare ») | refus clair (422) qui invite à choisir le montage 27C512 |

Les sessions et l'historique créés par ces tests ont été effacés de la base.

**Correctif : la page tremblait et clignotait**

- **Cause :** Turbopack plantait en boucle avec « Next.js package not found » quand le serveur était lancé depuis un chemin `d:\...` (lettre de lecteur en minuscule, comme dans les terminaux VS Code). À chaque plantage, le navigateur rechargeait la page.
- **Correctif :** `next.config.ts` fixe `turbopack.root` avec la lettre de lecteur en majuscule, et le cache `.next` a été vidé. Après correctif : 0 plantage, toutes les pages se compilent.
- **Fluidité :** `CroixLed` dessine maintenant les LED à partir d'images préparées une seule fois (halo compris) au lieu de recalculer le halo à chaque image. Les écrans LED hors de la fenêtre sont mis en pause.
- **Avertissement d'hydratation dans la console :** il vient d'une extension du navigateur, qui ajoute `bis_skin_checked` à la page. Il ne vient pas de l'application.

---

## 8. Mode d'emploi

Toutes les commandes se lancent depuis le dossier `projet proteus/`.

**Générer une animation** (écrit les 4 `.BIN` dans `proteus/` et un aperçu dans `animations/apercus/`) :

```bash
cd animations
python generer.py spectacle-pharmacie-angela     # le spectacle complet
python generer.py croix-3d-et-vagues             # ou une scène seule, qui tourne en boucle
```

Noms disponibles :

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
- `spectacle-pharmacie-angela`

**Piloter Proteus :**

```bash
outils/pm_zagorneanuadrian/.venv/Scripts/python.exe outils/proteus.py ouvrir
outils/pm_zagorneanuadrian/.venv/Scripts/python.exe outils/proteus.py play
outils/pm_zagorneanuadrian/.venv/Scripts/python.exe outils/proteus.py relancer   # après une nouvelle génération
outils/pm_zagorneanuadrian/.venv/Scripts/python.exe outils/proteus.py stop
outils/pm_zagorneanuadrian/.venv/Scripts/python.exe outils/proteus.py capture fichier.png
```

Les EPROM relisent leurs fichiers à chaque démarrage de la simulation. Après une génération, **Stop puis Play** suffit : il n'est pas nécessaire de rouvrir le projet.

**Refaire la modification du circuit** à partir du projet d'origine :

```bash
cp sauvegardes/proteus_original_2026-12-17/feu_pharmacie.pdsprj proteus/
outils/pm_zagorneanuadrian/.venv/Scripts/python.exe proteus/passer_27c512.py proteus/feu_pharmacie.pdsprj
```

Fermez Proteus avant de modifier le schéma, puis rouvrez-le.

**Lancer l'application web** (http://localhost:3000, comptes de test dans `COMPTES_TEST.md`) :

```bash
cd PrarmacieAngela/application/o-pharm
npm run dev
npm run verifier:27c512      # contrôle : .BIN de l'application = .BIN validés dans Proteus
```

**Publier une nouvelle animation dans l'application.** Ajoutez-la à `FICHES` dans `animations/exporter_catalogue.py`, lancez `python exporter_catalogue.py`, puis relancez l'application.

**Créer une nouvelle scène.** Écrivez une fonction `t → image` dans `scenes.py`, puis ajoutez-la à `_SCENES` ou à `CATALOGUE`. Une image est un tableau numpy 16×16 de booléens : `[ligne, colonne]`, et la ligne 0 est en haut.

---

## 9. Points ouverts et suite

**À surveiller :**

- **Disque C: plein.** Il restait moins de 10 Mo. Proteus et Windows y écrivent leurs fichiers temporaires : libérez de la place pour éviter des plantages.
- **Ligne rouge au milieu de l'écran.** Ce sont les broches de la jonction entre les matrices du haut et du bas. On pourrait revoir la disposition si elle gêne.
- **Serpent d'Hygie.** C'est la scène la moins nette sur 16×16 ; elle est à valider à l'œil.
- **Anciens fichiers du camarade.** `generer_bins.py`, `cabler.py` et `CABLAGE.md` décrivent l'ancien montage. Ne pas les utiliser avec le nouveau schéma.

**Étapes suivantes :**

1. Valider le spectacle à l'œil et corriger les scènes.
2. ~~Mettre à jour l'application web~~ : fait (étape 5). Il reste à vérifier l'interface à l'œil dans le navigateur.
3. Compléter le catalogue jusqu'à 15 à 20 animations (mode de garde, fêtes, horloge…).
4. Mettre à jour le rapport LaTeX : nouveau montage, moteur d'animation, captures.

## 8. Refonte de l'application web et publication directe dans Proteus

**Nouveau : « Publier dans Proteus »**
- Depuis la fiche d'une animation (« Mettre sur ma croix ») ou depuis une séquence (Programmation), l'application fait trois choses :
  1. elle génère les 4 `.BIN` ;
  2. elle les écrit dans `proteus/`, à côté de `feu_pharmacie.pdsprj` ;
  3. elle relance la simulation (`outils/proteus.py relancer`).
- Code : `lib/proteus.ts` et `app/api/proteus/route.ts`.
- Garde-fous :
  - la taille des fichiers doit correspondre aux EPROM du schéma (64 Ko pour la 27C512), sinon la publication est refusée ;
  - les droits sont vérifiés pour chaque animation ;
  - si Proteus est fermé, les fichiers sont quand même écrits et un message demande de lancer la simulation.
- Le téléchargement du zip reste disponible, pour un autre projet.
- Testé : « Moniteur ECG » publié puis vu dans Proteus (cœur affiché après la relance), puis le spectacle republié. Les fichiers sont revenus identiques octet pour octet.
- La page « Ma croix » montre l'état réel du projet : animation en place, fichiers, tailles et dates.

**Gestion des animations**
- Studio :
  - vitesse au choix (4, 8, 16 ou 31 images/s, selon le montage) ;
  - jusqu'à 512 images ;
  - « Créer une variante » à partir d'une animation accessible ;
  - confirmation avant suppression.
- Administrateur :
  - ajoute des animations au catalogue depuis le Studio (catégorie, formule, description) ;
  - modifie les animations du catalogue ;
  - supprime celles qu'il a ajoutées.
- Toutes les générations passent par une seule fonction : `lib/preparation.ts` (droits, compatibilité, historique).

**Liens et incohérences corrigés**
- **Navigation selon le rôle.** L'administrateur ne voit plus de liens qui le renvoyaient ailleurs (Studio, Programmation, Ma croix). Il arrive directement sur l'administration.
- **Onglets mobiles.** « Ma croix » y figure désormais.
- **Textes.**
  - « 27C64 » n'est plus écrit en dur.
  - Le message périmé « le Studio arrive à l'étape suivante » a été retiré.
  - Le bouton « Voir le catalogue » de la page d'accueil du site ouvrait la page de connexion. Il est renommé « J'ai déjà un compte ».
- **Avantages des formules.** Ils annonçaient des restrictions qui n'existaient pas. Ils sont alignés sur le vrai fonctionnement, avec le nombre réel d'animations par formule.
- **Revenus en administration.** Ils affichaient « Inclus » au lieu de « 0 FCFA ».
- **Confirmations.** Elles sont ajoutées avant de supprimer une animation ou de retirer un employé.
- **Page Programmation.** Elle ne charge plus les images de toutes les animations (1,6 Mo). Elles sont chargées à la demande.

**Affichage**
- **Écrans LED adaptables.** Ils prennent toute la largeur de leur conteneur (`taille="auto"`) et sont posés dans un « boîtier » nuit, avec une trame de points au pas des LED et une plaque mono qui indique l'EPROM et la cadence.
- **Moins de blocs.** Les sections sont séparées par un titre avec un trait fin, au lieu de cartes empilées. Le contenu va jusqu'à 1 400 px de large.
- **Catalogue.** Vignettes pleine largeur, onglets de catégories soulignés.
- **Accueil.** Grand écran de l'animation en place, chiffres en ligne.
- **Contrôles.** Pages vérifiées par captures (bureau 1 440 px, mobile 390 px, thème clair et sombre). `tsc` ne signale aucune erreur, et `npm run verifier:27c512` donne 4 fichiers identiques.

Le script `npm run verifier` (ancien) dépend du dossier `Motifs/` de l'ami, qui n'est pas dans le dépôt : il ne peut pas tourner tel quel.

## 9. Studio façon Figma, animations longues et « Nuit de garde »

### Studio plein écran (`components/Studio.tsx`, outils dans `lib/studio.ts`)

**Disposition, comme dans un logiciel de design**
- **En haut**, une barre sombre : retour à O-Pharm, outils, annuler / rétablir, titre modifiable sur place, état « modifié / enregistré », bouton Enregistrer.
- **À gauche**, la liste des images. On peut en ajouter, les dupliquer, les retirer et changer leur ordre.
- **Au centre**, un grand plan de travail 16 × 16. Il occupe toute la hauteur disponible et montre la séparation des 4 matrices, ainsi que la LED visée.
- **À droite**, un panneau à onglets : Dessin, Effets, Animation.
- **En bas**, une ligne de temps : lecture, curseur pour passer d'une image à l'autre, coordonnées, durée.

**Outils**
- Crayon, gomme, ligne, rectangle et ellipse (contour ou plein), pot de peinture, texte 5 × 7.
- Tampons : croix, grande croix, cœur, étoile, gélule, lune, flèche.
- Réglages : épaisseur de 1 à 3 LED, symétrie (miroir ↔, miroir ↕, quatre quarts), pelure d'oignon qui montre l'image d'avant en vert et celle d'après en bleu.
- Transformations : décaler, miroirs, rotation à 90°, négatif, effacer.

**Effets** : ils génèrent des images après l'image courante, en nombre réglable.
- apparition, dissolution, balayage ;
- zoom avant, rotation 360°, pulsation ;
- clignotement, défilement, reflet ;
- transition vers l'image suivante ;
- message défilant.

**Confort**
- Annuler / rétablir sur 100 étapes.
- Raccourcis clavier : B, E, L, R, O, G, T et S pour les outils ; ← et → pour changer d'image ; Espace pour la lecture ; N pour une nouvelle image ; Ctrl+D pour dupliquer ; Ctrl+Z et Ctrl+Y pour annuler et rétablir ; Ctrl+S pour enregistrer.
- Avertissement si l'on quitte sans enregistrer.

### Animations longues dans le catalogue
- Une animation est « longue » si elle dure au moins 20 s (`SEUIL_LONGUE_MS` dans `lib/catalogue.ts`).
- **Catalogue** : sélecteur « Tout / Motifs courts / Animations longues » (paramètre `type`). Dans la vue « Animations longues », chaque spectacle s'affiche en grand, avec sa fiche à côté.
- **Menu latéral** : entrée « Animations longues », avec son compteur.
- **Accueil** : section « Animations longues ». Les vignettes du catalogue portent un badge « Longue ».

### Nouvelle animation longue : « Nuit de garde » (`animations/spectacle_garde.py`)
Elle dure 65,536 s, exactement la mémoire des 27C512 : la boucle est parfaite. Elle compte 2 048 images à 31 images/s et mise sur des interactions physiques.

| Scène | Durée | Ce qui se passe |
|---|---|---|
| Pluie | 7 s | Chaque goutte tombe en accélérant et se pose : la croix s'empile de bas en haut, puis reflet et clignotement |
| Ciel de nuit | 6 s | Les étoiles scintillent, la lune se lève en arc, une étoile filante passe |
| DE GARDE | 6 s | Lettres de 14 LED |
| Horloge | 7 s | Les aiguilles s'emballent puis ralentissent ; « 24H » tombe et « 7/7 » monte (petite police 3 × 5) |
| Tunnel | 7 s | Hyper-espace qui accélère ; une petite croix tourne au centre, puis grandit et se pose |
| Gélule | 7 s | Gélule bicolore qui rebondit et tourne, se stabilise, s'ouvre ; les grains tombent et rebondissent |
| Jeu de la vie | 6 s | La croix se dissout en cellules, qui suivent l'automate de Conway (graine choisie pour rester active) |
| Explosion et aimant | 6,2 s | Physique simulée (gravité, rebonds au sol et sur les murs), puis retour élastique en croix et reflet |
| Cube 3D | 7,3 s | Cube en fil de fer, rotation sur deux axes, perspective |
| Final | 6 s | « OUVERT 24H/24 », puis la croix apparaît et s'efface |

- **Commandes :** `python generer.py nuit-de-garde` écrit les .BIN dans Proteus ; `python exporter_catalogue.py` met à jour le catalogue de l'application.
- **Catalogue :** il compte maintenant 46 animations. Ce sont « Nuit de garde » (Premium) et 8 de ses scènes en animations courtes (pluie, explosion et aimant, gélule, tunnel, cube 3D, jeu de la vie, ciel de nuit, horloge 24H), plus le spectacle d'origine, ses scènes et les 26 motifs du départ.
- **Aperçus :** `animations/apercus/nuit-de-garde.gif` et `nuit-de-garde.png`.

### Incidents corrigés pendant ce travail
- **Serveur resté en marche.** L'arrêt de la tâche n'avait pas arrêté le processus Node du serveur. Le second serveur refusait de démarrer, et le cache `.next` corrompu faisait répondre 404 à toutes les pages. Correctif : arrêt du processus, cache vidé, serveur relancé depuis `D:` en majuscule.
- **Fond du Studio.** Il était transparent (`bg-fond` n'existe pas) : remplacé par `bg-ivoire`.
- **Vérifications.** Toutes les pages répondent 200, captures relues, `tsc` sans erreur, données de test retirées. Les fichiers .BIN de `proteus/` sont inchangés : c'est toujours le spectacle Pharmacie Angela.

## 10. Filtre « Animations 3D »

- **Nouvelle catégorie** `3d` : elle s'appelle « Animations 3D » (`lib/catalogue.ts`). Elle apparaît dans les filtres du catalogue et dans le menu latéral, avec sa pastille de couleur.
- **Nouveau fichier `animations/scenes_3d.py`** : il contient des outils communs pour la 3D, comme la rotation sur trois axes, la projection en perspective et le dessin en fil de fer. Il contient aussi cinq nouvelles animations, qui bouclent toutes :

  | Animation | Durée | Description |
  |---|---|---|
  | Croix en relief 3D | 8 s | Prisme en forme de croix qui tourne sur lui-même |
  | Pyramide 3D qui rebondit | 6 s | Pyramide qui tourne et fait trois rebonds |
  | Globe 3D | 8 s | Méridiens et parallèles en points ; la face cachée s'éteint |
  | Vague de lumière en relief | 7 s | Nappe de 9 × 9 points soulevée par une onde circulaire, vue de biais |
  | Diamant 3D | 6 s | Octaèdre qui tourne sur deux axes en battant |

- **Animations déplacées** dans la nouvelle catégorie : Cube 3D, Tunnel hyper-espace, Croix 3D et vagues de lumière. Le filtre compte donc 8 animations.
- **Catégories déjà en base** : au démarrage, `lib/db.ts` recopie maintenant sur les motifs déjà en base les catégories du seed, pour les motifs qui viennent du catalogue.
- **Aperçus** : dans `animations/apercus/` (un .gif et un .png par animation).
- **Commandes** : `python generer.py globe-3d` écrit les .BIN dans Proteus (même chose pour les quatre autres) ; `python exporter_catalogue.py` met à jour le catalogue de l'application.

## 11. Envoi vers Proteus depuis la fiche de chaque animation, pour tous les comptes

**Problème :** sur la fiche d'une animation, le compte administrateur ne voyait que « Modifier » et « Dupliquer », et rien du tout pour les spectacles, trop longs pour le Studio. La cause : l'administrateur n'a pas de pharmacie, donc la génération des .BIN lui était refusée. Pour les autres comptes, l'export existait mais restait caché sur une page à part (« Mettre sur ma croix »).

**Correction :**
- **Section « Mettre cette animation dans Proteus »** sur chaque fiche (`app/(app)/catalogue/[slug]/page.tsx`). Elle explique la démarche en 3 étapes :
  1. générer les 4 fichiers .BIN, un par EPROM, soit un par quart de 8 × 8 LED ;
  2. charger chaque fichier dans son EPROM (U3 à U6, champ « Image File ») ;
  3. relancer la simulation.

  À côté se trouvent les deux boutons : « Publier dans Proteus », qui fait tout automatiquement, et « Télécharger les fichiers .BIN (zip) », pour un chargement à la main. Le bouton principal de la fiche, « Mettre dans Proteus », descend vers cette section.
- **Administrateur** : il génère avec le montage du projet Proteus fourni (2 compteurs, 27C512), sans vérification d'abonnement. Ses générations ne vont pas dans l'historique, qui est propre à chaque pharmacie (`montageDe` dans `lib/preparation.ts`).
- **Ancienne page** `/ma-croix/appliquer/<slug>` : elle redirige vers la fiche ; les liens des pages Abonnement et Programmation y mènent directement.

**Vérifications** (fiches Globe 3D, Spectacle Pharmacie Angela et Nuit de garde) :

| Compte | Fiche et section Proteus | Zip | Publication dans Proteus |
|---|---|---|---|
| gérant Angela | oui | oui | oui |
| employé Angela | oui | oui | oui |
| admin | oui | oui (200, 263 Ko) | oui : simulation relancée, .BIN identiques |
| gérant Gare (formule gratuite) | « Débloquer » pour les animations payantes | 403 | — |

Pour la Gare, « Cube 3D » est gratuit mais incompatible avec son montage : la fiche le dit et propose « Changer de montage » (422).

## 12. Animations plus fluides et plus nettes

**Constat :** les animations semblaient lentes et saccadées, pour deux raisons.
1. **Les 26 motifs d'origine** n'avaient que 16 images de 256 ms (4 images/s) : le mouvement sautait d'une position à l'autre.
2. **Les vignettes du catalogue** n'affichaient qu'une partie des images. Pour alléger la page, une image sur 2 à 7 était sautée. Une animation à 31 images/s s'affichait donc à 15 images/s, et les spectacles à environ 4 images/s.

**Les 26 motifs refaits en version fluide** (`animations/motifs_fluides.py`) :
- **Format.** 128 images de 32 ms (31 images/s), soit exactement 4,096 s : la mémoire du montage d'origine à 1 compteur. Ils restent donc utilisables sur toutes les croix et bouclent sans coupure. Ils gardent leur nom, leur catégorie et leur prix.
- **Exemples de mouvements :**
  - croix qui pivote en montrant son dos en contour ;
  - rotation par quarts de tour, avec un léger dépassement ;
  - quatre traînées qui courent sur le contour ;
  - liquide dont la surface ondule, avec des bulles ;
  - cœur « poum-poum » qui envoie une onde à chaque battement ;
  - croix qui rebondit avec une vraie chute et s'écrase au sol ;
  - fondu croix → cœur par champ de distance ;
  - radar dont les cibles s'éteignent peu à peu ;
  - jour/nuit qui varie la luminosité par une trame de Bayer ;
  - et d'autres.
- **Motifs de Noël.** Ils gardent leur dessin d'origine (`animations/dessins_noel.json`) et gagnent de la neige, un pompon qui bouge, un clin d'œil et une guirlande.
- **Sauvegarde.** La version d'origine (16 images) est conservée dans `animations/motifs_origine_16images.json`.

**Base de données :** au démarrage, `lib/db.ts` reporte maintenant sur la base existante les images, la cadence et la description d'un motif du seed qui a changé.

**Montage 2 compteurs 27C64** (Pharmacie de la Gare) : il n'affiche que des images de 256 ms. `adapterAuMontage` (`lib/croix.ts`) y convertit automatiquement une animation fluide en gardant une image sur 8. Les animations fluides du catalogue, gratuites ou débloquées, sont donc utilisables sur cette croix aussi, et la notice du zip indique ce qui est réellement écrit.

**Affichage web :**
- **`components/CroixLed.tsx`**
  - Rémanence : une LED qui s'éteint décroît en environ 40 ms, comme une vraie LED vue par l'œil. Le mouvement paraît continu, et une LED qui s'allume s'allume tout de suite. Cet effet est désactivé si le système demande de réduire les animations.
  - LED en relief (point chaud), dessinées une seule fois.
  - Fond (boîtier et LED éteintes) dessiné une seule fois par taille : chaque image ne redessine que les LED allumées.
- **`lib/apercu.ts`**
  - Les vignettes reçoivent toutes les images, sous une forme compacte : 64 caractères hexadécimaux par image au lieu d'environ 290.
  - Tailles de page : fiche « Nuit de garde » 744 → 194 Ko ; catalogue 1,18 Mo → 950 Ko, avec toutes les images au lieu d'une sur deux.

**Vérifications :**
- `tsc` sans erreur, toutes les pages répondent 200, captures relues.
- Plus aucun motif du catalogue à 256 ms.
- Zip de la Gare : 16 images de 256 ms ; une animation payante y est refusée (403).
- **Remarque :** les .BIN de `proteus/` contiennent la « Croix 3D pivotante » (ancienne version), publiée depuis l'application le 17/12 à 23 h 50, et non plus le spectacle. C'est pourquoi `verifier:27c512` signale des différences.

## 13. Typographie uniformisée

**Constat :** trois familles de polices se mélangeaient (Inter pour le texte, Space Grotesk pour les titres, JetBrains Mono en majuscules espacées pour les surtitres, chiffres et dates), avec 17 tailles de texte différentes.

**Correction :**
- **Une seule famille : Inter**, pour les titres, le texte, les chiffres et les étiquettes. Space Grotesk et JetBrains Mono ne sont plus chargées (`app/layout.tsx`).
- **Chiffres alignés** (`tabular-nums`) pour les durées, prix, compteurs et dates, au lieu de la police à chasse fixe.
- **Police à chasse fixe** (police système) uniquement pour les noms de fichiers et les chemins : `U3_HG.BIN`, `proteus/feu_pharmacie.pdsprj`, le code de paiement.
- **Une échelle de tailles unique**, documentée dans `globals.css` : 12 / 13 / 14 / 16 / 18 / 20 / 28 px, plus le titre de page (28 à 34 px) et le grand titre des pages publiques. Les graisses sont harmonisées en semi-gras pour les titres.
- **Surtitres et plaques des boîtiers** : texte normal en couleur d'accent, sans majuscules espacées. Les libellés des panneaux du Studio suivent la même règle, et la page Abonnement utilise le même titre de page que les autres.
- **Onglets du catalogue** : ils ne passent plus sur deux lignes sur mobile.

**Vérification :** `tsc` sans erreur ; captures relues (accueil, catalogue sur ordinateur et mobile, fiche, Ma croix, Studio).

**Remarque :** les .BIN de `proteus/` ont été réécrits par une publication depuis l'application le 18/12 à 00 h 05. Ils sont laissés hors des commits.

## 14. Studio de création : tout fonctionne, et on voit ce qu'on fait

**Problèmes constatés et causes :**

| Problème | Cause |
|---|---|
| « Les effets ne font rien » | Cliquer sur un effet ne faisait que le sélectionner : il fallait ensuite « Ajouter les images ». Sur une image vide, l'effet produisait des images vides. À 31 images/s, 12 images duraient 0,4 s. |
| « La lecture ne marche pas » | Avec une seule image, il n'y a rien à faire défiler, et aucun message ne le disait. |
| « Le texte ne s'affiche pas » | Le texte saisi ne se posait qu'en cliquant ensuite sur la grille, sans bouton ni aperçu. En police 5 × 7, un mot de plus de 2 ou 3 lettres dépassait de l'écran. |
| « La gomme efface trop » | Elle reprenait l'épaisseur et la symétrie du crayon, sans montrer les LED concernées. |
| « À quoi sert le crayon ? » | Il *inversait* les LED : repasser sur une LED allumée l'éteignait. |

**Corrections** (`components/Studio.tsx`, `lib/studio.ts`) :
- **Outils.** Ils sont nommés dans la barre : Dessiner, Gomme, Ligne, Rectangle, Ellipse, Remplir, Texte, Tampon. Une bande sous la barre rappelle l'outil actif et son usage. « Dessiner » allume toujours ; « Gomme » éteint toujours.
- **Empreinte au survol.** Ce que l'outil va toucher est dessiné avant le clic : taille, symétrie, texte, tampon. Pour la gomme, les LED concernées sont entourées en rouge.
- **Texte.**
  - Saisie, aperçu, puis « Poser au centre » (ou touche Entrée), ou un clic sur la grille.
  - Ajustement automatique : grandes lettres 5 × 7 si le texte tient sur une ligne, sinon petite police 3 × 5 sur deux lignes, avec les mots longs coupés en parts égales.
  - Au-delà, « Faire défiler ce texte » crée l'animation défilante. Elle est insérée après l'image courante : elle ne remplace plus tout.
- **Tampons.** Bouton « Poser au centre », en plus du clic sur la grille.
- **Effets.**
  - Aperçu animé avant de les ajouter, avec un message clair si l'image est vide.
  - La durée de l'effet est réglée en images et en secondes (0,8 s par défaut, quelle que soit la vitesse).
  - « Ajouter à l'animation et lire » insère les images puis lance la lecture. L'aperçu reste figé sur l'image de départ pendant la lecture.
- **Nouveautés.**
  - « Image depuis un fichier » : une photo ou un logo est réduit à 16 × 16, avec un seuil de lumière réglable et une option pour inverser. On peut remplacer l'image courante ou en créer une nouvelle.
  - « Rendre l'image symétrique maintenant ».
- **Lisibilité.**
  - Panneau des images plus large, textes en 13–14 px, vignettes plus grandes, mention « vide ».
  - Bouton « Lire / Pause » avec son libellé, messages qui disparaissent seuls.
  - L'état « ● non enregistré » est mis en évidence.
- **Nom.** L'entrée du menu s'appelle « Studio de création », pour tous les comptes, administrateur compris.
- **Modifications de l'administrateur.** Quand l'admin modifie dans le Studio une animation fournie avec le catalogue, elle est marquée (`editee`). La mise à jour du catalogue au démarrage ne l'écrase plus.

**Administration :** les statistiques tiennent dans une bande compacte, et le catalogue remonte en haut de la page.

**Vérification par un test d'interaction** (Chrome sans fenêtre, vrais clics et vraies touches) : 12 points sur 12 réussis, sans aucune erreur dans la console.
- Tampon : croix de 33 LED.
- Gomme : un clic éteint exactement 1 LED ; glissée sur une ligne, elle efface exactement cette ligne.
- Dessiner deux fois au même endroit : la LED reste allumée.
- Trait glissé : 16 LED.
- Texte « GARDE » posé.
- Aperçu de l'effet affiché, « Zoom avant » ajoute 25 images, et la lecture avance.
- « PHARMACIE DE GARDE » défilant ajouté.

## 15. Remise à plat, mise en ligne et rapport final (18/12/2026)

**Application O-Pharm.**
- **Base de données.** Une seule couche d'accès (`lib/db.ts`), asynchrone. Sans `DATABASE_URL`, elle utilise SQLite (`data/o-pharm.db`). Avec cette variable, elle utilise PostgreSQL Neon.
  - Remplissage par différence : l'empreinte MD5 des trames évite de renvoyer les motifs inchangés. Il prend 72 s sur Neon.
  - Le catalogue est gardé 60 s en mémoire.
- **Connexion.** Page plein écran sur une vraie photo de croix de pharmacie (Daniel Stockman, CC BY-SA 2.0, Wikimedia Commons ; crédit affiché). Formulaire à droite, sur un panneau translucide et flouté, sans arrondi.
- **Abonnement.** La confirmation d'un paiement est atomique et affiche un reçu. L'annulation d'un paiement en attente fonctionne.
- **Administration.** Un prix modifié rafraîchit le catalogue.
- **Proteus, deux chemins.**
  - « Publier dans Proteus » : en ligne, il passe par l'agent local `outils/agent_proteus.py`, lancé avec `outils\agent_proteus.cmd`, qui écoute sur 127.0.0.1:8765. L'agent écrit les 4 BIN et relance la simulation.
  - « Télécharger les fichiers .BIN (zip) ».

**Mise en ligne.**
- Vercel : https://o-pharm.vercel.app. Envoi par fichiers, car l'application GitHub de Vercel n'est pas installée.
- Render : https://o-pharm.onrender.com, redéployé automatiquement depuis `main`.
- Neon : projet `o-pharm`, Francfort.

**Vérifications.**
- Les 51 motifs encodés par l'application (TypeScript) et par `animations/moteur.py` donnent 204 fichiers identiques octet par octet.
- Les BIN actuellement dans `proteus/` (Nuit de garde) sont identiques à ceux de l'application.
- Une pharmacie en formule Gratuite reçoit un refus (403) sur un motif Premium et obtient le fichier (200) pour un motif gratuit.

**Rapport final.**
- Dossier `PrarmacieAngela/rapport_final_latex/`, compilé avec MiKTeX (`latexmk -pdf main.tex`) : 58 pages.
- Chapitre 2 réécrit pour le montage 27C512 + U7.
- Captures réelles dans `figures/final/`, diagrammes draw.io régénérés.
- Annexes : catalogue des 51 motifs, brochage, agent Proteus.


## 16. Niveaux de gris, 7 nouvelles animations et aperçu fidèle (branche `ameliorations-animations`)

### Niveaux de gris sans changer le circuit
- **Idée.** Une image dure 4 balayages (32 ms). Le moteur décide déjà, balayage par balayage, quelles LED
  s'allument. Une LED allumée pendant 1, 2, 3 ou 4 balayages sur 4 brille à 25, 50, 75 ou 100 % : c'est une
  modulation de largeur d'impulsion. On obtient 5 niveaux (0 à 4) sans toucher au schéma.
- **Répartition.** Niveau 1 : balayage 0 ; niveau 2 : balayages 0 et 2 ; niveau 3 : balayages 0, 1 et 2 ;
  niveau 4 : les 4. Le niveau 2 clignote donc à 62,5 Hz, le niveau 1 à 31 Hz.
- **Python (`animations/moteur.py`).** `niveaux()`, `balayage_pwm()` et `images_niveaux()`. Une fonction
  d'animation peut renvoyer des booléens (comme avant) ou des réels de 0 à 1. Les aperçus GIF et PNG montrent
  les niveaux.
- **Application (`lib/croix.ts`).** Une ligne de trame accepte `.`, `1`, `2`, `3`, `#`. L'encodeur applique la
  même répartition. Sur le montage 2 compteurs 27C64, qui ne distingue pas les balayages d'une image, une LED à
  50 % ou plus est allumée. Les vignettes (`lib/apercu.ts`) envoient ces animations sous la forme `g:` + un
  caractère par LED. Le Studio, qui dessine en noir et blanc, les ouvre avec les LED à 50 % ou plus allumées.
- **Non-régression.** Les 52 animations existantes donnent exactement les mêmes balayages avec l'ancien et le
  nouveau moteur, et les 51 motifs d'origine du catalogue sont inchangés.

### Aperçu fidèle (exigence ENF2)
- `components/CroixLed.tsx` ajoutait une rémanence de 40 ms que les .BIN ne contiennent pas : sur le site, les
  mouvements paraissaient plus doux que dans Proteus. Elle est retirée. Chaque image est montrée telle quelle,
  et une LED en gris est dessinée à 25, 50 ou 75 %.

### Sept nouvelles animations (`animations/scenes_nouvelles.py`), ajoutées au catalogue (58 motifs)

| Animation | Durée | Gris | Catégorie, formule |
|---|---|---|---|
| Croix qui respire en douceur : halo et reflet | 6,4 s | oui | Croix, gratuite |
| Tetris construit la croix | 5,6 s | non | Croix, gratuite |
| Sablier en croix : le sable remplit puis s'écoule | 6,1 s | paroi | Croix, Essentiel |
| Snake trace la croix, remplissage et fondu au noir | 4,3 s | oui | Croix, Essentiel |
| Double hélice d'ADN 3D, brin du fond plus sombre | 6,4 s | oui | 3D, Essentiel |
| Gélules qui fusionnent (métaballs, bords adoucis) | 6,4 s | oui | Santé, Essentiel |
| Croix devant les flammes (feu simulé) | 6,1 s | oui | Effets, Premium |

Les simulations (sable, flammes, Tetris, Snake) sont précalculées avec une graine fixe : le résultat est le même
à chaque génération. La boucle des flammes est raccordée par un fondu enchaîné. La mire `test-niveaux-de-gris`
(4 bandes à 25, 50, 75, 100 % et une croix qui passe par les 5 niveaux) sert à vérifier le rendu dans Proteus.

### Outils
- `python generer.py <animation> --cablage direct` : fichiers pour un montage refait avec le tutoriel
  (D0 → broche 1 partout). `--dossier` écrit ailleurs que dans `proteus/`, `--liste` affiche les animations.
- Vérification complète : `animations/verifier_catalogue.py` écrit les .BIN de référence de tout le catalogue à
  partir des images du seed, `npm run verifier:catalogue -- <dossier>` les compare à ceux de l'application.
  Résultat : **232 fichiers identiques** (58 motifs × 4 EPROM), niveaux de gris compris.
- Ancien montage (27C64) rangé dans `proteus/ancien_montage_27c64/`, avec un avertissement : son
  `generer_bins.py` écrivait des fichiers de 8 Ko à côté du projet actuel. `proteus/CABLAGE.md` décrit
  désormais le montage 27C512 + U7 (brochage du rapport final, annexe B).

### À vérifier
- **Rendu des gris dans Proteus.** Proteus redessine l'écran une vingtaine de fois par seconde : il peut montrer
  un scintillement au lieu d'un gris. Lancer `python generer.py test-niveaux-de-gris`, puis Stop et Play. Sur une
  vraie carte, la technique fonctionne dans tous les cas (c'est ainsi que les écrans LED font des nuances).
- **Seed en retard sur `scenes.py`.** La coupe d'Hygie (et donc le spectacle) a été modifiée dans `scenes.py`
  après le dernier export : réexporter donne 90 images différentes. Le seed a été laissé tel quel ; lancer
  `python exporter_catalogue.py` le remettra à jour quand la nouvelle version du serpent sera validée.
- `next build` n'a pas pu être lancé ici (pas d'accès à Google Fonts) ; `tsc --noEmit` ne signale aucune erreur.

## 17. Lettres folles, illustrations médicales, effets osés et couleurs des LED (branche `animations-couleurs`)

### Douze nouvelles animations (`animations/scenes_folles.py`), ajoutées au catalogue (70 motifs)

| Animation | Durée | Catégorie, formule |
|---|---|---|
| ANGELA : les lettres tremblent, sautent partout (gravité, rebonds, traînée) puis reviennent comme aimantées | 8,5 s | Texte, Essentiel |
| PHARMACIE en orbite 3D autour d'une croix (lettres du fond plus sombres) | 9,6 s | Texte, Premium |
| Stéthoscope : le pavillon bat, le son remonte les tubes jusqu'aux oreilles | 3,2 s | Santé, Essentiel |
| Thermomètre : le mercure monte, la fièvre fait clignoter le bulbe, puis redescend | 5,6 s | Santé, gratuite |
| Perfusion goutte à goutte : poche qui clapote, goutte, perle dans le tube | 3,2 s | Santé, Essentiel |
| Vaccin contre le virus : quatre anticorps en Y, le virus éclate, la croix pousse | 8,0 s | Santé, Premium |
| La croix et le trou noir : aspirée en spirale, disque qui tourne, recrachée | 8,0 s | Effets, Premium |
| Plasma de démo-scène et croix en creux | 6,4 s | Effets, Essentiel |
| Ronds dans l'eau : trois gouttes, ondes qui se croisent | 4,8 s | Effets, gratuite |
| Croix piratée (glitch) : lignes décalées, bruit, négatif, coupures | 6,4 s | Effets, Essentiel |
| Pong à la gélule (trajectoire périodique, boucle parfaite) | 7,7 s | Effets, Essentiel |
| Galaxie spirale à deux bras | 6,4 s | 3D, Essentiel |

Toutes bouclent sans saut et utilisent les niveaux de gris (sauf les lettres, en noir et blanc avec une traînée
en gris). Les 12 nouveaux motifs ont été ajoutés au seed sans réexporter les anciens.

### Couleurs des LED
- Les .BIN ne dépendent pas de la couleur : elle vient des matrices posées dans Proteus.
- Site : `lib/couleurLed.ts` (vert, rouge, bleu, orange, ou une couleur par matrice U3 rouge, U4 vert, U5 bleu,
  U6 orange), choix gardé dans le navigateur et partagé par tous les aperçus. `components/ChoixCouleur.tsx`
  (pastilles + rappel du composant Proteus) sous l'aperçu d'une animation, sur « Ma croix » et dans le Studio.
  `CroixLed` prend aussi une prop `couleur` pour imposer une teinte.
- Proteus : procédure dans `proteus/CABLAGE.md`, section « Changer la couleur des LED ».

### Vérifications
- `npm run verifier:catalogue` : 280 fichiers (70 motifs × 4 EPROM) identiques entre Python et l'application.
- `tsc --noEmit` sans erreur. `generer.py --dossier` crée maintenant le dossier s'il n'existe pas.
