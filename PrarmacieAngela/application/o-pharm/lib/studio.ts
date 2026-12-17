/**
 * Outils du Studio : dessin (ligne, rectangle, ellipse, remplissage, texte, tampons), symétries,
 * transformations d'image et effets qui génèrent des suites d'images.
 * Une image (Trame) = 16 chaînes de 16 caractères, '#' allumée, '.' éteinte.
 */
import type { Trame } from "./croix";
import { colonnesDuTexte } from "./police";

export const N = 16;
export type Point = [number, number];
export const VIDE: Trame = Array(N).fill(".".repeat(N));

const dedans = (x: number, y: number) => x >= 0 && x < N && y >= 0 && y < N;
export const allumee = (t: Trame, x: number, y: number) => t[y]?.[x] === "#";

export function versGrille(t: Trame): boolean[][] {
  return t.map((l) => [...l].map((c) => c === "#"));
}
export function depuisGrille(g: boolean[][]): Trame {
  return g.map((l) => l.map((v) => (v ? "#" : ".")).join(""));
}
export function depuisFonction(f: (x: number, y: number) => boolean): Trame {
  return Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (f(x, y) ? "#" : ".")).join(""));
}

/** Allume (ou éteint) une liste de points. */
export function poser(t: Trame, pts: Point[], on: boolean): Trame {
  const g = versGrille(t);
  for (const [x, y] of pts) if (dedans(x, y)) g[y][x] = on;
  return depuisGrille(g);
}

// ------------------------------------------------------------------------------------------ formes
export function ligne(x0: number, y0: number, x1: number, y1: number): Point[] {
  const pts: Point[] = [];
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return pts;
}

export function rectangle(x0: number, y0: number, x1: number, y1: number, plein: boolean): Point[] {
  const [a, b, c, d] = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
  const pts: Point[] = [];
  for (let y = b; y <= d; y++)
    for (let x = a; x <= c; x++) if (plein || x === a || x === c || y === b || y === d) pts.push([x, y]);
  return pts;
}

export function ellipse(x0: number, y0: number, x1: number, y1: number, plein: boolean): Point[] {
  const [a, b, c, d] = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
  const cx = (a + c) / 2, cy = (b + d) / 2, rx = (c - a) / 2 + 0.5, ry = (d - b) / 2 + 0.5;
  const dans = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  const pts: Point[] = [];
  for (let y = b; y <= d; y++)
    for (let x = a; x <= c; x++)
      if (dans(x, y) && (plein || !dans(x - 1, y) || !dans(x + 1, y) || !dans(x, y - 1) || !dans(x, y + 1))) pts.push([x, y]);
  return pts;
}

/** Pot de peinture : la zone de même état que la LED touchée prend l'état inverse. */
export function remplir(t: Trame, x: number, y: number): Trame {
  if (!dedans(x, y)) return t;
  const g = versGrille(t);
  const cible = g[y][x];
  const pile: Point[] = [[x, y]];
  while (pile.length) {
    const [px, py] = pile.pop()!;
    if (!dedans(px, py) || g[py][px] !== cible) continue;
    g[py][px] = !cible;
    pile.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
  }
  return depuisGrille(g);
}

/** Épaisseur du pinceau : chaque point devient un carré de taille × taille. */
export function epaissir(pts: Point[], taille: number): Point[] {
  if (taille <= 1) return pts;
  const out: Point[] = [];
  const d0 = -Math.floor((taille - 1) / 2);
  for (const [x, y] of pts) for (let j = 0; j < taille; j++) for (let i = 0; i < taille; i++) out.push([x + d0 + i, y + d0 + j]);
  return out;
}

export type Symetrie = "aucune" | "verticale" | "horizontale" | "quatre";
export function symetriser(pts: Point[], s: Symetrie): Point[] {
  if (s === "aucune") return pts;
  const out = [...pts];
  for (const [x, y] of pts) {
    if (s === "verticale" || s === "quatre") out.push([N - 1 - x, y]);
    if (s === "horizontale" || s === "quatre") out.push([x, N - 1 - y]);
    if (s === "quatre") out.push([N - 1 - x, N - 1 - y]);
  }
  return out;
}

/** Texte 5 × 7 posé avec son coin haut-gauche en (x, y). */
export function pointsTexte(texte: string, x: number, y: number): Point[] {
  const cols = colonnesDuTexte(texte);
  const pts: Point[] = [];
  cols.forEach((c, i) => {
    for (let b = 0; b < 7; b++) if ((c >> b) & 1) pts.push([x + i, y + b]);
  });
  return pts;
}

// ------------------------------------------------------------------------------------------ tampons
const motif = (lignes: string[]) => lignes;
export const TAMPONS: Record<string, { nom: string; motif: string[] }> = {
  croix: { nom: "Croix", motif: motif(["..###..", "..###..", "#######", "#######", "#######", "..###..", "..###.."]) },
  grandeCroix: {
    nom: "Grande croix",
    motif: motif([
      "....####....", "....####....", "....####....", "....####....", "############", "############",
      "############", "############", "....####....", "....####....", "....####....", "....####....",
    ]),
  },
  coeur: { nom: "Cœur", motif: motif([".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."]) },
  etoile: { nom: "Étoile", motif: motif(["..#..", "..#..", "#####", ".###.", ".#.#."]) },
  gelule: { nom: "Gélule", motif: motif([".######.", "####...#", "####...#", ".######."]) },
  lune: { nom: "Lune", motif: motif([".###.", "##...", "#....", "##...", ".###."]) },
  fleche: { nom: "Flèche", motif: motif(["...#...", "..###..", ".#####.", "#######", "..###..", "..###..", "..###.."]) },
};
export function pointsTampon(id: string, cx: number, cy: number): Point[] {
  const m = TAMPONS[id]?.motif ?? [];
  const h = m.length, w = m[0]?.length ?? 0;
  const pts: Point[] = [];
  m.forEach((l, j) => [...l].forEach((c, i) => c === "#" && pts.push([cx - Math.floor(w / 2) + i, cy - Math.floor(h / 2) + j])));
  return pts;
}

// ------------------------------------------------------------------------------------------ transformations
export const decaler = (t: Trame, dx: number, dy: number): Trame =>
  depuisFonction((x, y) => allumee(t, (x - dx + N) % N, (y - dy + N) % N));
export const miroirH = (t: Trame): Trame => t.map((l) => [...l].reverse().join(""));
export const miroirV = (t: Trame): Trame => [...t].reverse();
export const negatif = (t: Trame): Trame => t.map((l) => [...l].map((c) => (c === "#" ? "." : "#")).join(""));
export const tourner90 = (t: Trame, horaire: boolean): Trame =>
  depuisFonction((x, y) => (horaire ? allumee(t, y, N - 1 - x) : allumee(t, N - 1 - y, x)));

/** Rotation et zoom autour du centre (plus proche voisin). */
export function transformer(t: Trame, angle: number, echelle = 1): Trame {
  const c = (N - 1) / 2, cos = Math.cos(angle), sin = Math.sin(angle);
  return depuisFonction((x, y) => {
    if (echelle < 0.02) return false;
    const u = ((x - c) * cos + (y - c) * sin) / echelle + c;
    const v = (-(x - c) * sin + (y - c) * cos) / echelle + c;
    return allumee(t, Math.round(u), Math.round(v));
  });
}

// ------------------------------------------------------------------------------------------ effets (suites d'images)
function ordreAleatoire(graine: number): number[] {
  const o = Array.from({ length: N * N }, (_, i) => i);
  let s = graine;
  for (let i = o.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}

export type Effet = { id: string; nom: string; description: string; images: boolean; suivante?: boolean };
export const EFFETS: Effet[] = [
  { id: "apparition", nom: "Apparition", description: "Les LED de l'image s'allument une à une.", images: true },
  { id: "dissolution", nom: "Dissolution", description: "L'image s'éteint en poussière.", images: true },
  { id: "balayage", nom: "Balayage", description: "L'image se dévoile de gauche à droite.", images: true },
  { id: "zoom", nom: "Zoom avant", description: "L'image grandit depuis le centre.", images: true },
  { id: "rotation", nom: "Rotation 360°", description: "L'image fait un tour complet.", images: true },
  { id: "pulsation", nom: "Pulsation", description: "L'image grossit puis revient, comme un battement.", images: true },
  { id: "clignotement", nom: "Clignotement", description: "Allumée, éteinte, plusieurs fois.", images: true },
  { id: "defilement", nom: "Défilement", description: "L'image glisse et fait le tour de l'écran.", images: false },
  { id: "reflet", nom: "Reflet", description: "Une bande sombre traverse l'image en diagonale.", images: true },
  { id: "transition", nom: "Transition", description: "Passe progressivement à l'image suivante.", images: true, suivante: true },
];

export function genererEffet(id: string, t: Trame, n: number, suivante?: Trame): Trame[] {
  const k = (i: number) => (n <= 1 ? 1 : i / (n - 1));
  const ordre = ordreAleatoire(7);
  const rang = new Map(ordre.map((p, i) => [p, i / (N * N)]));
  const rangDe = (x: number, y: number) => rang.get(y * N + x)!;
  const out: Trame[] = [];
  switch (id) {
    case "apparition":
      for (let i = 0; i < n; i++) out.push(depuisFonction((x, y) => allumee(t, x, y) && rangDe(x, y) < k(i)));
      break;
    case "dissolution":
      for (let i = 0; i < n; i++) out.push(depuisFonction((x, y) => allumee(t, x, y) && rangDe(x, y) >= k(i)));
      break;
    case "balayage":
      for (let i = 0; i < n; i++) out.push(depuisFonction((x, y) => allumee(t, x, y) && x < Math.round(k(i) * N)));
      break;
    case "zoom":
      for (let i = 0; i < n; i++) out.push(transformer(t, 0, 1 - (1 - k(i)) ** 2));
      break;
    case "rotation":
      for (let i = 0; i < n; i++) out.push(transformer(t, (2 * Math.PI * i) / n));
      break;
    case "pulsation":
      for (let i = 0; i < n; i++) out.push(transformer(t, 0, 1 + 0.25 * Math.sin(Math.PI * k(i))));
      break;
    case "clignotement":
      for (let i = 0; i < n; i++) out.push(i % 2 === 0 ? t : VIDE);
      break;
    case "defilement":
      for (let i = 0; i < N; i++) out.push(decaler(t, -i, 0));
      break;
    case "reflet":
      for (let i = 0; i < n; i++) {
        const p = -4 + 24 * k(i);
        out.push(depuisFonction((x, y) => allumee(t, x, y) && Math.abs((x + y) / 2 - p) > 1.2));
      }
      break;
    case "transition": {
      const b = suivante ?? VIDE;
      for (let i = 0; i < n; i++) out.push(depuisFonction((x, y) => (rangDe(x, y) < k(i) ? allumee(b, x, y) : allumee(t, x, y))));
      break;
    }
  }
  return out;
}
