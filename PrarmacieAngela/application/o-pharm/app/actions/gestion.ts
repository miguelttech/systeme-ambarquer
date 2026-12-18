"use server";
/**
 * Actions serveur : abonnements et paiement simule (RG8), programmation et mode garde,
 * parametres (profil, pharmacie, equipe), administration du catalogue.
 * Tout parametre recu du navigateur est valide ici (RG7) ; les droits sont verifies cote serveur.
 */
import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { executer, horodatage, inserer, un } from "@/lib/db";
import { exigerUtilisateur } from "@/lib/auth";
import { achatsDe, aLeDroit, FORMULES, invaliderCatalogue, trouverAnimation, type Formule } from "@/lib/catalogue";
import { hacherMotDePasse, verifierMotDePasse } from "@/lib/motdepasse";

export type Etat = { erreur?: string; ok?: string } | undefined;

// ------------------------------------------------------------------ abonnements et paiement simule
const MOYENS = { momo: "MTN Mobile Money", orange: "Orange Money", carte: "Carte bancaire" } as const;
type Moyen = keyof typeof MOYENS;

export type EtatPaiement =
  | { erreur?: string; paiementId?: number; code?: string; montant?: number; moyen?: string }
  | undefined;

/** Prix d'une formule : annuel = 12 mois - 15 %, arrondi a la centaine. */
export async function prixFormule(formule: Formule, periode: "mensuel" | "annuel"): Promise<number> {
  const mois = FORMULES[formule].prixMois;
  return periode === "annuel" ? Math.round((mois * 12 * 0.85) / 100) * 100 : mois;
}

/** Etape 1 : cree un paiement "en attente" et renvoie le code de confirmation simule. */
export async function demarrerPaiement(_: EtatPaiement, form: FormData): Promise<EtatPaiement> {
  const u = await exigerUtilisateur();
  if (u.role !== "gerant" || !u.pharmacie_id) return { erreur: "Seul le gérant de la pharmacie peut effectuer un achat." };
  const moyen = String(form.get("moyen") ?? "") as Moyen;
  if (!(moyen in MOYENS)) return { erreur: "Choisissez un moyen de paiement." };
  let numero: string | null = null;
  if (moyen !== "carte") {
    numero = String(form.get("numero") ?? "").replace(/\s/g, "");
    if (!/^6\d{8}$/.test(numero)) return { erreur: "Numéro invalide : 9 chiffres commençant par 6 (ex. 6 90 00 00 00)." };
  }

  const objet = String(form.get("objet"));
  let montant = 0;
  let formule: string | null = null;
  let periode: string | null = null;
  let animationId: number | null = null;
  if (objet === "abonnement") {
    formule = String(form.get("formule"));
    periode = String(form.get("periode")) === "annuel" ? "annuel" : "mensuel";
    if (!(formule in FORMULES) || formule === "gratuite") return { erreur: "Formule inconnue." };
    montant = await prixFormule(formule as Formule, periode as "mensuel" | "annuel");
  } else if (objet === "animation") {
    const a = await trouverAnimation(String(form.get("animation")), u.pharmacie_id);
    if (!a || a.origine !== "catalogue") return { erreur: "Animation introuvable." };
    if (aLeDroit(u, a, await achatsDe(u.pharmacie_id)).ok) return { erreur: "Cette animation est déjà accessible à votre pharmacie." };
    montant = a.prix;
    animationId = a.id;
  } else return { erreur: "Achat inconnu." };

  const code = String(randomInt(1000, 10000));
  const p = await inserer(
      `INSERT INTO paiements (pharmacie_id, utilisateur_id, objet, formule, periode, animation_id, montant, moyen, numero, code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      u.pharmacie_id, u.id, objet, formule, periode, animationId, montant, moyen, numero, code);
  return { paiementId: p, code, montant, moyen: MOYENS[moyen] };
}

/** Etape 2 : l'utilisateur saisit le code ; RG8 : le droit n'est accorde qu'apres confirmation. */
export async function confirmerPaiement(_: EtatPaiement, form: FormData): Promise<EtatPaiement> {
  const u = await exigerUtilisateur(["gerant"]);
  const id = Number(form.get("paiement"));
  const code = String(form.get("code") ?? "").trim();
  const p = await un<{ id: number; objet: string; formule: string; periode: string; animation_id: number; montant: number; moyen: string; code: string }>(
    "SELECT * FROM paiements WHERE id = ? AND pharmacie_id = ? AND statut = 'en_attente'", id, u.pharmacie_id);
  if (!p) return { erreur: "Paiement introuvable ou déjà traité." };
  if (code !== p.code) return { erreur: "Code incorrect.", paiementId: p.id, code: p.code, montant: p.montant, moyen: MOYENS[p.moyen as Moyen] };

  // une seule confirmation possible, même si le formulaire est envoyé deux fois
  if (!(await executer("UPDATE paiements SET statut = 'confirme', confirme_le = ? WHERE id = ? AND statut = 'en_attente'",
    horodatage(), p.id))) return { erreur: "Paiement déjà traité." };
  if (p.objet === "abonnement") {
    const jours = p.periode === "annuel" ? 365 : 30;
    const fin = new Date(Date.now() + jours * 86400e3).toISOString().slice(0, 10);
    await executer("UPDATE pharmacies SET formule = ?, abonnement_expire = ? WHERE id = ?", p.formule, fin, u.pharmacie_id);
  } else {
    await executer(
      "INSERT INTO achats (pharmacie_id, animation_id, montant, moyen, achete_le) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
      u.pharmacie_id, p.animation_id, p.montant, p.moyen, horodatage());
  }
  revalidatePath("/", "layout");
  // la page d'abonnement affiche le reçu (le formulaire de paiement n'a plus lieu d'être : le droit est acquis)
  redirect(`/abonnement?confirme=${p.id}`);
}

export async function annulerPaiement(form: FormData) {
  const u = await exigerUtilisateur(["gerant"]);
  await executer("UPDATE paiements SET statut = 'annule' WHERE id = ? AND pharmacie_id = ? AND statut = 'en_attente'",
    Number(form.get("paiement")), u.pharmacie_id);
  revalidatePath("/abonnement");
}

export async function revenirGratuite() {
  const u = await exigerUtilisateur(["gerant"]);
  await executer("UPDATE pharmacies SET formule = 'gratuite', abonnement_expire = NULL WHERE id = ?", u.pharmacie_id);
  revalidatePath("/", "layout");
}

// ------------------------------------------------------------------ programmation et mode garde
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function ajouterCreneau(_: Etat, form: FormData): Promise<Etat> {
  const u = await exigerUtilisateur(["gerant", "employe"]);
  const a = await trouverAnimation(String(form.get("animation")), u.pharmacie_id);
  if (!a) return { erreur: "Choisissez une animation." };
  if (!aLeDroit(u, a, await achatsDe(u.pharmacie_id)).ok) return { erreur: "Cette animation n'est pas incluse dans votre formule." };
  const debut = String(form.get("debut"));
  const fin = String(form.get("fin"));
  if (!HEURE.test(debut) || !HEURE.test(fin)) return { erreur: "Heures invalides (format HH:MM)." };
  if (debut === fin) return { erreur: "L'heure de fin doit différer de l'heure de début." };
  const jours = form.getAll("jours").map(String).filter((j) => /^[1-7]$/.test(j));
  if (!jours.length) return { erreur: "Choisissez au moins un jour." };
  await executer("INSERT INTO creneaux (pharmacie_id, animation_id, jours, debut, fin) VALUES (?, ?, ?, ?, ?)",
    u.pharmacie_id, a.id, [...new Set(jours)].sort().join(""), debut, fin);
  revalidatePath("/programmation");
  return { ok: "Créneau ajouté." };
}

export async function supprimerCreneau(form: FormData) {
  const u = await exigerUtilisateur(["gerant", "employe"]);
  await executer("DELETE FROM creneaux WHERE id = ? AND pharmacie_id = ?", Number(form.get("id")), u.pharmacie_id);
  revalidatePath("/programmation");
}

export async function reglerGarde(form: FormData) {
  const u = await exigerUtilisateur(["gerant", "employe"]);
  const active = form.get("active") === "1" ? 1 : 0;
  const a = await trouverAnimation(String(form.get("animation") ?? ""), u.pharmacie_id);
  const animationId = a && aLeDroit(u, a, await achatsDe(u.pharmacie_id)).ok ? a.id : null;
  await executer("UPDATE pharmacies SET garde = ?, garde_animation_id = COALESCE(?, garde_animation_id) WHERE id = ?",
    active, animationId, u.pharmacie_id);
  revalidatePath("/", "layout");
}

// ------------------------------------------------------------------ parametres
export async function majProfil(_: Etat, form: FormData): Promise<Etat> {
  const u = await exigerUtilisateur();
  const nom = String(form.get("nom") ?? "").trim();
  if (nom.length < 2 || nom.length > 80) return { erreur: "Nom invalide." };
  await executer("UPDATE utilisateurs SET nom = ? WHERE id = ?", nom, u.id);
  revalidatePath("/", "layout");
  return { ok: "Profil enregistré." };
}

export async function changerMotDePasse(_: Etat, form: FormData): Promise<Etat> {
  const u = await exigerUtilisateur();
  const actuel = String(form.get("actuel") ?? "");
  const nouveau = String(form.get("nouveau") ?? "");
  const ligne = await un<{ mot_de_passe: string }>("SELECT mot_de_passe FROM utilisateurs WHERE id = ?", u.id);
  if (!ligne || !verifierMotDePasse(actuel, ligne.mot_de_passe)) return { erreur: "Mot de passe actuel incorrect." };
  if (nouveau.length < 8) return { erreur: "Le nouveau mot de passe doit contenir au moins 8 caractères." };
  await executer("UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?", hacherMotDePasse(nouveau), u.id);
  return { ok: "Mot de passe modifié." };
}

export async function majPharmacie(_: Etat, form: FormData): Promise<Etat> {
  const u = await exigerUtilisateur(["gerant"]);
  const nom = String(form.get("nom") ?? "").trim();
  const ville = String(form.get("ville") ?? "").trim();
  const telephone = String(form.get("telephone") ?? "").trim();
  if (nom.length < 2 || nom.length > 80) return { erreur: "Nom de pharmacie invalide." };
  if (telephone && !/^\+?[\d\s]{8,20}$/.test(telephone)) return { erreur: "Téléphone invalide." };
  await executer("UPDATE pharmacies SET nom = ?, ville = ?, telephone = ? WHERE id = ?", nom, ville.slice(0, 60), telephone, u.pharmacie_id);
  revalidatePath("/", "layout");
  return { ok: "Pharmacie enregistrée." };
}

export async function ajouterEmploye(_: Etat, form: FormData): Promise<Etat> {
  const u = await exigerUtilisateur(["gerant"]);
  const nom = String(form.get("nom") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const mdp = String(form.get("mot_de_passe") ?? "");
  if (nom.length < 2) return { erreur: "Indiquez le nom de l'employé." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { erreur: "L'adresse e-mail n'est pas valide." };
  if (mdp.length < 8) return { erreur: "Mot de passe provisoire : 8 caractères minimum." };
  if (await un("SELECT 1 AS x FROM utilisateurs WHERE email = ?", email)) return { erreur: "Cette adresse est déjà utilisée." };
  await executer("INSERT INTO utilisateurs (email, mot_de_passe, nom, role, pharmacie_id) VALUES (?, ?, ?, 'employe', ?)",
    email, hacherMotDePasse(mdp), nom, u.pharmacie_id);
  revalidatePath("/parametres");
  return { ok: `${nom} peut maintenant se connecter.` };
}

export async function retirerEmploye(form: FormData) {
  const u = await exigerUtilisateur(["gerant"]);
  const id = Number(form.get("id"));
  const e = await un("SELECT id FROM utilisateurs WHERE id = ? AND pharmacie_id = ? AND role = 'employe'", id, u.pharmacie_id);
  if (!e) return;
  await executer("DELETE FROM favoris WHERE utilisateur_id = ?", id);
  await executer("DELETE FROM sessions WHERE utilisateur_id = ?", id);
  // l'historique est conserve : les generations sont reattribuees au gerant
  await executer("UPDATE generations SET utilisateur_id = ? WHERE utilisateur_id = ?", u.id, id);
  await executer("UPDATE paiements SET utilisateur_id = ? WHERE utilisateur_id = ?", u.id, id);
  await executer("DELETE FROM utilisateurs WHERE id = ?", id);
  revalidatePath("/parametres");
}

// ------------------------------------------------------------------ administration
export async function majAnimationCatalogue(form: FormData) {
  await exigerUtilisateur(["admin"]);
  const id = Number(form.get("id"));
  const formule = String(form.get("formule"));
  const prix = Number(form.get("prix"));
  if (!(formule in FORMULES) || !Number.isInteger(prix) || prix < 0 || prix > 1_000_000) return;
  await executer("UPDATE animations SET formule = ?, prix = ? WHERE id = ? AND origine = 'catalogue'",
    formule, formule === "gratuite" ? 0 : prix, id);
  invaliderCatalogue();
  revalidatePath("/admin");
  revalidatePath("/catalogue");
}

export async function supprimerAnimationCatalogue(form: FormData) {
  await exigerUtilisateur(["admin"]);
  const { supprimerCreation } = await import("./studio");
  await supprimerCreation(String(form.get("slug") ?? ""));
  revalidatePath("/admin");
}

/** L'administrateur change la formule d'une pharmacie (geste commercial, correction) : 0 a 12 mois. */
export async function changerFormulePharmacie(form: FormData) {
  await exigerUtilisateur(["admin"]);
  const id = Number(form.get("pharmacie"));
  const formule = String(form.get("formule") ?? "");
  const mois = Number(form.get("mois") ?? 1);
  if (!Number.isInteger(id) || !(formule in FORMULES) || !Number.isInteger(mois) || mois < 1 || mois > 12) return;
  const fin = formule === "gratuite" ? null : new Date(Date.now() + mois * 30 * 86400e3).toISOString().slice(0, 10);
  await executer("UPDATE pharmacies SET formule = ?, abonnement_expire = ? WHERE id = ?", formule, fin, id);
  revalidatePath("/", "layout");
}

/** L'administrateur annule un paiement resté en attente, quelle que soit la pharmacie. */
export async function annulerPaiementAdmin(form: FormData) {
  await exigerUtilisateur(["admin"]);
  await executer("UPDATE paiements SET statut = 'annule' WHERE id = ? AND statut = 'en_attente'", Number(form.get("paiement")));
  revalidatePath("/abonnement");
  revalidatePath("/admin");
}
