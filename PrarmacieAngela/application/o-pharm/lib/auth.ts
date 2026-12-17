/** Sessions par cookie (jeton aleatoire stocke en base). */
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const COOKIE = "opharm_session";
const DUREE_JOURS = 7;

export type Role = "gerant" | "employe" | "admin";

export type Utilisateur = {
  id: number;
  email: string;
  nom: string;
  role: Role;
  pharmacie_id: number | null;
  pharmacie_nom: string | null;
  formule: string | null;
  montage: string | null;
  abonnement_expire: string | null;
};

export async function ouvrirSession(utilisateurId: number) {
  const jeton = randomBytes(32).toString("hex");
  const expire = new Date(Date.now() + DUREE_JOURS * 86400e3);
  db.prepare("INSERT INTO sessions (jeton, utilisateur_id, expire_le) VALUES (?, ?, ?)").run(
    jeton, utilisateurId, expire.toISOString(),
  );
  (await cookies()).set(COOKIE, jeton, { httpOnly: true, sameSite: "lax", path: "/", expires: expire });
}

export async function fermerSession() {
  const c = await cookies();
  const jeton = c.get(COOKIE)?.value;
  if (jeton) db.prepare("DELETE FROM sessions WHERE jeton = ?").run(jeton);
  c.delete(COOKIE);
}

export async function utilisateurCourant(): Promise<Utilisateur | null> {
  const jeton = (await cookies()).get(COOKIE)?.value;
  if (!jeton) return null;
  const u = db
    .prepare(
      `SELECT u.id, u.email, u.nom, u.role, u.pharmacie_id, p.nom AS pharmacie_nom, p.formule, p.montage,
              p.abonnement_expire
       FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id
       LEFT JOIN pharmacies p ON p.id = u.pharmacie_id
       WHERE s.jeton = ? AND s.expire_le > ?`,
    )
    .get(jeton, new Date().toISOString()) as Utilisateur | undefined;
  return u ?? null;
}

/** Pour les pages reservees : redirige vers la connexion si besoin. */
export async function exigerUtilisateur(roles?: Role[]): Promise<Utilisateur> {
  const u = await utilisateurCourant();
  if (!u) redirect("/connexion");
  if (roles && !roles.includes(u.role)) redirect("/accueil");
  return u;
}
