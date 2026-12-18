/**
 * Compare, pour chaque motif du catalogue (montage 27C512), les 4 .BIN de l'application (lib/croix.ts, a partir de
 * seed/motifs.json) aux .BIN de reference du moteur Python (animations/verifier_catalogue.py).
 * Usage : npm run verifier:catalogue -- <dossier des references>
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aDesNiveaux, genererBinaires, QUADRANTS, type Trame } from "../lib/croix.ts";

const ref = process.argv[2];
if (!ref) throw new Error("indiquer le dossier des references (animations/verifier_catalogue.py)");
const seed = JSON.parse(readFileSync(join(import.meta.dirname, "..", "seed", "motifs.json"), "utf8")) as {
  slug: string;
  duree_image_ms: number;
  trames: Trame[];
}[];

let fichiers = 0;
const ecarts: string[] = [];
for (const m of seed) {
  if (!existsSync(join(ref, m.slug))) continue;
  const bins = genererBinaires(m.trames, "deux-compteurs-27c512", m.duree_image_ms);
  let diff = 0;
  for (const q of QUADRANTS) {
    const a = bins[q.fichier];
    const b = readFileSync(join(ref, m.slug, q.fichier));
    for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) diff++;
    fichiers++;
  }
  if (diff) ecarts.push(`${m.slug} (${diff} octets)`);
  console.log(`${m.slug.padEnd(40)} ${aDesNiveaux(m.trames) ? "gris " : "     "} ${diff ? `${diff} octets differents` : "identique"}`);
}
console.log(`\n${fichiers} fichiers compares, ${ecarts.length ? `ecarts : ${ecarts.join(", ")}` : "aucun ecart"}`);
process.exit(ecarts.length ? 1 : 0);
