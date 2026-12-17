"use server";
/**
 * Actions serveur du Studio.
 * - Gérant / employé : créations privées à la pharmacie (RG6).
 * - Administrateur : animations ajoutées au catalogue (slug « atelier-… »), visibles de toutes les pharmacies.
 */
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { exigerUtilisateur } from "@/lib/auth";
import { CATEGORIES, FORMULES } from "@/lib/catalogue";
import { DUREES_STUDIO, MAX_STUDIO, type Trame } from "@/lib/croix";

export type ResultatStudio = { ok: true; slug: string } | { ok: false; erreur: string };

const MOTIF_LIGNE = /^[.#]{16}$/;

type Donnees = {
  slug?: string;
  titre: string;
  trames: Trame[];
  dureeImageMs: number;
  categorie?: string;
  formule?: string;
  description?: string;
};

function verifier(d: Donnees): string | null {
  if (!String(d.titre ?? "").trim()) return "Donnez un titre à votre animation.";
  if (!(DUREES_STUDIO as readonly number[]).includes(d.dureeImageMs)) return "Vitesse inconnue.";
  if (!Array.isArray(d.trames) || d.trames.length < 1 || d.trames.length > MAX_STUDIO)
    return `Une animation compte de 1 à ${MAX_STUDIO} images.`;
  for (const t of d.trames)
    if (!Array.isArray(t) || t.length !== 16 || !t.every((l) => typeof l === "string" && MOTIF_LIGNE.test(l)))
      return "Image invalide : 16 lignes de 16 LED attendues.";
  return null;
}

export async function enregistrerCreation(d: Donnees): Promise<ResultatStudio> {
  const u = await exigerUtilisateur(["gerant", "employe", "admin"]);
  const erreur = verifier(d);
  if (erreur) return { ok: false, erreur };
  const titre = d.titre.trim().slice(0, 60);
  const json = JSON.stringify(d.trames);
  const nb = d.trames.length;

  if (u.role === "admin") {
    const categorie = d.categorie && CATEGORIES[d.categorie] ? d.categorie : "effets";
    const formule = d.formule && d.formule in FORMULES ? d.formule : "gratuite";
    const description = String(d.description ?? "").trim().slice(0, 240) || `${nb} image${nb > 1 ? "s" : ""}, ajoutée par l'administration.`;
    if (d.slug) {
      const r = db
        .prepare(
          `UPDATE animations SET titre = ?, description = ?, categorie = ?, formule = ?, trames = ?, duree_image_ms = ?,
           prix = CASE WHEN ? = 'gratuite' THEN 0 ELSE prix END, editee = 1 WHERE slug = ? AND origine = 'catalogue'`,
        )
        .run(titre, description, categorie, formule, json, d.dureeImageMs, formule, d.slug);
      if (Number(r.changes) === 0) return { ok: false, erreur: "Animation introuvable." };
      revalidatePath("/", "layout");
      return { ok: true, slug: d.slug };
    }
    const slug = "atelier-" + randomBytes(4).toString("hex");
    db.prepare(
      `INSERT INTO animations (slug, titre, description, categorie, formule, prix, trames, duree_image_ms, origine)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'catalogue')`,
    ).run(slug, titre, description, categorie, formule, json, d.dureeImageMs);
    revalidatePath("/", "layout");
    return { ok: true, slug };
  }

  if (!u.pharmacie_id) return { ok: false, erreur: "Ce compte n'est rattaché à aucune pharmacie." };
  const allumees = d.trames.filter((t) => t.some((l) => l.includes("#"))).length;
  const description = `Création de ${u.pharmacie_nom ?? "la pharmacie"} · ${nb} image${nb > 1 ? "s" : ""}${allumees === 0 ? " (vide)" : ""}`;
  if (d.slug) {
    const r = db
      .prepare(
        "UPDATE animations SET titre = ?, description = ?, trames = ?, duree_image_ms = ? WHERE slug = ? AND origine = 'creation' AND pharmacie_id = ?",
      )
      .run(titre, description, json, d.dureeImageMs, d.slug, u.pharmacie_id);
    if (Number(r.changes) === 0) return { ok: false, erreur: "Création introuvable." };
    revalidatePath("/", "layout");
    return { ok: true, slug: d.slug };
  }
  const slug = "creation-" + randomBytes(5).toString("hex");
  db.prepare(
    `INSERT INTO animations (slug, titre, description, categorie, formule, prix, trames, duree_image_ms, origine, pharmacie_id)
     VALUES (?, ?, ?, 'creations', 'gratuite', 0, ?, ?, 'creation', ?)`,
  ).run(slug, titre, description, json, d.dureeImageMs, u.pharmacie_id);
  revalidatePath("/", "layout");
  return { ok: true, slug };
}

/** Supprime une création de la pharmacie, ou (administrateur) une animation ajoutée au catalogue depuis le Studio. */
export async function supprimerCreation(slug: string): Promise<ResultatStudio> {
  const u = await exigerUtilisateur(["gerant", "employe", "admin"]);
  const a = (
    u.role === "admin"
      ? db.prepare("SELECT id FROM animations WHERE slug = ? AND origine = 'catalogue' AND slug LIKE 'atelier-%'").get(slug)
      : db.prepare("SELECT id FROM animations WHERE slug = ? AND origine = 'creation' AND pharmacie_id = ?").get(slug, u.pharmacie_id ?? -1)
  ) as { id: number } | undefined;
  if (!a) return { ok: false, erreur: "Animation introuvable, ou fournie avec le catalogue (non supprimable)." };
  for (const t of ["generations", "favoris", "creneaux", "achats"]) db.prepare(`DELETE FROM ${t} WHERE animation_id = ?`).run(a.id);
  db.prepare("UPDATE pharmacies SET garde_animation_id = NULL WHERE garde_animation_id = ?").run(a.id);
  db.prepare("UPDATE paiements SET animation_id = NULL WHERE animation_id = ?").run(a.id);
  db.prepare("DELETE FROM animations WHERE id = ?").run(a.id);
  revalidatePath("/", "layout");
  return { ok: true, slug };
}
