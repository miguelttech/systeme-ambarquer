/**
 * Moteur de la croix : du dessin (trames 16x16) aux 4 fichiers .BIN des EPROM.
 *
 * Une trame = 16 chaines de 16 caracteres : "#" = LED allumee, "." = eteinte.
 * Niveaux de gris : "1", "2", "3" = LED allumee 1, 2 ou 3 balayages sur 4 (25, 50, 75 % de luminosite).
 * Le circuit ne change pas : une image dure au moins 4 balayages, et l'EPROM dit a chaque balayage si la LED
 * s'allume (modulation de largeur d'impulsion). Une trame sans "1", "2", "3" donne les memes octets qu'avant.
 * Ligne 0 = haut de l'ecran, colonne 0 = gauche.
 *
 * Le compteur envoie son adresse directement aux EPROM : bits 0..2 = ligne balayee, bits suivants = numero
 * de « balayage » (les 8 lignes = 8 coups d'horloge = 8 ms a 1 kHz). C'est le CONTENU des EPROM qui decide
 * combien de balayages montrent la meme image : 32 balayages = 256 ms (motifs d'origine), 4 balayages = 32 ms
 * (31 images/s, animations « Pharmacie Angela »).
 *
 * Anciens montages : formules d'origine conservees a l'octet pres (portage de generer_motifs.py et
 * generer_sequence.py). Montage 27C512 : identique octet pour octet aux .BIN Python valides dans Proteus
 * (animations/moteur.py, verifie par scripts/verifier-27c512.ts).
 */

export const TAILLE = 16;
export const DUREE_BALAYAGE_MS = 8; // 8 lignes a 1 kHz
export const DUREE_TRAME_MS = 256; // duree d'image des motifs d'origine

export type Trame = string[];

/** Caracteres d'une ligne de trame et luminosite de chacun, en quarts (0 = eteinte, 4 = pleine). */
export const NIVEAU: Record<string, number> = { ".": 0, "1": 1, "2": 2, "3": 3, "#": 4 };
export const CARACTERE_NIVEAU = [".", "1", "2", "3", "#"] as const;
const LIGNE_VALIDE = /^[.123#]{16}$/;

/** Balayages (rang 0..3 dans un groupe de 4) pendant lesquels une LED de niveau k est allumee : meme repartition que moteur.py. */
const ORDRE_PWM: readonly (readonly number[])[] = [[], [0], [0, 2], [0, 1, 2], [0, 1, 2, 3]];

/** La LED (caractere c) est-elle allumee pendant le balayage de rang « rang » de son image ? */
export function allumeeAuBalayage(c: string, rang: number): boolean {
  if (c === "#") return true;
  if (c === "." || c === undefined) return false;
  return ORDRE_PWM[NIVEAU[c] ?? 0].includes(rang & 3);
}

/** Une animation utilise-t-elle des niveaux de gris ? */
export function aDesNiveaux(trames: Trame[]): boolean {
  return trames.some((t) => t.some((l) => /[123]/.test(l)));
}

export type Montage = "un-compteur" | "deux-compteurs" | "deux-compteurs-27c512";

type InfoMontage = {
  nom: string;
  court: string;
  description: string;
  tailleEprom: number; // octets du fichier .BIN
  eprom: string;
  capaciteMs: number; // duree totale adressee par les compteurs (l'animation boucle ensuite)
  /** null : l'adresse ne contient que le numero d'image (images de 256 ms imposees par le cablage). */
  balayages: number | null;
};

export const MONTAGES: Record<Montage, InfoMontage> = {
  "un-compteur": {
    nom: "1 compteur (montage d'origine)",
    court: "1 compteur · 4,1 s",
    description: "Un 74HC4040 et 4 EPROM 27C64 : 4,1 s d'animation en boucle (16 images de 256 ms, ou 128 images fluides).",
    tailleEprom: 8192,
    eprom: "27C64",
    capaciteMs: 4096,
    balayages: 512,
  },
  "deux-compteurs": {
    nom: "2 compteurs, 27C64",
    court: "2 compteurs · 512 images",
    description: "Deux 74HC4040 en cascade (A3–A6 sur Q8–Q11) : jusqu'à 512 images de 256 ms (2 min 11 s).",
    tailleEprom: 8192,
    eprom: "27C64",
    capaciteMs: 512 * DUREE_TRAME_MS,
    balayages: null,
  },
  "deux-compteurs-27c512": {
    nom: "2 compteurs, 27C512 (Pharmacie Angela)",
    court: "27C512 · 65 s · 31 img/s",
    description:
      "U7 (horloge = Q11 de U1) pilote A12–A15 de 4 EPROM 27C512 : 65,5 s d'animation fluide à 31 images/s.",
    tailleEprom: 65536,
    eprom: "27C512",
    capaciteMs: 65536,
    balayages: 8192,
  },
};

/** Vitesses proposees dans le Studio (ms par image) : 4, 8, 16 ou 31 images par seconde. */
export const DUREES_STUDIO = [256, 128, 64, 32] as const;
export const MAX_STUDIO = 512; // images editables dans le Studio

/** Vitesses qu'un montage sait afficher : le 2 compteurs 27C64 n'adresse que des images de 256 ms. */
export function dureesPossibles(montage: Montage | null): number[] {
  if (montage && MONTAGES[montage].balayages === null) return [DUREE_TRAME_MS];
  return [...DUREES_STUDIO];
}

export function estMontage(x: unknown): x is Montage {
  return typeof x === "string" && x in MONTAGES;
}

/** Nombre maximal d'images d'une duree donnee que le montage peut contenir. */
export function maxImages(montage: Montage, dureeImageMs = DUREE_TRAME_MS): number {
  return Math.floor(MONTAGES[montage].capaciteMs / dureeImageMs);
}

/** Les 4 EPROM : nom du fichier, premiere ligne et premiere colonne du quart d'ecran. */
export const QUADRANTS = [
  { fichier: "U3_HG.BIN", eprom: "U3", quart: "haut-gauche", ligne0: 0, colonne0: 0 },
  { fichier: "U4_HD.BIN", eprom: "U4", quart: "haut-droite", ligne0: 0, colonne0: 8 },
  { fichier: "U5_BG.BIN", eprom: "U5", quart: "bas-gauche", ligne0: 8, colonne0: 0 },
  { fichier: "U6_BD.BIN", eprom: "U6", quart: "bas-droite", ligne0: 8, colonne0: 8 },
] as const;

/** Cablage "groupe" : matrices du haut retournees, U3 et U6 cables en equerre (D0 -> colonne 8). */
const CABLAGE = {
  retournerHaut: true,
  colonnesInversees: new Set<string>(["U3_HG.BIN", "U6_BD.BIN"]),
};

/** Un morceau d'animation : ses images et la duree d'affichage de chacune. */
export type Segment = { trames: Trame[]; dureeImageMs: number };

/**
 * Le montage 2 compteurs 27C64 n'adresse que des images de 256 ms : une animation fluide (32, 64 ou 128 ms)
 * y est convertie en gardant une image sur 8, 4 ou 2. Même durée, mouvement moins fluide, mais elle passe.
 */
export function adapterAuMontage(segments: Segment[], montage: Montage): Segment[] {
  if (MONTAGES[montage].balayages !== null) return segments;
  return segments.map((s) => {
    const d = s.dureeImageMs;
    if (d >= DUREE_TRAME_MS || DUREE_TRAME_MS % d) return s;
    const k = DUREE_TRAME_MS / d;
    return { trames: s.trames.filter((_, i) => i % k === 0), dureeImageMs: DUREE_TRAME_MS };
  });
}

/** Verifie qu'une suite d'animations est generable pour un montage. Renvoie la liste des problemes (vide = OK). */
export function validerSequence(segments: Segment[], montage: Montage): string[] {
  segments = adapterAuMontage(segments, montage);
  const erreurs: string[] = [];
  const m = MONTAGES[montage];
  const total = segments.reduce((s, x) => s + x.trames.length * x.dureeImageMs, 0);
  if (segments.every((s) => s.trames.length === 0)) erreurs.push("L'animation ne contient aucune image.");
  for (const s of segments) {
    const d = s.dureeImageMs;
    if (!Number.isInteger(d) || d <= 0 || d % DUREE_BALAYAGE_MS)
      erreurs.push(`Durée d'image invalide (${d} ms) : il faut un multiple de ${DUREE_BALAYAGE_MS} ms.`);
    else if (m.balayages === null && d !== DUREE_TRAME_MS)
      erreurs.push(
        `Le montage « ${m.nom} » n'affiche que des images de ${DUREE_TRAME_MS} ms ; cette animation en utilise de ${d} ms (31 images/s). Choisissez le montage 27C512.`,
      );
  }
  if (total > m.capaciteMs)
    erreurs.push(
      `L'animation dure ${(total / 1000).toFixed(1).replace(".", ",")} s, le montage « ${m.nom} » en contient ${(m.capaciteMs / 1000).toFixed(1).replace(".", ",")} s au maximum.`,
    );
  segments.forEach((s) =>
    s.trames.forEach((t, k) => {
      if (!Array.isArray(t) || t.length !== TAILLE || t.some((l) => typeof l !== "string" || !LIGNE_VALIDE.test(l)))
        erreurs.push(`L'image ${k + 1} n'est pas une grille de 16 × 16 LED.`);
    }),
  );
  return [...new Set(erreurs)];
}

export function validerAnimation(trames: Trame[], montage: Montage, dureeImageMs = DUREE_TRAME_MS): string[] {
  return validerSequence([{ trames, dureeImageMs }], montage);
}

/**
 * Octet d'une ligne de quart. rang : rang du balayage dans son image (niveaux de gris). null : le montage ne sait
 * pas distinguer les balayages d'une meme image (2 compteurs 27C64) ; une LED a 50 % ou plus y est allumee.
 */
function octet(trame: Trame, ligne: number, colonne0: number, inverse: boolean, rang: number | null): number {
  let v = 0;
  for (let bit = 0; bit < 8; bit++) {
    const x = colonne0 + (inverse ? 7 - bit : bit);
    const c = trame[ligne][x];
    if (rang === null ? (NIVEAU[c] ?? 0) >= 2 : allumeeAuBalayage(c, rang)) v |= 1 << bit;
  }
  return v;
}

function encoder(
  montage: Montage,
  trameA: (adresse: number) => Trame,
  rangA: (adresse: number) => number | null,
): Record<string, Uint8Array> {
  const sortie: Record<string, Uint8Array> = {};
  for (const q of QUADRANTS) {
    const data = new Uint8Array(MONTAGES[montage].tailleEprom);
    const inverse = CABLAGE.colonnesInversees.has(q.fichier);
    for (let adresse = 0; adresse < data.length; adresse++) {
      let ligne = adresse & 7;
      if (CABLAGE.retournerHaut && q.ligne0 === 0) ligne = 7 - ligne;
      data[adresse] = octet(trameA(adresse), q.ligne0 + ligne, q.colonne0, inverse, rangA(adresse));
    }
    sortie[q.fichier] = data;
  }
  return sortie;
}

/**
 * Genere les 4 fichiers .BIN d'une suite d'animations jouees l'une apres l'autre, en boucle.
 * - 1 compteur, images de 256 ms : adresse = 256 x image + ligne (formule d'origine)
 * - 2 compteurs 27C64             : adresse = 8 x image + ligne (512 images de 256 ms)
 * - sinon (balayages)             : adresse = 8 x balayage + ligne ; chaque image occupe duree/8 ms balayages
 */
export function genererSequence(segments: Segment[], montage: Montage): Record<string, Uint8Array> {
  const erreurs = validerSequence(segments, montage);
  if (erreurs.length) throw new Error(erreurs.join(" "));
  segments = adapterAuMontage(segments, montage);
  const m = MONTAGES[montage];
  const toutes = segments.flatMap((s) => s.trames);
  const n = toutes.length;

  if (montage === "deux-compteurs")
    return encoder(montage, (a) => toutes[((a >> 3) & 511) % n], () => null);
  if (montage === "un-compteur" && segments.every((s) => s.dureeImageMs === DUREE_TRAME_MS))
    // les bits Q3-Q7 comptent les 32 balayages d'une image : ils donnent le rang pour les niveaux de gris
    return encoder(montage, (a) => toutes[((a >> 8) & 15) % n], (a) => (a >> 3) & 31);

  // adressage par balayage : la liste « une image par balayage » boucle sur toute la memoire
  const parBalayage: Trame[] = [];
  const rangs: number[] = [];
  for (const s of segments) {
    const k = s.dureeImageMs / DUREE_BALAYAGE_MS;
    for (const t of s.trames)
      for (let i = 0; i < k; i++) {
        parBalayage.push(t);
        rangs.push(i);
      }
  }
  const total = Math.min(parBalayage.length, m.balayages!);
  return encoder(montage, (a) => parBalayage[(a >> 3) % total], (a) => rangs[(a >> 3) % total]);
}

export function genererBinaires(trames: Trame[], montage: Montage, dureeImageMs = DUREE_TRAME_MS) {
  return genererSequence([{ trames, dureeImageMs }], montage);
}

/** Duree lisible d'une animation : « 4,1 s ». */
export function dureeTexte(nbImages: number, dureeImageMs = DUREE_TRAME_MS): string {
  return `${((nbImages * dureeImageMs) / 1000).toFixed(1).replace(".", ",")} s`;
}

/** Notice de chargement dans Proteus, jointe au zip. */
export function notice(titre: string, nbTrames: number, montage: Montage, dureeImageMs = DUREE_TRAME_MS): string {
  const m = MONTAGES[montage];
  const ips = (1000 / dureeImageMs).toFixed(1);
  return [
    `Pharmacie Angela - ${titre}`,
    "=".repeat(40),
    "",
    `Montage : ${m.nom}`,
    `Images  : ${nbTrames} (${dureeImageMs} ms chacune, ${ips} images/s, ${dureeTexte(nbTrames, dureeImageMs)}), en boucle`,
    `Fichiers: 4 x ${m.tailleEprom / 1024} Ko (EPROM ${m.eprom})`,
    "",
    "CHARGER LES FICHIERS DANS PROTEUS",
    "  1. Copiez les 4 fichiers .BIN dans le dossier de votre projet Proteus (a cote du .pdsprj).",
    `  2. Chaque EPROM ${m.eprom} doit pointer vers son fichier (champ « Image File », double-clic) :`,
    ...QUADRANTS.map((q) => `       ${q.eprom} (matrice ${q.quart})  ->  ${q.fichier}`),
    "  3. Arretez puis relancez la simulation : les EPROM relisent leurs fichiers au demarrage.",
    "",
    montage === "deux-compteurs-27c512"
      ? "ATTENTION : montage a DEUX compteurs avec EPROM 27C512 (U7 horloge = Q11 de U1, Q0..Q3 -> A12..A15)."
      : montage === "deux-compteurs"
        ? "ATTENTION : ces fichiers ne fonctionnent qu'avec le montage a DEUX compteurs (U7 relie a Q11 de U1)."
        : "ATTENTION : ces fichiers sont prevus pour le montage d'origine a UN compteur.",
    "Cablage : groupe (U3 et U6 cables en equerre).",
    "Niveaux de gris : une LED a 25, 50 ou 75 % est allumee 1, 2 ou 3 balayages sur 4 (aucun changement de circuit).",
    "",
  ].join("\r\n");
}
