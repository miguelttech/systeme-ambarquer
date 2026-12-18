"use server";
/** Actions serveur : comptes, reglages de la croix, favoris, chargement confirme. */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { executer, horodatage, inserer, un } from "@/lib/db";
import { exigerUtilisateur, fermerSession, ouvrirSession } from "@/lib/auth";
import { hacherMotDePasse, verifierMotDePasse } from "@/lib/motdepasse";
import { estMontage } from "@/lib/croix";

export type EtatFormulaire = { erreur?: string } | undefined;

export async function connexion(_: EtatFormulaire, form: FormData): Promise<EtatFormulaire> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const motDePasse = String(form.get("mot_de_passe") ?? "");
  const u = await un<{ id: number; mot_de_passe: string }>("SELECT id, mot_de_passe FROM utilisateurs WHERE email = ?", email);
  if (!u || !verifierMotDePasse(motDePasse, u.mot_de_passe)) {
    return { erreur: "E-mail ou mot de passe incorrect." };
  }
  await ouvrirSession(u.id);
  redirect("/accueil");
}

export async function inscription(_: EtatFormulaire, form: FormData): Promise<EtatFormulaire> {
  const pharmacie = String(form.get("pharmacie") ?? "").trim();
  const ville = String(form.get("ville") ?? "").trim();
  const nom = String(form.get("nom") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const motDePasse = String(form.get("mot_de_passe") ?? "");
  if (!pharmacie || !nom || !email) return { erreur: "Merci de remplir tous les champs." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { erreur: "L'adresse e-mail n'est pas valide." };
  if (motDePasse.length < 8) return { erreur: "Le mot de passe doit contenir au moins 8 caractères." };
  if (await un("SELECT 1 AS x FROM utilisateurs WHERE email = ?", email))
    return { erreur: "Un compte existe déjà avec cette adresse e-mail." };
  const p = await inserer("INSERT INTO pharmacies (nom, ville) VALUES (?, ?)", pharmacie, ville);
  const u = await inserer("INSERT INTO utilisateurs (email, mot_de_passe, nom, role, pharmacie_id) VALUES (?, ?, ?, 'gerant', ?)",
    email, hacherMotDePasse(motDePasse), nom, p);
  await ouvrirSession(u);
  redirect("/accueil");
}

export async function deconnexion() {
  await fermerSession();
  redirect("/connexion");
}

export async function changerMontage(form: FormData) {
  const u = await exigerUtilisateur(["gerant"]);
  const montage = String(form.get("montage"));
  if (!estMontage(montage)) return;
  await executer("UPDATE pharmacies SET montage = ? WHERE id = ?", montage, u.pharmacie_id);
  revalidatePath("/", "layout");
}

export async function basculerFavori(animationId: number) {
  const u = await exigerUtilisateur();
  const retire = await executer("DELETE FROM favoris WHERE utilisateur_id = ? AND animation_id = ?", u.id, animationId);
  if (!retire) await executer("INSERT INTO favoris (utilisateur_id, animation_id) VALUES (?, ?)", u.id, animationId);
  revalidatePath("/catalogue");
}

/** Etape 5 du deploiement : l'utilisateur confirme avoir charge les .BIN dans Proteus. */
export async function confirmerChargement(generationId: number) {
  const u = await exigerUtilisateur();
  await executer("UPDATE generations SET statut = 'chargee', chargee_le = ? WHERE id = ? AND pharmacie_id = ?",
    horodatage(), generationId, u.pharmacie_id);
  revalidatePath("/", "layout");
}
