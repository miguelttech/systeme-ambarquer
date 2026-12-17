"use server";
/** Actions serveur du Studio : enregistrer et supprimer une creation (RG6 : privee a la pharmacie). */
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { exigerUtilisateur } from "@/lib/auth";
import { maxImages, type Trame } from "@/lib/croix";

export type ResultatStudio = { ok: true; slug: string } | { ok: false; erreur: string };

const MOTIF_LIGNE = /^[.#]{16}$/;

export async function enregistrerCreation(donnees: { slug?: string; titre: string; trames: Trame[] }): Promise<ResultatStudio> {
  const u = await exigerUtilisateur(["gerant", "employe"]);
  if (!u.pharmacie_id) return { ok: false, erreur: "Ce compte n'est rattaché à aucune pharmacie." };

  // RG7 : tout parametre est valide cote serveur
  const titre = String(donnees.titre ?? "").trim().slice(0, 60);
  if (!titre) return { ok: false, erreur: "Donnez un titre à votre animation." };
  const trames = donnees.trames;
  const max = maxImages("deux-compteurs"); // images de 256 ms dessinees dans le Studio
  if (!Array.isArray(trames) || trames.length < 1 || trames.length > max)
    return { ok: false, erreur: `Une animation compte de 1 à ${max} images.` };
  for (const t of trames)
    if (!Array.isArray(t) || t.length !== 16 || !t.every((l) => typeof l === "string" && MOTIF_LIGNE.test(l)))
      return { ok: false, erreur: "Image invalide : 16 lignes de 16 LED attendues." };

  const nb = trames.filter((t) => t.some((l) => l.includes("#"))).length;
  const description = `Création de ${u.pharmacie_nom ?? "la pharmacie"} · ${trames.length} image${trames.length > 1 ? "s" : ""}${nb === 0 ? " (vide)" : ""}`;
  const json = JSON.stringify(trames);

  if (donnees.slug) {
    const r = db
      .prepare(
        "UPDATE animations SET titre = ?, description = ?, trames = ? WHERE slug = ? AND origine = 'creation' AND pharmacie_id = ?",
      )
      .run(titre, description, json, donnees.slug, u.pharmacie_id);
    if (Number(r.changes) === 0) return { ok: false, erreur: "Création introuvable." };
    revalidatePath("/", "layout");
    return { ok: true, slug: donnees.slug };
  }

  const slug = "creation-" + randomBytes(5).toString("hex");
  db.prepare(
    `INSERT INTO animations (slug, titre, description, categorie, formule, prix, trames, origine, pharmacie_id)
     VALUES (?, ?, ?, 'creations', 'gratuite', 0, ?, 'creation', ?)`,
  ).run(slug, titre, description, json, u.pharmacie_id);
  revalidatePath("/", "layout");
  return { ok: true, slug };
}

export async function supprimerCreation(slug: string): Promise<ResultatStudio> {
  const u = await exigerUtilisateur(["gerant", "employe"]);
  const a = db
    .prepare("SELECT id FROM animations WHERE slug = ? AND origine = 'creation' AND pharmacie_id = ?")
    .get(slug, u.pharmacie_id ?? -1) as { id: number } | undefined;
  if (!a) return { ok: false, erreur: "Création introuvable." };
  // l'historique des generations garde une trace : on le detache avant suppression
  db.prepare("DELETE FROM generations WHERE animation_id = ?").run(a.id);
  db.prepare("DELETE FROM favoris WHERE animation_id = ?").run(a.id);
  db.prepare("DELETE FROM animations WHERE id = ?").run(a.id);
  revalidatePath("/", "layout");
  return { ok: true, slug };
}
