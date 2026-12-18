/** Catalogue, formules et droits d'acces (RG1 : formule egale ou superieure, ou achat a l'unite). */
import { tous, un } from "./db";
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
const convertir = (l: Ligne): Animation => ({
  ...l,
  id: Number(l.id),
  prix: Number(l.prix),
  popularite: Number(l.popularite),
  duree_image_ms: Number(l.duree_image_ms),
  trames: JSON.parse(l.trames) as Trame[],
});

/*
 * Le catalogue (≈ 3,7 Mo d'images) change rarement : il est gardé en mémoire 60 s par instance du serveur,
 * et vidé dès qu'une action de l'administration ou du Studio le modifie. Les créations des pharmacies,
 * elles, sont toujours relues dans la base.
 */
const cache = globalThis as unknown as { __catalogue?: { quand: number; liste: Promise<Animation[]> } };
export function invaliderCatalogue() {
  cache.__catalogue = undefined;
}
function catalogue(): Promise<Animation[]> {
  if (!cache.__catalogue || Date.now() - cache.__catalogue.quand > 60_000) {
    const liste = tous<Ligne>("SELECT * FROM animations WHERE origine = 'catalogue'").then((l) => l.map(convertir));
    liste.catch(() => invaliderCatalogue());
    cache.__catalogue = { quand: Date.now(), liste };
  }
  return cache.__catalogue.liste;
}

const normaliser = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export async function listerAnimations(opts: {
  pharmacieId?: number | null;
  utilisateurId?: number;
  q?: string;
  categorie?: string;
  tri?: string;
  type?: string; // "longues" | "courtes"
}): Promise<Animation[]> {
  const [cat, creations, favoris] = await Promise.all([
    catalogue(),
    opts.pharmacieId
      ? tous<Ligne>("SELECT * FROM animations WHERE origine = 'creation' AND pharmacie_id = ?", opts.pharmacieId).then((l) => l.map(convertir))
      : Promise.resolve([] as Animation[]),
    opts.categorie === "favoris" ? favorisDe(opts.utilisateurId ?? -1) : Promise.resolve(null),
  ]);
  let liste = [...cat, ...creations];
  if (opts.q) {
    const q = normaliser(opts.q);
    liste = liste.filter((a) => normaliser(a.titre).includes(q) || normaliser(a.description).includes(q));
  }
  if (favoris) liste = liste.filter((a) => favoris.has(a.id));
  else if (opts.categorie === "creations") liste = liste.filter((a) => a.origine === "creation");
  else if (opts.categorie && CATEGORIES[opts.categorie]) liste = liste.filter((a) => a.categorie === opts.categorie);
  if (opts.type === "longues" || opts.type === "courtes") liste = liste.filter((a) => estLongue(a) === (opts.type === "longues"));
  const tri: (a: Animation, b: Animation) => number =
    opts.tri === "nouveaute"
      ? (a, b) => b.cree_le.localeCompare(a.cree_le) || b.id - a.id
      : opts.tri === "prix"
        ? (a, b) => a.prix - b.prix || a.titre.localeCompare(b.titre, "fr")
        : (a, b) => b.popularite - a.popularite || a.id - b.id;
  return liste.sort(tri);
}

export async function trouverAnimation(slug: string, pharmacieId?: number | null): Promise<Animation | null> {
  // catalogue déjà en mémoire : pas d'aller-retour ; sinon une seule ligne est lue (page de connexion, téléchargement)
  if (cache.__catalogue && Date.now() - cache.__catalogue.quand <= 60_000) {
    const a = (await cache.__catalogue.liste).find((x) => x.slug === slug);
    if (a) return a;
    if (!pharmacieId) return null;
  }
  const l = await un<Ligne>("SELECT * FROM animations WHERE slug = ? AND (origine = 'catalogue' OR pharmacie_id = ?)", slug, pharmacieId ?? -1);
  return l ? convertir(l) : null;
}

/** Animations achetées à l'unité par une pharmacie (à charger une fois par page). */
export async function achatsDe(pharmacieId: number | null): Promise<Set<number>> {
  if (!pharmacieId) return new Set();
  const l = await tous<{ animation_id: number }>("SELECT animation_id FROM achats WHERE pharmacie_id = ?", pharmacieId);
  return new Set(l.map((x) => Number(x.animation_id)));
}

/** RG1 : l'animation est-elle utilisable par la pharmacie de l'utilisateur ? */
export function aLeDroit(u: Utilisateur, a: Pick<Animation, "id" | "origine" | "formule">, achats: Set<number>): { ok: boolean; raison: string } {
  if (u.role === "admin") return { ok: true, raison: "Administrateur" };
  if (a.origine === "creation") return { ok: true, raison: "Votre création" };
  const formule = (u.formule ?? "gratuite") as Formule;
  if (FORMULES[formule].rang >= FORMULES[a.formule].rang)
    return { ok: true, raison: `Inclus dans votre formule ${FORMULES[formule].nom}` };
  if (achats.has(a.id)) return { ok: true, raison: "Achetée à l'unité" };
  return { ok: false, raison: `Réservée à la formule ${FORMULES[a.formule].nom} ou à l'achat à l'unité` };
}

export async function favorisDe(utilisateurId: number): Promise<Set<number>> {
  const l = await tous<{ animation_id: number }>("SELECT animation_id FROM favoris WHERE utilisateur_id = ?", utilisateurId);
  return new Set(l.map((x) => Number(x.animation_id)));
}

export function formaterPrix(fcfa: number): string {
  return fcfa === 0 ? "Inclus" : `${fcfa.toLocaleString("fr-FR").replace(/ /g, " ")} FCFA`;
}
