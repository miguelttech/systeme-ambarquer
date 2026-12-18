/**
 * Préparation commune des fichiers EPROM (zip, séquence, publication dans Proteus) :
 * connexion, droits sur chaque animation (RG1), compatibilité avec le montage (RG2), génération.
 */
import type { Utilisateur } from "./auth";
import { achatsDe, aLeDroit, trouverAnimation, type Animation } from "./catalogue";
import { adapterAuMontage, estMontage, genererSequence, validerSequence, type Montage, type Segment } from "./croix";
import { executer, horodatage, inserer } from "./db";

export type Preparation =
  | { ok: true; montage: Montage; animations: Animation[]; bins: Record<string, Uint8Array>; nbImages: number; dureeMin: number }
  | { ok: false; erreur: string; statut: number };

/** Montage utilisé pour générer : celui de la pharmacie, ou celui du projet Proteus livré pour l'administrateur. */
export function montageDe(u: Pick<Utilisateur, "role" | "montage">): Montage {
  if (u.role === "admin") return "deux-compteurs-27c512";
  return estMontage(u.montage) ? u.montage : "un-compteur";
}

export async function preparer(u: Utilisateur | null, slugs: string[]): Promise<Preparation> {
  if (!u) return { ok: false, erreur: "Veuillez vous connecter.", statut: 401 };
  const admin = u.role === "admin";
  if (!u.pharmacie_id && !admin) return { ok: false, erreur: "Ce compte n'est rattaché à aucune pharmacie.", statut: 403 };
  const propres = slugs.filter((s) => /^[a-z0-9-]{1,80}$/.test(s));
  if (propres.length < 1 || propres.length > 32) return { ok: false, erreur: "Choisissez de 1 à 32 animations.", statut: 400 };
  const montage = montageDe(u);
  if (propres.length > 1 && montage === "un-compteur")
    return { ok: false, erreur: "Les séquences demandent un montage à deux compteurs (page Ma croix).", statut: 422 };

  const animations: Animation[] = [];
  const achats = await achatsDe(u.pharmacie_id);
  for (const slug of propres) {
    const a = await trouverAnimation(slug, u.pharmacie_id);
    if (!a) return { ok: false, erreur: `Animation introuvable : ${slug}`, statut: 404 };
    const d = admin ? { ok: true, raison: "" } : aLeDroit(u, a, achats);
    if (!d.ok) return { ok: false, erreur: `« ${a.titre} » : ${d.raison}`, statut: 403 };
    animations.push(a);
  }
  const segments: Segment[] = animations.map((a) => ({ trames: a.trames, dureeImageMs: a.duree_image_ms }));
  const erreurs = validerSequence(segments, montage);
  if (erreurs.length) return { ok: false, erreur: erreurs.join(" "), statut: 422 };
  return {
    ok: true,
    montage,
    animations,
    bins: genererSequence(segments, montage),
    // ce qui est réellement écrit (montage 27C64 à 2 compteurs : images de 256 ms)
    nbImages: adapterAuMontage(segments, montage).reduce((s, x) => s + x.trames.length, 0),
    dureeMin: Math.min(...adapterAuMontage(segments, montage).map((x) => x.dureeImageMs)),
  };
}

/** Historique : une génération par animation ; « chargee » directement quand elle est publiée dans Proteus. */
export async function enregistrerGenerations(u: Utilisateur, p: Extract<Preparation, { ok: true }>, via: "zip" | "proteus"): Promise<number> {
  let id = 0;
  if (!u.pharmacie_id) return id; // administrateur : pas d'historique de pharmacie
  for (const a of p.animations) {
    id = await inserer(
      `INSERT INTO generations (pharmacie_id, utilisateur_id, animation_id, montage, nb_trames, statut, chargee_le, via)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      u.pharmacie_id, u.id, a.id, p.montage, a.trames.length, via === "proteus" ? "chargee" : "telechargee",
      via === "proteus" ? horodatage() : null, via);
    await executer("UPDATE animations SET popularite = popularite + 1 WHERE id = ?", a.id);
  }
  return id;
}
