/**
 * Base de donnees SQLite locale (module node:sqlite de Node 25, aucune dependance).
 * Fichier : data/o-pharm.db, cree et rempli automatiquement au premier lancement.
 */
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { hacherMotDePasse } from "./motdepasse";

const DOSSIER = join(process.cwd(), "data");
const CHEMIN = join(DOSSIER, "o-pharm.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS pharmacies (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  ville TEXT NOT NULL DEFAULT '',
  telephone TEXT NOT NULL DEFAULT '',
  montage TEXT NOT NULL DEFAULT 'un-compteur',
  formule TEXT NOT NULL DEFAULT 'gratuite',
  abonnement_expire TEXT,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS utilisateurs (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  mot_de_passe TEXT NOT NULL,
  nom TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('gerant','employe','admin')),
  pharmacie_id INTEGER REFERENCES pharmacies(id),
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  jeton TEXT PRIMARY KEY,
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  expire_le TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS animations (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  titre TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  categorie TEXT NOT NULL,
  formule TEXT NOT NULL DEFAULT 'gratuite',
  prix INTEGER NOT NULL DEFAULT 0,
  trames TEXT NOT NULL,
  origine TEXT NOT NULL DEFAULT 'catalogue' CHECK (origine IN ('catalogue','creation')),
  pharmacie_id INTEGER REFERENCES pharmacies(id),
  popularite INTEGER NOT NULL DEFAULT 0,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS achats (
  pharmacie_id INTEGER NOT NULL REFERENCES pharmacies(id),
  animation_id INTEGER NOT NULL REFERENCES animations(id),
  montant INTEGER NOT NULL,
  moyen TEXT NOT NULL,
  achete_le TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (pharmacie_id, animation_id)
);
CREATE TABLE IF NOT EXISTS favoris (
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  animation_id INTEGER NOT NULL REFERENCES animations(id) ON DELETE CASCADE,
  PRIMARY KEY (utilisateur_id, animation_id)
);
CREATE TABLE IF NOT EXISTS generations (
  id INTEGER PRIMARY KEY,
  pharmacie_id INTEGER NOT NULL REFERENCES pharmacies(id),
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  animation_id INTEGER NOT NULL REFERENCES animations(id),
  montage TEXT NOT NULL,
  nb_trames INTEGER NOT NULL,
  statut TEXT NOT NULL DEFAULT 'telechargee' CHECK (statut IN ('telechargee','chargee')),
  cree_le TEXT NOT NULL DEFAULT (datetime('now')),
  chargee_le TEXT
);
CREATE TABLE IF NOT EXISTS paiements (
  id INTEGER PRIMARY KEY,
  pharmacie_id INTEGER NOT NULL REFERENCES pharmacies(id),
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  objet TEXT NOT NULL CHECK (objet IN ('abonnement','animation')),
  formule TEXT,
  periode TEXT,
  animation_id INTEGER REFERENCES animations(id),
  montant INTEGER NOT NULL,
  moyen TEXT NOT NULL CHECK (moyen IN ('momo','orange','carte')),
  numero TEXT,
  code TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','confirme','annule')),
  cree_le TEXT NOT NULL DEFAULT (datetime('now')),
  confirme_le TEXT
);
CREATE TABLE IF NOT EXISTS creneaux (
  id INTEGER PRIMARY KEY,
  pharmacie_id INTEGER NOT NULL REFERENCES pharmacies(id),
  animation_id INTEGER NOT NULL REFERENCES animations(id) ON DELETE CASCADE,
  jours TEXT NOT NULL DEFAULT '1234567',
  debut TEXT NOT NULL,
  fin TEXT NOT NULL,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

/** Colonnes ajoutees apres coup : ajoutees aux bases existantes si elles manquent. */
function migrer(db: DatabaseSync) {
  const cols = (db.prepare("PRAGMA table_info(pharmacies)").all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes("garde")) db.exec("ALTER TABLE pharmacies ADD COLUMN garde INTEGER NOT NULL DEFAULT 0");
  if (!cols.includes("garde_animation_id"))
    db.exec("ALTER TABLE pharmacies ADD COLUMN garde_animation_id INTEGER REFERENCES animations(id)");
  // duree d'affichage de chaque image : 256 ms (motifs d'origine) ou 32 ms (animations fluides, 31 images/s)
  const colsA = (db.prepare("PRAGMA table_info(animations)").all() as { name: string }[]).map((c) => c.name);
  if (!colsA.includes("duree_image_ms"))
    db.exec("ALTER TABLE animations ADD COLUMN duree_image_ms INTEGER NOT NULL DEFAULT 256");
  // generations : fichiers telecharges en zip, ou publies directement dans le projet Proteus
  // 1 : l'administration a modifie l'animation dans le Studio ; le seed ne l'ecrase plus au demarrage
  if (!colsA.includes("editee")) db.exec("ALTER TABLE animations ADD COLUMN editee INTEGER NOT NULL DEFAULT 0");
  const colsG = (db.prepare("PRAGMA table_info(generations)").all() as { name: string }[]).map((c) => c.name);
  if (!colsG.includes("via")) db.exec("ALTER TABLE generations ADD COLUMN via TEXT NOT NULL DEFAULT 'zip'");
}

type Graine = {
  slug: string;
  numero: number;
  titre: string;
  description: string;
  categorie: string;
  formule: string;
  prix: number;
  duree_image_ms?: number;
  trames: string[][];
};

function remplir(db: DatabaseSync) {
  // les motifs du catalogue absents de la base sont ajoutes a chaque demarrage (nouveaux motifs du seed)
  const graines = JSON.parse(
    readFileSync(join(process.cwd(), "..", "seed", "motifs.json"), "utf8"),
  ) as Graine[];
  const ins = db.prepare(
    `INSERT OR IGNORE INTO animations (slug, titre, description, categorie, formule, prix, trames, duree_image_ms,
       popularite, cree_le)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`,
  );
  // un motif du seed modifie (categorie, images, description) est reporte sur la base existante
  const maj = db.prepare(
    `UPDATE animations SET categorie = ?, description = ?, trames = ?, duree_image_ms = ?
     WHERE slug = ? AND origine = 'catalogue' AND editee = 0 AND (categorie <> ? OR description <> ? OR duree_image_ms <> ? OR trames <> ?)`,
  );
  for (const g of graines) {
    const trames = JSON.stringify(g.trames);
    const duree = g.duree_image_ms ?? 256;
    maj.run(g.categorie, g.description, trames, duree, g.slug, g.categorie, g.description, duree, trames);
    // popularite et date de demonstration : les derniers motifs sont les "nouveautes"
    ins.run(g.slug, g.titre, g.description, g.categorie, g.formule, g.prix, JSON.stringify(g.trames),
      g.duree_image_ms ?? 256, Math.max(5, 100 - g.numero * 3), `-${Math.max(0, 26 - g.numero) * 4} days`);
  }

  // comptes de demonstration : seulement dans une base neuve (identifiants dans COMPTES_TEST.md)
  const nbUtil = db.prepare("SELECT COUNT(*) AS n FROM utilisateurs").get() as { n: number };
  if (nbUtil.n > 0) return;

  const pharma = db.prepare(
    "INSERT INTO pharmacies (nom, ville, telephone, montage, formule, abonnement_expire) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const p1 = pharma.run("Pharmacie Angela", "Yaoundé", "+237 6 90 00 00 01", "deux-compteurs-27c512", "premium",
    new Date(Date.now() + 30 * 86400e3).toISOString().slice(0, 10)).lastInsertRowid;
  const p2 = pharma.run("Pharmacie de la Gare", "Yaoundé", "+237 6 90 00 00 02", "deux-compteurs", "gratuite", null)
    .lastInsertRowid;
  const user = db.prepare(
    "INSERT INTO utilisateurs (email, mot_de_passe, nom, role, pharmacie_id) VALUES (?, ?, ?, ?, ?)",
  );
  const mdp = hacherMotDePasse("demo1234");
  user.run("gerant@o-pharm.cm", mdp, "Aïcha Mbarga", "gerant", p1);
  user.run("employe@o-pharm.cm", mdp, "Paul Essomba", "employe", p1);
  user.run("gare@o-pharm.cm", mdp, "Brice Nkoulou", "gerant", p2);
  user.run("admin@o-pharm.cm", mdp, "Administrateur O-Pharm", "admin", null);
}

function ouvrir(): DatabaseSync {
  mkdirSync(DOSSIER, { recursive: true });
  const db = new DatabaseSync(CHEMIN);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  db.exec(SCHEMA);
  migrer(db);
  remplir(db);
  return db;
}

// une seule connexion, conservee entre les rechargements a chaud du serveur de developpement
const g = globalThis as unknown as { __opharmDb?: DatabaseSync };
export const db: DatabaseSync = g.__opharmDb ?? (g.__opharmDb = ouvrir());
