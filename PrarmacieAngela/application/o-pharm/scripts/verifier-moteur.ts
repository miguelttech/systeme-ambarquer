/**
 * Verifie que lib/croix.ts produit exactement les memes octets que les generateurs Python deja valides
 * en simulation Proteus. Usage : node scripts/verifier-moteur.ts
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { genererBinaires, QUADRANTS, type Trame } from "../lib/croix.ts";
import { creerZip } from "../lib/zip.ts";

const RACINE = join(import.meta.dirname, "..", "..", "..");
const MOTIFS = join(RACINE, "Motifs");
const seed = JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "seed", "motifs.json"), "utf8")) as {
  numero: number;
  slug: string;
  trames: Trame[];
}[];

let ok = 0;
let ko = 0;
function comparer(etiquette: string, bins: Record<string, Uint8Array>, dossier: string) {
  for (const q of QUADRANTS) {
    const ref = readFileSync(join(dossier, q.fichier));
    const egal = Buffer.compare(Buffer.from(bins[q.fichier]), ref) === 0;
    if (egal) ok++;
    else {
      ko++;
      console.log(`ECART  ${etiquette}  ${q.fichier}`);
    }
  }
}

// 1 compteur : les 23 motifs
for (const m of seed) {
  const dossier = join(MOTIFS, `${String(m.numero).padStart(2, "0")}_${m.slug.replaceAll("-", "_")}`);
  if (!existsSync(dossier)) {
    console.log("dossier introuvable", dossier);
    ko++;
    continue;
  }
  comparer(`motif ${m.numero}`, genererBinaires(m.trames, "un-compteur"), dossier);
}

// 2 compteurs : la sequence des 23 motifs (512 trames) extraite de sequence_data.py
const src = readFileSync(join(MOTIFS, "sequence_data.py"), "utf8");
const bloc = src.slice(src.indexOf("TRAMES = ["));
const lignes = [...bloc.matchAll(/"([#.]{16})"/g)].map((r) => r[1]);
const sequence: Trame[] = [];
for (let i = 0; i < lignes.length; i += 16) sequence.push(lignes.slice(i, i + 16));
console.log("trames de la sequence :", sequence.length);
comparer("sequence 2 compteurs", genererBinaires(sequence, "deux-compteurs"), join(MOTIFS, "sequence_23_motifs"));

// zip : relu par Python plus bas (test manuel)
const zip = creerZip([{ nom: "test.txt", contenu: new TextEncoder().encode("bonjour") }]);
console.log("zip de test :", zip.length, "octets");

console.log(`\nfichiers identiques : ${ok}, ecarts : ${ko}`);
process.exit(ko ? 1 : 0);
