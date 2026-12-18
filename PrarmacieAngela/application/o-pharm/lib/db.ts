/**
 * Accès à la base de données, identique en local et en ligne.
 *
 * - En local (aucune variable DATABASE_URL) : SQLite, fichier data/o-pharm.db (module node:sqlite, sans dépendance).
 * - En ligne (DATABASE_URL = chaîne de connexion Neon) : PostgreSQL serverless.
 *
 * Toutes les requêtes de l'application sont écrites une seule fois, en SQL commun aux deux moteurs, avec des
 * paramètres « ? ». Les fonctions sont asynchrones (Postgres répond par le réseau).
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { neon } from "@neondatabase/serverless";
import { hacherMotDePasse } from "./motdepasse.ts";

export type Valeur = string | number | null;
type Ligne = Record<string, unknown>;

interface Moteur {
  postgres: boolean;
  tous(sql: string, params: Valeur[]): Promise<Ligne[]>;
  executer(sql: string, params: Valeur[]): Promise<{ changements: number; lignes: Ligne[] }>;
  script(sql: string): Promise<void>;
}

/* ------------------------------------------------------------------ moteurs */

function moteurSqlite(): Moteur {
  const dossier = join(process.cwd(), "data");
  mkdirSync(dossier, { recursive: true });
  const db = new DatabaseSync(join(dossier, "o-pharm.db"));
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  return {
    postgres: false,
    async tous(sql, params) {
      return db.prepare(sql).all(...params) as Ligne[];
    },
    async executer(sql, params) {
      const st = db.prepare(sql);
      if (/\bRETURNING\b/i.test(sql)) {
        const lignes = st.all(...params) as Ligne[];
        return { changements: lignes.length, lignes };
      }
      const r = st.run(...params);
      return { changements: Number(r.changes), lignes: [] };
    },
    async script(sql) {
      db.exec(sql);
    },
  };
}

/** « ? » -> $1, $2… (hors des chaînes entre apostrophes). */
function versPostgres(sql: string): string {
  let n = 0;
  let dansChaine = false;
  let out = "";
  for (const c of sql) {
    if (c === "'") dansChaine = !dansChaine;
    out += c === "?" && !dansChaine ? `$${++n}` : c;
  }
  return out;
}

function moteurPostgres(url: string): Moteur {
  const sql = neon(url, { fullResults: true });
  return {
    postgres: true,
    async tous(texte, params) {
      const r = await sql.query(versPostgres(texte), params);
      return r.rows as Ligne[];
    },
    async executer(texte, params) {
      const r = await sql.query(versPostgres(texte), params);
      return { changements: r.rowCount ?? 0, lignes: r.rows as Ligne[] };
    },
    async script(texte) {
      for (const instr of texte.split(";").map((s) => s.trim()).filter(Boolean)) await sql.query(instr);
    },
  };
}

/* ------------------------------------------------------------------ schéma */

const SCHEMA = `
CREATE TABLE IF NOT EXISTS pharmacies (
  id ID_AUTO,
  nom TEXT NOT NULL,
  ville TEXT NOT NULL DEFAULT '',
  telephone TEXT NOT NULL DEFAULT '',
  montage TEXT NOT NULL DEFAULT 'un-compteur',
  formule TEXT NOT NULL DEFAULT 'gratuite',
  abonnement_expire TEXT,
  garde INTEGER NOT NULL DEFAULT 0,
  garde_animation_id INTEGER,
  cree_le TEXT NOT NULL DEFAULT MAINTENANT
);
CREATE TABLE IF NOT EXISTS utilisateurs (
  id ID_AUTO,
  email TEXT NOT NULL UNIQUE,
  mot_de_passe TEXT NOT NULL,
  nom TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('gerant','employe','admin')),
  pharmacie_id INTEGER REFERENCES pharmacies(id),
  cree_le TEXT NOT NULL DEFAULT MAINTENANT
);
CREATE TABLE IF NOT EXISTS sessions (
  jeton TEXT PRIMARY KEY,
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  expire_le TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS animations (
  id ID_AUTO,
  slug TEXT NOT NULL UNIQUE,
  titre TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  categorie TEXT NOT NULL,
  formule TEXT NOT NULL DEFAULT 'gratuite',
  prix INTEGER NOT NULL DEFAULT 0,
  trames TEXT NOT NULL,
  nb_images INTEGER NOT NULL DEFAULT 0,
  duree_image_ms INTEGER NOT NULL DEFAULT 256,
  origine TEXT NOT NULL DEFAULT 'catalogue' CHECK (origine IN ('catalogue','creation')),
  pharmacie_id INTEGER REFERENCES pharmacies(id),
  popularite INTEGER NOT NULL DEFAULT 0,
  editee INTEGER NOT NULL DEFAULT 0,
  cree_le TEXT NOT NULL DEFAULT MAINTENANT
);
CREATE TABLE IF NOT EXISTS achats (
  pharmacie_id INTEGER NOT NULL REFERENCES pharmacies(id),
  animation_id INTEGER NOT NULL REFERENCES animations(id),
  montant INTEGER NOT NULL,
  moyen TEXT NOT NULL,
  achete_le TEXT NOT NULL DEFAULT MAINTENANT,
  PRIMARY KEY (pharmacie_id, animation_id)
);
CREATE TABLE IF NOT EXISTS favoris (
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  animation_id INTEGER NOT NULL REFERENCES animations(id) ON DELETE CASCADE,
  PRIMARY KEY (utilisateur_id, animation_id)
);
CREATE TABLE IF NOT EXISTS generations (
  id ID_AUTO,
  pharmacie_id INTEGER NOT NULL REFERENCES pharmacies(id),
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  animation_id INTEGER NOT NULL REFERENCES animations(id),
  montage TEXT NOT NULL,
  nb_trames INTEGER NOT NULL,
  statut TEXT NOT NULL DEFAULT 'telechargee' CHECK (statut IN ('telechargee','chargee')),
  via TEXT NOT NULL DEFAULT 'zip',
  cree_le TEXT NOT NULL DEFAULT MAINTENANT,
  chargee_le TEXT
);
CREATE TABLE IF NOT EXISTS paiements (
  id ID_AUTO,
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
  cree_le TEXT NOT NULL DEFAULT MAINTENANT,
  confirme_le TEXT
);
CREATE TABLE IF NOT EXISTS creneaux (
  id ID_AUTO,
  pharmacie_id INTEGER NOT NULL REFERENCES pharmacies(id),
  animation_id INTEGER NOT NULL REFERENCES animations(id) ON DELETE CASCADE,
  jours TEXT NOT NULL DEFAULT '1234567',
  debut TEXT NOT NULL,
  fin TEXT NOT NULL,
  cree_le TEXT NOT NULL DEFAULT MAINTENANT
);
`;

function schemaPour(postgres: boolean) {
  return postgres
    ? SCHEMA.replaceAll("ID_AUTO", "INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY").replaceAll(
        "MAINTENANT",
        "(to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'))",
      )
    : SCHEMA.replaceAll("ID_AUTO", "INTEGER PRIMARY KEY").replaceAll("MAINTENANT", "(datetime('now'))");
}

/** Bases SQLite créées par les versions précédentes : colonnes ajoutées après coup. */
async function migrerSqlite(m: Moteur) {
  const colonnes = async (t: string) => (await m.tous(`PRAGMA table_info(${t})`, [])).map((c) => String(c.name));
  const p = await colonnes("pharmacies");
  if (!p.includes("garde")) await m.script("ALTER TABLE pharmacies ADD COLUMN garde INTEGER NOT NULL DEFAULT 0");
  if (!p.includes("garde_animation_id")) await m.script("ALTER TABLE pharmacies ADD COLUMN garde_animation_id INTEGER");
  const a = await colonnes("animations");
  if (!a.includes("duree_image_ms")) await m.script("ALTER TABLE animations ADD COLUMN duree_image_ms INTEGER NOT NULL DEFAULT 256");
  if (!a.includes("editee")) await m.script("ALTER TABLE animations ADD COLUMN editee INTEGER NOT NULL DEFAULT 0");
  if (!a.includes("nb_images")) {
    await m.script("ALTER TABLE animations ADD COLUMN nb_images INTEGER NOT NULL DEFAULT 0");
    await m.script("UPDATE animations SET nb_images = json_array_length(trames)");
  }
  const g = await colonnes("generations");
  if (!g.includes("via")) await m.script("ALTER TABLE generations ADD COLUMN via TEXT NOT NULL DEFAULT 'zip'");
}

/* ------------------------------------------------------------------ données de départ */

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

/** Date au format de la base (UTC, « AAAA-MM-JJ HH:MM:SS »), décalée de `jours`. */
export function horodatage(jours = 0): string {
  return new Date(Date.now() + jours * 86400e3).toISOString().slice(0, 19).replace("T", " ");
}

/** Catalogue (seed/motifs.json) et comptes de démonstration. Sans effet sur ce qui existe déjà. */
export async function remplir(m: Moteur) {
  const graines = JSON.parse(readFileSync(join(process.cwd(), "seed", "motifs.json"), "utf8")) as Graine[];
  // état actuel du catalogue : on n'envoie à la base que les motifs nouveaux ou modifiés (les images pèsent 3,7 Mo)
  const empreinte = (t: string) => createHash("md5").update(t).digest("hex");
  const existants = new Map(
    (await m.tous(
      m.postgres
        ? "SELECT slug, editee, categorie, description, duree_image_ms, md5(trames) AS h FROM animations WHERE origine = 'catalogue'"
        : "SELECT slug, editee, categorie, description, duree_image_ms, trames AS h FROM animations WHERE origine = 'catalogue'",
      [],
    )).map((l) => [String(l.slug), { ...l, h: m.postgres ? String(l.h) : empreinte(String(l.h)) } as Ligne]),
  );
  for (const g of graines) {
    const trames = JSON.stringify(g.trames);
    const duree = g.duree_image_ms ?? 256;
    const e = existants.get(g.slug);
    if (e) {
      // un motif du seed modifié est reporté, sauf s'il a été retouché dans le Studio par l'administration
      const change = e.categorie !== g.categorie || e.description !== g.description ||
        Number(e.duree_image_ms) !== duree || e.h !== empreinte(trames);
      if (Number(e.editee) === 0 && change)
        await m.executer(
          "UPDATE animations SET categorie = ?, description = ?, trames = ?, nb_images = ?, duree_image_ms = ? WHERE slug = ?",
          [g.categorie, g.description, trames, g.trames.length, duree, g.slug],
        );
      continue;
    }
    // popularité et date de démonstration : les derniers motifs sont les « nouveautés »
    await m.executer(
      `INSERT INTO animations (slug, titre, description, categorie, formule, prix, trames, nb_images, duree_image_ms,
         popularite, cree_le)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (slug) DO NOTHING`,
      [g.slug, g.titre, g.description, g.categorie, g.formule, g.prix, trames, g.trames.length, duree,
        Math.max(5, 100 - g.numero * 3), horodatage(-Math.max(0, 26 - g.numero) * 4)],
    );
  }

  const [{ n }] = await m.tous("SELECT CAST(COUNT(*) AS INTEGER) AS n FROM utilisateurs", []);
  if (Number(n) > 0) return;
  const pharmacie = async (...v: Valeur[]) =>
    Number((await m.executer(
      "INSERT INTO pharmacies (nom, ville, telephone, montage, formule, abonnement_expire) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
      v,
    )).lignes[0].id);
  const p1 = await pharmacie("Pharmacie Angela", "Yaoundé", "+237 6 90 00 00 01", "deux-compteurs-27c512", "premium",
    horodatage(30).slice(0, 10));
  const p2 = await pharmacie("Pharmacie de la Gare", "Yaoundé", "+237 6 90 00 00 02", "deux-compteurs", "gratuite", null);
  const mdp = hacherMotDePasse("demo1234");
  for (const [email, nom, role, p] of [
    ["gerant@o-pharm.cm", "Aïcha Mbarga", "gerant", p1],
    ["employe@o-pharm.cm", "Paul Essomba", "employe", p1],
    ["gare@o-pharm.cm", "Brice Nkoulou", "gerant", p2],
    ["admin@o-pharm.cm", "Administrateur Pharmacie Angela", "admin", null],
  ] as const)
    await m.executer("INSERT INTO utilisateurs (email, mot_de_passe, nom, role, pharmacie_id) VALUES (?, ?, ?, ?, ?)",
      [email, mdp, nom, role, p]);
}

/** Crée les tables. En local, met aussi à jour le catalogue à chaque démarrage. En ligne, seulement si la base est vide. */
export async function initialiser(m: Moteur, forcerCatalogue = false) {
  if (m.postgres) {
    const [r] = await m.tous("SELECT to_regclass('public.animations') IS NOT NULL AS existe", []);
    if (r.existe && !forcerCatalogue) return;
    await m.script(schemaPour(true));
    await remplir(m);
    return;
  }
  await m.script(schemaPour(false));
  await migrerSqlite(m);
  await remplir(m);
}

/* ------------------------------------------------------------------ accès */

const g = globalThis as unknown as { __opharm?: { moteur: Moteur; pret: Promise<void> } };

export function moteur(): Moteur {
  if (!g.__opharm) {
    const url = process.env.DATABASE_URL;
    const m = url ? moteurPostgres(url) : moteurSqlite();
    g.__opharm = { moteur: m, pret: initialiser(m) };
  }
  return g.__opharm.moteur;
}

async function pret(): Promise<Moteur> {
  const m = moteur();
  await g.__opharm!.pret;
  return m;
}

/** Toutes les lignes. */
export async function tous<T = Ligne>(sql: string, ...params: Valeur[]): Promise<T[]> {
  return (await (await pret()).tous(sql, params)) as T[];
}

/** La première ligne, ou undefined. */
export async function un<T = Ligne>(sql: string, ...params: Valeur[]): Promise<T | undefined> {
  return (await tous<T>(sql, ...params))[0];
}

/** Un nombre (requête « SELECT … AS n »). */
export async function nombre(sql: string, ...params: Valeur[]): Promise<number> {
  const l = await un<{ n: unknown }>(sql, ...params);
  return Number(l?.n ?? 0);
}

/** INSERT / UPDATE / DELETE : nombre de lignes touchées. */
export async function executer(sql: string, ...params: Valeur[]): Promise<number> {
  return (await (await pret()).executer(sql, params)).changements;
}

/** INSERT … : identifiant de la ligne créée. */
export async function inserer(sql: string, ...params: Valeur[]): Promise<number> {
  const r = await (await pret()).executer(`${sql} RETURNING id`, params);
  return Number(r.lignes[0]?.id ?? 0);
}

/** Recherche sans tenir compte des majuscules, identique sur les deux moteurs. */
export const contient = (colonne: string) => `LOWER(${colonne}) LIKE LOWER(?)`;
