/** Catalogue, formules et droits d'acces (RG1 : formule egale ou superieure, ou achat a l'unite). */
import { db } from "./db";
import type { Trame } from "./croix";
import type { Utilisateur } from "./auth";

export const FORMULES = {
  gratuite: { nom: "Gratuite", rang: 0, prixMois: 0 },
  essentiel: { nom: "Essentiel", rang: 1, prixMois: 4900 },
  premium: { nom: "Premium", rang: 2, prixMois: 9900 },
  professionnel: { nom: "Professionnel", rang: 3, prixMois: 19900 },
} as const;
export type Formule = keyof typeof FORMULES;

export const CATEGORIES: Record<string, string> = {
  croix: "Croix",
  effets: "Effets lumineux",
  "3d": "Animations 3D",
  sante: "Santé",
  symboles: "Symboles",
  texte: "Texte",
  garde: "Garde",
  fetes: "Fêtes",
  spectacles: "Spectacles",
};

/** Une animation « longue » (spectacle) dure au moins 20 s ; en dessous c'est un motif court. */
export const SEUIL_LONGUE_MS = 20000;
export const estLongue = (a: { trames: unknown[]; duree_image_ms: number }) => a.trames.length * a.duree_image_ms >= SEUIL_LONGUE_MS;

export type Animation = {
  id: number;
  slug: string;
  titre: string;
  description: string;
  categorie: string;
  formule: Formule;
  prix: number;
  trames: Trame[];
  duree_image_ms: number; // 256 (motifs d'origine) ou 32 (31 images/s)
  origine: "catalogue" | "creation";
  popularite: number;
  cree_le: string;
};

type Ligne = Omit<Animation, "trames"> & { trames: string };
const convertir = (l: Ligne): Animation => ({ ...l, trames: JSON.parse(l.trames) as Trame[] });

export function listerAnimations(opts: {
  pharmacieId?: number | null;
  utilisateurId?: number;
  q?: string;
  categorie?: string;
  tri?: string;
  type?: string; // "longues" | "courtes"
}): Animation[] {
  const conditions: string[] = ["(a.origine = 'catalogue' OR a.pharmacie_id = ?)"];
  const params: (string | number | null)[] = [opts.pharmacieId ?? -1];
  if (opts.q) {
    conditions.push("(a.titre LIKE ? OR a.description LIKE ?)");
    params.push(`%${opts.q}%`, `%${opts.q}%`);
  }
  if (opts.categorie === "favoris") {
    conditions.push("a.id IN (SELECT animation_id FROM favoris WHERE utilisateur_id = ?)");
    params.push(opts.utilisateurId ?? -1);
  } else if (opts.categorie === "creations") {
    conditions.push("a.origine = 'creation'");
  } else if (opts.categorie && CATEGORIES[opts.categorie]) {
    conditions.push("a.categorie = ?");
    params.push(opts.categorie);
  }
  if (opts.type === "longues" || opts.type === "courtes")
    conditions.push(`json_array_length(a.trames) * a.duree_image_ms ${opts.type === "longues" ? ">=" : "<"} ${SEUIL_LONGUE_MS}`);
  const ordre =
    opts.tri === "nouveaute" ? "a.cree_le DESC" : opts.tri === "prix" ? "a.prix ASC, a.titre" : "a.popularite DESC";
  const lignes = db
    .prepare(`SELECT a.* FROM animations a WHERE ${conditions.join(" AND ")} ORDER BY ${ordre}`)
    .all(...params) as Ligne[];
  return lignes.map(convertir);
}

export function trouverAnimation(slug: string, pharmacieId?: number | null): Animation | null {
  const l = db
    .prepare("SELECT * FROM animations WHERE slug = ? AND (origine = 'catalogue' OR pharmacie_id = ?)")
    .get(slug, pharmacieId ?? -1) as Ligne | undefined;
  return l ? convertir(l) : null;
}

/** RG1 : l'animation est-elle utilisable par la pharmacie de l'utilisateur ? */
export function aLeDroit(u: Utilisateur, a: Animation): { ok: boolean; raison: string } {
  if (u.role === "admin") return { ok: true, raison: "Administrateur" };
  if (a.origine === "creation") return { ok: true, raison: "Votre création" };
  const formule = (u.formule ?? "gratuite") as Formule;
  if (FORMULES[formule].rang >= FORMULES[a.formule].rang)
    return { ok: true, raison: `Inclus dans votre formule ${FORMULES[formule].nom}` };
  const achat = db
    .prepare("SELECT 1 FROM achats WHERE pharmacie_id = ? AND animation_id = ?")
    .get(u.pharmacie_id ?? -1, a.id);
  if (achat) return { ok: true, raison: "Achetée à l'unité" };
  return { ok: false, raison: `Réservée à la formule ${FORMULES[a.formule].nom} ou à l'achat à l'unité` };
}

export function favorisDe(utilisateurId: number): Set<number> {
  const l = db.prepare("SELECT animation_id FROM favoris WHERE utilisateur_id = ?").all(utilisateurId) as {
    animation_id: number;
  }[];
  return new Set(l.map((x) => x.animation_id));
}

export function formaterPrix(fcfa: number): string {
  return fcfa === 0 ? "Inclus" : `${fcfa.toLocaleString("fr-FR").replace(/ /g, " ")} FCFA`;
}
