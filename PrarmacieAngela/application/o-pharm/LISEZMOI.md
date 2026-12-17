# O-Pharm — application web (monolithe Next.js)

Choisir, prévisualiser et télécharger les fichiers `.BIN` des 4 EPROM de l'écran LED 16 × 16 du feu de pharmacie.
L'application ne touche pas à Proteus : vous chargez vous-même les fichiers dans les EPROM.

## Lancer

```
cd application/o-pharm
npm install          # une seule fois
npm run dev          # puis ouvrir http://localhost:3000
```

Au premier lancement, la base `data/o-pharm.db` est créée et remplie avec les 26 motifs de `../seed/motifs.json`
et des comptes de démonstration. **Les identifiants de test sont dans [`COMPTES_TEST.md`](COMPTES_TEST.md)**
(ils ne sont plus affichés sur les formulaires). Les nouveaux motifs du seed sont ajoutés automatiquement à une base existante.

Pour repartir de zéro : arrêter le serveur et supprimer le dossier `data/`.

## Vérifier le moteur des .BIN

```
npm run verifier
```
Compare octet par octet les `.BIN` générés par `lib/croix.ts` avec ceux des scripts Python déjà validés en
simulation Proteus (23 motifs en 1 compteur + séquence de 512 images en 2 compteurs).

Montage « Pharmacie Angela » (2 compteurs, 4 × 27C512, 31 images/s) :
```
npm run verifier:27c512
```
Compare les `.BIN` générés par `lib/croix.ts` pour le spectacle de 65 s avec ceux validés dans Proteus
(`../../../proteus/U*.BIN`). Les animations « angela-* » viennent de `../../../animations/exporter_catalogue.py`.

> Node 22 suffit (avec `--experimental-strip-types` pour les scripts). Si le disque C: est plein, lancez
> `npm install --cache <dossier sur D:>`.

## Organisation (monolithe)

| Dossier | Rôle |
|---|---|
| `app/` | pages (routeur App de Next.js), actions serveur (`app/actions`), route de téléchargement (`app/api/binaires/[slug]`) |
| `components/` | interface : `CroixLed` (écran LED animé), navigation, cartes, suivi du déploiement |
| `lib/croix.ts` | moteur : validation matérielle et génération des 4 `.BIN` (1 ou 2 compteurs, câblage groupe) |
| `lib/zip.ts` | création du zip téléchargé (sans dépendance) |
| `lib/db.ts` | base SQLite (`node:sqlite`, intégré à Node 25) et données de démonstration |
| `lib/auth.ts`, `lib/motdepasse.ts` | sessions par cookie, mots de passe hachés (scrypt) |
| `lib/catalogue.ts` | catalogue, formules, droits d'accès (RG1) |
| `scripts/` | vérifications hors application |

## État

Fait : connexion / inscription (e-mail + mot de passe), rôles, tableau de bord, catalogue (recherche, catégories,
favoris, tri), aperçu (nuit / jour / avant-après), « Appliquer à ma croix » (droits, compatibilité, génération,
téléchargement du zip, confirmation du chargement), Ma croix (montage, historique).

À venir : Studio, Programmation, Boutique et paiement simulé, Paramètres (équipe), Administration.
