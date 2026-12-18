import { exigerUtilisateur } from "@/lib/auth";
import { nombre, tous } from "@/lib/db";
import { CATEGORIES, SEUIL_LONGUE_MS } from "@/lib/catalogue";
import { Coque } from "@/components/Coque";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await exigerUtilisateur();
  const p = u.pharmacie_id ?? -1;
  const [catalogue, longues, favoris, creations, aCharger, parCategorie] = await Promise.all([
    nombre("SELECT COUNT(*) AS n FROM animations WHERE origine = 'catalogue'"),
    nombre(`SELECT COUNT(*) AS n FROM animations WHERE origine = 'catalogue' AND nb_images * duree_image_ms >= ${SEUIL_LONGUE_MS}`),
    nombre("SELECT COUNT(*) AS n FROM favoris WHERE utilisateur_id = ?", u.id),
    nombre("SELECT COUNT(*) AS n FROM animations WHERE origine = 'creation' AND pharmacie_id = ?", p),
    nombre("SELECT COUNT(*) AS n FROM generations WHERE pharmacie_id = ? AND statut = 'telechargee'", p),
    tous<{ categorie: string; n: number }>("SELECT categorie, COUNT(*) AS n FROM animations WHERE origine = 'catalogue' GROUP BY categorie"),
  ]);
  const compteurs = { catalogue, longues, favoris, creations, aCharger };
  const categories = Object.entries(CATEGORIES).map(([id, nom]) => ({
    id,
    nom,
    nombre: Number(parCategorie.find((c) => c.categorie === id)?.n ?? 0),
  }));

  return (
    <Coque
      infos={{ nom: u.nom, pharmacie: u.pharmacie_nom, role: u.role, montage: u.montage, compteurs, categories }}
    >
      {children}
    </Coque>
  );
}
