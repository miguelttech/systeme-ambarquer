import Link from "next/link";
import { estMontage, MAX_STUDIO, MONTAGES } from "@/lib/croix";
import { apercuLeger } from "@/lib/apercu";
import { exigerUtilisateur } from "@/lib/auth";
import { nombre, tous } from "@/lib/db";
import { CATEGORIES, FORMULES, formaterPrix, listerAnimations, type Formule } from "@/lib/catalogue";
import { majAnimationCatalogue, supprimerAnimationCatalogue } from "@/app/actions/gestion";
import { PencilLine, Plus, Trash2 } from "lucide-react";
import { CroixLed } from "@/components/CroixLed";
import { BoutonConfirmer } from "@/components/BoutonConfirmer";

const fcfa = (v: number) => `${v.toLocaleString("fr-FR").replace(/\u202f| /g, " ")} FCFA`;

export default async function Administration() {
  await exigerUtilisateur(["admin"]);
  const [nbPharmacies, nbUtilisateurs, nbGenerations, revenus] = await Promise.all([
    nombre("SELECT COUNT(*) AS n FROM pharmacies"),
    nombre("SELECT COUNT(*) AS n FROM utilisateurs"),
    nombre("SELECT COUNT(*) AS n FROM generations"),
    nombre("SELECT COALESCE(SUM(montant),0) AS n FROM paiements WHERE statut = 'confirme'"),
  ]);
  const stats = [
    { nom: "Pharmacies", val: nbPharmacies },
    { nom: "Utilisateurs", val: nbUtilisateurs },
    { nom: "Fichiers générés", val: nbGenerations },
    { nom: "Revenus simulés", val: fcfa(revenus) },
  ];
  const catalogue = (await listerAnimations({})).filter((a) => a.origine === "catalogue");
  const pharmacies = await tous<{ id: number; nom: string; ville: string; formule: Formule; montage: string; abonnement_expire: string | null; membres: number; generations: number; creations: number }>(
      `SELECT p.id, p.nom, p.ville, p.formule, p.montage, p.abonnement_expire,
              (SELECT CAST(COUNT(*) AS INTEGER) FROM utilisateurs u WHERE u.pharmacie_id = p.id) AS membres,
              (SELECT CAST(COUNT(*) AS INTEGER) FROM generations g WHERE g.pharmacie_id = p.id) AS generations,
              (SELECT CAST(COUNT(*) AS INTEGER) FROM animations a WHERE a.pharmacie_id = p.id) AS creations
       FROM pharmacies p ORDER BY p.nom`);
  const paiements = await tous<{ id: number; objet: string; formule: string | null; montant: number; moyen: string; statut: string; cree_le: string; pharmacie: string; titre: string | null }>(
      `SELECT p.id, p.objet, p.formule, p.montant, p.moyen, p.statut, p.cree_le, ph.nom AS pharmacie, a.titre
       FROM paiements p JOIN pharmacies ph ON ph.id = p.pharmacie_id LEFT JOIN animations a ON a.id = p.animation_id
       ORDER BY p.id DESC LIMIT 15`);

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="surtitre">Catalogue, prix et pharmacies</p>
          <h1 className="titre-page mt-2">Administration</h1>
        </div>
        <Link href="/studio" className="btn-principal"><Plus size={18} /> Studio de création</Link>
      </header>

      <dl className="-mt-4 grid grid-cols-2 divide-bordure rounded-xl border border-bordure bg-surface sm:grid-cols-4 sm:divide-x">
        {stats.map((s) => (
          <div key={s.nom} className="flex items-baseline justify-between gap-3 px-4 py-3">
            <dt className="text-[13px] text-secondaire">{s.nom}</dt>
            <dd className="text-[20px] font-semibold">{s.val}</dd>
          </div>
        ))}
      </dl>

      <section>
        <div className="entete-section">
          <h2>Catalogue <span className="tabular-nums text-[14px] font-normal text-secondaire">{catalogue.length}</span></h2>
          <span className="text-[14px] text-secondaire">Formule minimale et prix à l&apos;unité ; une animation gratuite a un prix nul.</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <thead className="text-secondaire">
              <tr className="border-b border-bordure">
                <th className="py-2 font-medium">Aperçu</th><th className="py-2 font-medium">Animation</th><th className="py-2 font-medium">Catégorie</th>
                <th className="py-2 font-medium">Images</th><th className="py-2 font-medium">Formule et prix</th><th className="py-2 font-medium">Utilisée</th><th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {catalogue.map((a) => (
                <tr key={a.id} className="border-b border-bordure last:border-0">
                  <td className="py-2"><div className="boitier w-fit rounded-lg p-1"><CroixLed {...apercuLeger(a.trames, a.duree_image_ms)} taille={48} /></div></td>
                  <td className="py-2 font-semibold"><Link href={`/catalogue/${a.slug}`} className="hover:text-teinte-texte">{a.titre}</Link></td>
                  <td className="py-2">{CATEGORIES[a.categorie] ?? a.categorie}</td>
                  <td className="py-2 tabular-nums">{a.trames.length} × {a.duree_image_ms} ms</td>
                  <td className="py-2">
                    <form action={majAnimationCatalogue} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={a.id} />
                      <select name="formule" defaultValue={a.formule} className="champ h-10 w-36 py-0" aria-label={`Formule de ${a.titre}`}>
                        {(Object.keys(FORMULES) as Formule[]).map((f) => <option key={f} value={f}>{FORMULES[f].nom}</option>)}
                      </select>
                      <input name="prix" type="number" min={0} step={100} defaultValue={a.prix} className="champ h-10 w-28 py-0 tabular-nums" aria-label={`Prix de ${a.titre}`} />
                      <button className="btn-secondaire h-10 px-3 text-[13px]">OK</button>
                    </form>
                  </td>
                  <td className="py-2 tabular-nums">{a.popularite}</td>
                  <td className="py-2 text-right">
                    <div className="flex justify-end gap-1">
                      {a.trames.length <= MAX_STUDIO && (
                        <Link href={`/studio?creation=${a.slug}`} className="rounded-lg p-2 text-secondaire hover:bg-surface-2 hover:text-texte" title="Modifier dans le Studio" aria-label={`Modifier ${a.titre}`}>
                          <PencilLine size={16} />
                        </Link>
                      )}
                      {a.slug.startsWith("atelier-") && (
                        <form action={supprimerAnimationCatalogue}>
                          <input type="hidden" name="slug" value={a.slug} />
                          <BoutonConfirmer message={`Supprimer « ${a.titre} » du catalogue ?`} className="rounded-lg p-2 text-erreur hover:bg-erreur/10" title="Supprimer" aria-label={`Supprimer ${a.titre}`}><Trash2 size={16} /></BoutonConfirmer>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="entete-section"><h2>Pharmacies</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-[14px]">
            <thead className="text-secondaire">
              <tr className="border-b border-bordure">
                <th className="py-2 font-medium">Pharmacie</th><th className="py-2 font-medium">Formule</th><th className="py-2 font-medium">Montage</th>
                <th className="py-2 font-medium">Membres</th><th className="py-2 font-medium">Fichiers</th><th className="py-2 font-medium">Créations</th>
              </tr>
            </thead>
            <tbody>
              {pharmacies.map((p) => (
                <tr key={p.id} className="border-b border-bordure last:border-0">
                  <td className="py-3"><b>{p.nom}</b><span className="text-secondaire"> · {p.ville || "—"}</span></td>
                  <td className="py-3">{FORMULES[p.formule]?.nom}{p.abonnement_expire && <span className="text-secondaire"> (→ {new Date(p.abonnement_expire).toLocaleDateString("fr-FR")})</span>}</td>
                  <td className="py-3">{MONTAGES[estMontage(p.montage) ? p.montage : "un-compteur"].court}</td>
                  <td className="py-3 tabular-nums">{p.membres}</td>
                  <td className="py-3 tabular-nums">{p.generations}</td>
                  <td className="py-3 tabular-nums">{p.creations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="entete-section"><h2>Derniers paiements</h2><span className="text-[14px] text-secondaire">simulés</span></div>
        {paiements.length === 0 ? (
          <p className="mt-2 text-secondaire">Aucun paiement.</p>
        ) : (
          <ul className="divide-y divide-bordure text-[14px]">
            {paiements.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="tabular-nums text-[13px] text-secondaire">{new Date(p.cree_le + "Z").toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
                <span className="font-semibold">{p.pharmacie}</span>
                <span className="flex-1">{p.objet === "abonnement" ? `Formule ${FORMULES[p.formule as Formule]?.nom}` : p.titre}</span>
                <span className="tabular-nums">{formaterPrix(p.montant)}</span>
                <span className={`badge ${p.statut === "confirme" ? "bg-emeraude-50 text-teinte-texte" : "bg-surface-2 text-secondaire"}`}>{p.statut === "confirme" ? "Confirmé" : p.statut === "annule" ? "Annulé" : "En attente"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
