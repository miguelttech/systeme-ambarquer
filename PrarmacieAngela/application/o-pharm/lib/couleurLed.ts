"use client";
/**
 * Couleur des matrices LED de l'aperçu. Les .BIN ne changent pas : la couleur vient du composant choisi dans
 * Proteus (MATRIX-8X8-GREEN, -RED, -BLUE, -ORANGE…). Le choix est gardé dans le navigateur et partagé par tous
 * les écrans LED de la page.
 *
 * « quatre » : une couleur par matrice (U3 rouge, U4 vert, U5 bleu, U6 orange), possible dans Proteus en posant
 * quatre composants de couleurs différentes.
 */
import { useSyncExternalStore } from "react";

export type Teinte = { nom: string; proteus: string; on: string; chaud: string; froid: string; jour: string; eteinte: string };

export const TEINTES = {
  vert: { nom: "Vert", proteus: "MATRIX-8X8-GREEN", on: "#3DF59A", chaud: "#d9ffec", froid: "#22c77a", jour: "#7cf7bb", eteinte: "#12301f" },
  rouge: { nom: "Rouge", proteus: "MATRIX-8X8-RED", on: "#FF4B4B", chaud: "#ffe0e0", froid: "#c92a2a", jour: "#ff8a8a", eteinte: "#331616" },
  bleu: { nom: "Bleu", proteus: "MATRIX-8X8-BLUE", on: "#4BA8FF", chaud: "#e0f0ff", froid: "#2a6fc9", jour: "#8cc6ff", eteinte: "#14243a" },
  orange: { nom: "Orange", proteus: "MATRIX-8X8-ORANGE", on: "#FFA53D", chaud: "#fff0dc", froid: "#d07a1c", jour: "#ffc684", eteinte: "#33240f" },
} satisfies Record<string, Teinte>;

export type NomTeinte = keyof typeof TEINTES;
export type CouleurLed = NomTeinte | "quatre";

/** Couleur de chaque matrice en mode « quatre » : haut-gauche, haut-droite, bas-gauche, bas-droite. */
export const QUATRE: [NomTeinte, NomTeinte, NomTeinte, NomTeinte] = ["rouge", "vert", "bleu", "orange"];

export const COULEURS: { id: CouleurLed; nom: string }[] = [
  ...(Object.keys(TEINTES) as NomTeinte[]).map((id) => ({ id, nom: TEINTES[id].nom })),
  { id: "quatre", nom: "Une couleur par matrice" },
];

const CLE = "couleur-led";
const EVENEMENT = "couleur-led";

function lire(): CouleurLed {
  try {
    const v = localStorage.getItem(CLE);
    return v && COULEURS.some((c) => c.id === v) ? (v as CouleurLed) : "vert";
  } catch {
    return "vert";
  }
}

export function choisirCouleur(c: CouleurLed) {
  try {
    localStorage.setItem(CLE, c);
  } catch {
    /* navigation privée : le choix ne dure que le temps de la page */
  }
  memoire = c;
  window.dispatchEvent(new Event(EVENEMENT));
}

let memoire: CouleurLed | null = null;

function abonner(rappel: () => void) {
  const f = () => {
    memoire = lire();
    rappel();
  };
  window.addEventListener(EVENEMENT, rappel);
  window.addEventListener("storage", f);
  return () => {
    window.removeEventListener(EVENEMENT, rappel);
    window.removeEventListener("storage", f);
  };
}

export function useCouleurLed(): CouleurLed {
  return useSyncExternalStore(
    abonner,
    () => (memoire ??= lire()),
    () => "vert",
  );
}

/** Teinte d'une LED (x, y) de l'écran 16 × 16 pour une couleur choisie. */
export function teinteDe(c: CouleurLed, x: number, y: number): NomTeinte {
  if (c !== "quatre") return c;
  return QUATRE[(y >= 8 ? 2 : 0) + (x >= 8 ? 1 : 0)];
}
