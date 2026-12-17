/** Hachage des mots de passe (scrypt + sel aleatoire), sans dependance. */
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hacherMotDePasse(motDePasse: string): string {
  const sel = randomBytes(16).toString("hex");
  const hache = scryptSync(motDePasse, sel, 64).toString("hex");
  return `${sel}:${hache}`;
}

export function verifierMotDePasse(motDePasse: string, stocke: string): boolean {
  const [sel, hache] = stocke.split(":");
  if (!sel || !hache) return false;
  const attendu = Buffer.from(hache, "hex");
  const calcule = scryptSync(motDePasse, sel, 64);
  return attendu.length === calcule.length && timingSafeEqual(attendu, calcule);
}
