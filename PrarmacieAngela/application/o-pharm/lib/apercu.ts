/**
 * Aperçus des vignettes (cartes du catalogue, tableau d'administration).
 *
 * Toutes les images sont envoyées (le mouvement garde ses 31 images/s), mais sous une forme compacte :
 * une image 16 x 16 = 16 lignes de 4 chiffres hexadécimaux = 64 caractères, au lieu d'environ 290 en JSON.
 * Le spectacle de 65 s (2 048 images) tient ainsi en 128 Ko.
 * Une animation en niveaux de gris est envoyée avec le préfixe « g: », un caractère par LED (. 1 2 3 #).
 */
export type Trames = string[][];

export function compacter(trames: Trames): string {
  if (trames.some((t) => t.some((l) => /[123]/.test(l)))) return "g:" + trames.map((t) => t.join("")).join("");
  let s = "";
  for (const t of trames)
    for (const ligne of t) {
      let v = 0;
      for (let x = 0; x < 16; x++) if (ligne[x] === "#") v |= 1 << (15 - x);
      s += v.toString(16).padStart(4, "0");
    }
  return s;
}

export function decompacter(code: string): Trames {
  const out: Trames = [];
  if (code.startsWith("g:")) {
    for (let i = 2; i + 256 <= code.length; i += 256)
      out.push(Array.from({ length: 16 }, (_, y) => code.slice(i + y * 16, i + y * 16 + 16)));
    return out;
  }
  for (let i = 0; i + 64 <= code.length; i += 64) {
    const t: string[] = [];
    for (let y = 0; y < 16; y++) {
      const v = parseInt(code.slice(i + y * 4, i + y * 4 + 4), 16);
      let ligne = "";
      for (let x = 0; x < 16; x++) ligne += v & (1 << (15 - x)) ? "#" : ".";
      t.push(ligne);
    }
    out.push(t);
  }
  return out;
}

/** Props d'un écran LED de vignette : toutes les images, en code compact (le paramètre ignoré reste accepté). */
export function apercuLeger(trames: Trames, dureeMs: number, _max?: number): { trames: string; dureeMs: number } {
  return { trames: compacter(trames), dureeMs };
}
