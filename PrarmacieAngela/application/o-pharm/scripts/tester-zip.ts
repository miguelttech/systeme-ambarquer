import { writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { genererBinaires, notice } from "../lib/croix.ts";
import { creerZip } from "../lib/zip.ts";
const seed = JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "seed", "motifs.json"), "utf8"));
const b = genererBinaires(seed[5].trames, "un-compteur");
const z = creerZip([...Object.entries(b).map(([nom, contenu]) => ({ nom, contenu })),
  { nom: "LISEZMOI.txt", contenu: new TextEncoder().encode(notice(seed[5].titre, 16, "un-compteur")) }]);
writeFileSync(process.argv[2], z);
