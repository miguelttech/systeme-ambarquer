/**
 * Verifie que lib/croix.ts (montage 27C512) produit exactement les octets des .BIN Python du spectacle,
 * ceux qui sont valides en simulation Proteus (proteus/U3_HG.BIN ... U6_BD.BIN, ecrits par
 * animations/generer.py spectacle-pharmacie-angela).
 * Usage : npm run verifier:27c512
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { genererBinaires, QUADRANTS, type Trame } from "../lib/croix.ts";

const ICI = import.meta.dirname;
const PROTEUS = join(ICI, "..", "..", "..", "..", "proteus");
const seed = JSON.parse(readFileSync(join(ICI, "..", "..", "seed", "motifs.json"), "utf8")) as {
  slug: string;
  duree_image_ms: number;
  trames: Trame[];
}[];
const spectacle = seed.find((m) => m.slug === "angela-spectacle-pharmacie-angela");
if (!spectacle) throw new Error("spectacle absent du seed (lancer animations/exporter_catalogue.py)");

const bins = genererBinaires(spectacle.trames, "deux-compteurs-27c512", spectacle.duree_image_ms);
let ecarts = 0;
for (const q of QUADRANTS) {
  const ref = readFileSync(join(PROTEUS, q.fichier));
  const a = bins[q.fichier];
  let diff = 0;
  for (let i = 0; i < Math.max(a.length, ref.length); i++) if (a[i] !== ref[i]) diff++;
  console.log(`${q.fichier} : ${a.length} octets, ${diff === 0 ? "identique" : `${diff} octets differents`}`);
  ecarts += diff;
}
process.exit(ecarts ? 1 : 0);
