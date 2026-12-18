import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerUtilisateur } from "@/lib/auth";
import { achatsDe, aLeDroit, CATEGORIES, FORMULES, trouverAnimation } from "@/lib/catalogue";
import { dureesPossibles, estMontage, MAX_STUDIO, MONTAGES } from "@/lib/croix";
import { Studio, type InitialStudio } from "@/components/Studio";

/**
 * Studio.
 * - ?creation=<slug> : modifier une création de la pharmacie (ou, pour l'administrateur, une animation du catalogue) ;
 * - ?depuis=<slug>   : nouvelle animation qui part d'une copie d'une animation accessible.
 */
export default async function PageStudio({ searchParams }: { searchParams: Promise<{ creation?: string; depuis?: string }> }) {
  const u = await exigerUtilisateur(["gerant", "employe", "admin"]);
  const achats = await achatsDe(u.pharmacie_id);
  const admin = u.role === "admin";
  const montage = estMontage(u.montage) ? u.montage : "un-compteur";
  const { creation, depuis } = await searchParams;

  let initial: InitialStudio | undefined;
  let supprimable = false;
  const source = creation ?? depuis;
  if (source) {
    const a = (await trouverAnimation(source, u.pharmacie_id));
    if (!a) notFound();
    if (creation && !(admin ? a.origine === "catalogue" : a.origine === "creation")) notFound();
    if (depuis && !aLeDroit(u, a, achats).ok) notFound();
    if (a.trames.length > MAX_STUDIO)
      return (
        <div className="max-w-xl space-y-4">
          <h1 className="titre-page">Trop longue pour le Studio</h1>
          <p className="text-secondaire">
            « {a.titre} » compte {a.trames.length} images ; le Studio en modifie {MAX_STUDIO} au plus. Elle se publie telle quelle
            depuis sa fiche.
          </p>
          <Link href={`/catalogue/${a.slug}`} className="btn-secondaire">Revenir à la fiche</Link>
        </div>
      );
    initial = {
      slug: creation ? a.slug : undefined,
      titre: creation ? a.titre : `${a.titre} (copie)`.slice(0, 60),
      trames: a.trames,
      dureeMs: a.duree_image_ms,
      categorie: a.origine === "catalogue" ? a.categorie : undefined,
      formule: a.formule,
      description: admin ? a.description : undefined,
    };
    supprimable = !!creation && (admin ? a.slug.startsWith("atelier-") : true);
  }

  return (
    <Studio
      key={source ?? "nouvelle"}
      admin={admin}
      nomMontage={admin ? "catalogue" : MONTAGES[montage].nom}
      capaciteMs={admin ? null : MONTAGES[montage].capaciteMs}
      maxStudio={MAX_STUDIO}
      durees={admin ? dureesPossibles(null) : dureesPossibles(montage)}
      categories={Object.entries(CATEGORIES).map(([id, nom]) => ({ id, nom }))}
      formules={Object.entries(FORMULES).map(([id, f]) => ({ id, nom: f.nom }))}
      initial={initial}
      supprimable={supprimable}
      retour={source ? `/catalogue/${source}` : admin ? "/admin" : "/catalogue"}
    />
  );
}
