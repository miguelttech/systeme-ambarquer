import Link from "next/link";
import { UserMinus } from "lucide-react";
import { exigerUtilisateur } from "@/lib/auth";
import { db } from "@/lib/db";
import { FORMULES, type Formule } from "@/lib/catalogue";
import { MONTAGES, type Montage } from "@/lib/croix";
import { ajouterEmploye, changerMotDePasse, majPharmacie, majProfil, retirerEmploye } from "@/app/actions/gestion";
import { deconnexion } from "@/app/actions/compte";
import { FormulaireEtat } from "@/components/FormulaireEtat";
import { ChoixTheme } from "@/components/ChoixTheme";
import { BoutonConfirmer } from "@/components/BoutonConfirmer";

export default async function Parametres() {
  const u = await exigerUtilisateur();
  const gerant = u.role === "gerant";
  const pharma = u.pharmacie_id
    ? (db.prepare("SELECT nom, ville, telephone FROM pharmacies WHERE id = ?").get(u.pharmacie_id) as { nom: string; ville: string; telephone: string })
    : null;
  const equipe = u.pharmacie_id
    ? (db
        .prepare("SELECT id, nom, email, role, cree_le FROM utilisateurs WHERE pharmacie_id = ? ORDER BY role DESC, nom")
        .all(u.pharmacie_id) as { id: number; nom: string; email: string; role: string; cree_le: string }[])
    : [];

  return (
    <div className="space-y-14">
      <header>
        <h1 className="titre-page">Paramètres</h1>
        <p className="text-secondaire">Profil, pharmacie, équipe et affichage.</p>
      </header>

      <div className="grid gap-14 xl:grid-cols-2">
        <section>
          <div className="entete-section"><h2>Mon profil</h2></div>
          <p className="mt-1 text-[14px] text-secondaire">
            {u.email} · {gerant ? "gérant" : u.role === "employe" ? "employé" : "administrateur"}
          </p>
          <FormulaireEtat action={majProfil} bouton="Enregistrer" className="mt-4 space-y-4">
            <div>
              <label className="etiquette" htmlFor="nom">Nom et prénom</label>
              <input className="champ" id="nom" name="nom" defaultValue={u.nom} required maxLength={80} />
            </div>
          </FormulaireEtat>
          <h3 className="mt-8 text-[18px] font-semibold">Changer de mot de passe</h3>
          <FormulaireEtat action={changerMotDePasse} bouton="Modifier le mot de passe" className="mt-3 space-y-4" reinitialiser>
            <div>
              <label className="etiquette" htmlFor="actuel">Mot de passe actuel</label>
              <input className="champ" id="actuel" name="actuel" type="password" autoComplete="current-password" required />
            </div>
            <div>
              <label className="etiquette" htmlFor="nouveau">Nouveau mot de passe (8 caractères minimum)</label>
              <input className="champ" id="nouveau" name="nouveau" type="password" autoComplete="new-password" minLength={8} required />
            </div>
          </FormulaireEtat>
        </section>

        {pharma && (
          <section>
          <div className="entete-section"><h2>Ma pharmacie</h2></div>
            <p className="mt-1 text-[14px] text-secondaire">
              Formule {FORMULES[(u.formule ?? "gratuite") as Formule].nom} ·{" "}
              {MONTAGES[(u.montage ?? "un-compteur") as Montage].nom} ·{" "}
              <Link href="/ma-croix" className="font-semibold text-teinte-texte hover:underline">Ma croix</Link>
            </p>
            {gerant ? (
              <FormulaireEtat action={majPharmacie} bouton="Enregistrer la pharmacie" className="mt-4 space-y-4">
                <div>
                  <label className="etiquette" htmlFor="pnom">Nom</label>
                  <input className="champ" id="pnom" name="nom" defaultValue={pharma.nom} required maxLength={80} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="etiquette" htmlFor="ville">Ville</label>
                    <input className="champ" id="ville" name="ville" defaultValue={pharma.ville} maxLength={60} />
                  </div>
                  <div>
                    <label className="etiquette" htmlFor="tel">Téléphone</label>
                    <input className="champ tabular-nums" id="tel" name="telephone" defaultValue={pharma.telephone} inputMode="tel" />
                  </div>
                </div>
              </FormulaireEtat>
            ) : (
              <dl className="mt-4 space-y-1 text-[14px]">
                <div><dt className="inline text-secondaire">Nom : </dt><dd className="inline">{pharma.nom}</dd></div>
                <div><dt className="inline text-secondaire">Ville : </dt><dd className="inline">{pharma.ville || "—"}</dd></div>
                <p className="pt-2 text-[14px] text-secondaire">Seul le gérant peut modifier ces informations.</p>
              </dl>
            )}
          </section>
        )}
      </div>

      {pharma && (
        <section>
          <div className="entete-section"><h2>Équipe</h2></div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[14px]">
              <thead className="text-secondaire">
                <tr className="border-b border-bordure">
                  <th className="py-2 font-medium">Nom</th><th className="py-2 font-medium">E-mail</th><th className="py-2 font-medium">Rôle</th><th />
                </tr>
              </thead>
              <tbody>
                {equipe.map((m) => (
                  <tr key={m.id} className="border-b border-bordure last:border-0">
                    <td className="py-3 font-semibold">{m.nom}{m.id === u.id && <span className="text-secondaire"> (vous)</span>}</td>
                    <td className="py-3 tabular-nums text-[13px]">{m.email}</td>
                    <td className="py-3">
                      <span className={`badge ${m.role === "gerant" ? "bg-emeraude-50 text-teinte-texte" : "bg-surface-2"}`}>{m.role === "gerant" ? "Gérant" : "Employé"}</span>
                    </td>
                    <td className="py-3 text-right">
                      {gerant && m.role === "employe" && (
                        <form action={retirerEmploye}>
                          <input type="hidden" name="id" value={m.id} />
                          <BoutonConfirmer message={`Retirer ${m.nom} de l'équipe ? Son accès sera supprimé.`} className="inline-flex items-center gap-1 text-[13px] text-erreur hover:underline"><UserMinus size={15} /> Retirer</BoutonConfirmer>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {gerant && (
            <>
              <h3 className="mt-6 text-[18px] font-semibold">Ajouter un employé</h3>
              <p className="text-[14px] text-secondaire">Il pourra consulter, créer et appliquer des animations, et activer la garde, mais pas acheter.</p>
              <FormulaireEtat action={ajouterEmploye} bouton="Ajouter à l'équipe" className="mt-3 grid gap-4 md:grid-cols-3" reinitialiser>
                <div>
                  <label className="etiquette" htmlFor="enom">Nom et prénom</label>
                  <input className="champ" id="enom" name="nom" required />
                </div>
                <div>
                  <label className="etiquette" htmlFor="eemail">E-mail</label>
                  <input className="champ" id="eemail" name="email" type="email" autoComplete="off" required />
                </div>
                <div>
                  <label className="etiquette" htmlFor="emdp">Mot de passe provisoire</label>
                  <input className="champ" id="emdp" name="mot_de_passe" type="password" autoComplete="new-password" minLength={8} required />
                </div>
              </FormulaireEtat>
            </>
          )}
        </section>
      )}

      <section className="flex flex-wrap items-center justify-between gap-4 border-t border-bordure pt-6">
        <div>
          <h2 className="text-[20px] font-semibold">Affichage</h2>
          <p className="text-[14px] text-secondaire">Thème clair, sombre ou celui du système (mémorisé sur cet appareil).</p>
        </div>
        <div className="flex items-center gap-3">
          <ChoixTheme />
          <form action={deconnexion}><button className="btn-secondaire">Se déconnecter</button></form>
        </div>
      </section>
    </div>
  );
}
