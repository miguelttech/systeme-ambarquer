import { redirect } from "next/navigation";
import { utilisateurCourant } from "@/lib/auth";
import { FormulaireConnexion } from "@/components/FormulaireCompte";
import { PageCompte } from "@/components/PageCompte";

export default async function Connexion() {
  if (await utilisateurCourant()) redirect("/accueil");
  return (
    <PageCompte titre="Bon retour" sousTitre="Connectez-vous pour piloter votre croix.">
      <FormulaireConnexion />
    </PageCompte>
  );
}
