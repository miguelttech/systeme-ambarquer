/**
 * Prépare la base de données en ligne (Neon) : tables, catalogue (seed/motifs.json) et comptes de démonstration.
 * Sans effet sur ce qui existe déjà (catalogue mis à jour, comptes créés seulement si la base est vide).
 *
 *   DATABASE_URL=postgres://… npm run init-db
 */
import { initialiser, moteur, nombre } from "../lib/db.ts";

if (!process.env.DATABASE_URL) console.log("DATABASE_URL absente : base SQLite locale (data/o-pharm.db).");
await initialiser(moteur(), true);
console.log(
  `Base prête : ${await nombre("SELECT COUNT(*) AS n FROM animations")} animations, ` +
    `${await nombre("SELECT COUNT(*) AS n FROM utilisateurs")} utilisateurs, ` +
    `${await nombre("SELECT COUNT(*) AS n FROM pharmacies")} pharmacies.`,
);
