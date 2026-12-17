import { redirect } from "next/navigation";
import { utilisateurCourant } from "@/lib/auth";
import { FormulaireInscription } from "@/components/FormulaireCompte";
import { PageCompte } from "@/components/PageCompte";

export default async function Inscription() {
  if (await utilisateurCourant()) redirect("/accueil");
  return (
    <PageCompte titre="Inscrire ma pharmacie" sousTitre="Trois étapes, et votre croix est prête à recevoir ses animations.">
      <FormulaireInscription />
    </PageCompte>
  );
}
