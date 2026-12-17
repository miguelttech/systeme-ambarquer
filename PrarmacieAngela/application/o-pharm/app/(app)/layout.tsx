import { exigerUtilisateur } from "@/lib/auth";
import { db } from "@/lib/db";
import { CATEGORIES, SEUIL_LONGUE_MS } from "@/lib/catalogue";
import { Coque } from "@/components/Coque";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await exigerUtilisateur();
  const p = u.pharmacie_id ?? -1;
  const nombre = (sql: string, ...args: (string | number)[]) => (db.prepare(sql).get(...args) as { n: number }).n;

  const compteurs = {
    catalogue: nombre("SELECT COUNT(*) AS n FROM animations WHERE origine = 'catalogue'"),
    longues: nombre(`SELECT COUNT(*) AS n FROM animations WHERE origine = 'catalogue' AND json_array_length(trames) * duree_image_ms >= ${SEUIL_LONGUE_MS}`),
    favoris: nombre("SELECT COUNT(*) AS n FROM favoris WHERE utilisateur_id = ?", u.id),
    creations: nombre("SELECT COUNT(*) AS n FROM animations WHERE origine = 'creation' AND pharmacie_id = ?", p),
    aCharger: nombre("SELECT COUNT(*) AS n FROM generations WHERE pharmacie_id = ? AND statut = 'telechargee'", p),
  };
  const parCategorie = db
    .prepare("SELECT categorie, COUNT(*) AS n FROM animations WHERE origine = 'catalogue' GROUP BY categorie")
    .all() as { categorie: string; n: number }[];
  const categories = Object.entries(CATEGORIES).map(([id, nom]) => ({
    id,
    nom,
    nombre: parCategorie.find((c) => c.categorie === id)?.n ?? 0,
  }));

  return (
    <Coque
      infos={{ nom: u.nom, pharmacie: u.pharmacie_nom, role: u.role, montage: u.montage, compteurs, categories }}
    >
      {children}
    </Coque>
  );
}
