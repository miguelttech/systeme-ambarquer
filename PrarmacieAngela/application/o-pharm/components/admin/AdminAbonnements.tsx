import Link from "next/link";
import { Check } from "lucide-react";
import { tous } from "@/lib/db";
import { FORMULES, formaterPrix, listerAnimations, type Formule } from "@/lib/catalogue";
import { annulerPaiementAdmin, changerFormulePharmacie, prixFormule } from "@/app/actions/gestion";

const fcfa = (n: number) => `${n.toLocaleString("fr-FR").replace(/\u202f| /g, " ")} FCFA`;
const jour = (d: string) => new Date(d).toLocaleDateString("fr-FR");

/** Page « Abonnements » de l'administrateur : formules, abonnements de chaque pharmacie, tous les paiements. */
export async function AdminAbonnements({ statut }: { statut?: string }) {
  const formules = Object.keys(FORMULES) as Formule[];
  const prix = Object.fromEntries(
    await Promise.all(formules.map(async (f) => [f, [await prixFormule(f, "mensuel"), await prixFormule(f, "annuel")]] as const)),
  ) as Record<Formule, [number, number]>;
  const catalogue = (await listerAnimations({})).filter((a) => a.origine === "catalogue");
  const pharmacies = await tous<{ id: number; nom: string; ville: string; formule: Formule; abonnement_expire: string | null; gerant: string | null; paye: number }>(
    `SELECT p.id, p.nom, p.ville, p.formule, p.abonnement_expire,
            (SELECT u.email FROM utilisateurs u WHERE u.pharmacie_id = p.id AND u.role = 'gerant' ORDER BY u.id LIMIT 1) AS gerant,
            (SELECT CAST(COALESCE(SUM(montant), 0) AS INTEGER) FROM paiements x WHERE x.pharmacie_id = p.id AND x.statut = 'confirme') AS paye
     FROM pharmacies p ORDER BY p.nom`);
  const filtre = statut === "en_attente" || statut === "confirme" || statut === "annule" ? statut : "";
  const paiements = await tous<{ id: number; objet: string; formule: string | null; periode: string | null; montant: number; moyen: string; statut: string; cree_le: string; pharmacie: string; titre: string | null }>(
    `SELECT p.id, p.objet, p.formule, p.periode, p.montant, p.moyen, p.statut, p.cree_le, ph.nom AS pharmacie, a.titre
     FROM paiements p JOIN pharmacies ph ON ph.id = p.pharmacie_id LEFT JOIN animations a ON a.id = p.animation_id
     ${filtre ? "WHERE p.statut = ?" : ""} ORDER BY p.id DESC LIMIT 60`,
    ...(filtre ? [filtre] : []));
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const actives = pharmacies.filter((p) => p.formule !== "gratuite" && (!p.abonnement_expire || p.abonnement_expire >= aujourdhui)).length;
  const total = pharmacies.reduce((s, p) => s + Number(p.paye), 0);

  return (
    <div className="space-y-12">
      <header>
        <p className="surtitre">Administration · formules et paiements simulés</p>
        <h1 className="titre-page mt-2">Abonnements</h1>
        <p className="mt-2 max-w-2xl text-secondaire">
          {pharmacies.length} pharmacie{pharmacies.length > 1 ? "s" : ""} · {actives} abonnement{actives > 1 ? "s" : ""} payant{actives > 1 ? "s" : ""} actif{actives > 1 ? "s" : ""} ·{" "}
          {fcfa(total)} encaissés (simulation)
        </p>
      </header>

      <section className="space-y-4">
        <div className="entete-section"><h2>Les formules</h2><span className="text-[14px] text-secondaire">annuel = 12 mois − 15 %</span></div>
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {formules.map((f) => {
            const abonnes = pharmacies.filter((p) => p.formule === f).length;
            const acces = catalogue.filter((a) => FORMULES[a.formule].rang <= FORMULES[f].rang).length;
            return (
              <div key={f} className="carte flex flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[18px] font-semibold">{FORMULES[f].nom}</h3>
                  <span className="badge whitespace-nowrap bg-surface-2 text-secondaire">{abonnes} pharmacie{abonnes > 1 ? "s" : ""}</span>
                </div>
                <p className="mt-2 whitespace-nowrap font-titre text-[24px] font-semibold">
                  {fcfa(prix[f][0])}<span className="text-[14px] font-normal text-secondaire"> / mois</span>
                </p>
                <p className="text-[14px] text-secondaire">{fcfa(prix[f][1])} / an</p>
                <p className="mt-3 flex gap-2 text-[14px] font-semibold"><Check size={16} className="mt-0.5 shrink-0 text-emeraude-600" />{acces} animations du catalogue</p>
              </div>
            );
          })}
        </div>
        <p className="text-[13px] text-secondaire">
          La formule minimale et le prix à l&apos;unité de chaque animation se règlent dans l&apos;<Link href="/admin" className="lien">administration du catalogue</Link>.
        </p>
      </section>

      <section>
        <div className="entete-section"><h2>Abonnement de chaque pharmacie</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <thead className="text-secondaire">
              <tr className="border-b border-bordure">
                <th className="py-2 font-medium">Pharmacie</th><th className="py-2 font-medium">Formule</th><th className="py-2 font-medium">Échéance</th>
                <th className="py-2 font-medium">Payé</th><th className="py-2 font-medium">Changer la formule</th>
              </tr>
            </thead>
            <tbody>
              {pharmacies.map((p) => {
                const expiree = p.formule !== "gratuite" && p.abonnement_expire && p.abonnement_expire < aujourdhui;
                return (
                  <tr key={p.id} className="border-b border-bordure last:border-0">
                    <td className="py-3"><b>{p.nom}</b><span className="text-secondaire"> · {p.ville || "—"}</span>{p.gerant && <div className="text-[13px] text-secondaire">{p.gerant}</div>}</td>
                    <td className="py-3">{FORMULES[p.formule]?.nom}</td>
                    <td className="py-3">
                      {p.formule === "gratuite" ? "—" : p.abonnement_expire ? (
                        <span className={expiree ? "text-erreur" : ""}>{expiree ? "expirée le " : "jusqu'au "}{jour(p.abonnement_expire)}</span>
                      ) : "sans échéance"}
                    </td>
                    <td className="py-3 tabular-nums">{fcfa(Number(p.paye))}</td>
                    <td className="py-3">
                      <form action={changerFormulePharmacie} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="pharmacie" value={p.id} />
                        <select name="formule" defaultValue={p.formule} className="champ h-10 w-36 py-0" aria-label={`Formule de ${p.nom}`}>
                          {formules.map((f) => <option key={f} value={f}>{FORMULES[f].nom}</option>)}
                        </select>
                        <select name="mois" defaultValue="1" className="champ h-10 w-28 py-0" aria-label={`Durée pour ${p.nom}`}>
                          {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} mois</option>)}
                        </select>
                        <button className="btn-secondaire h-10 px-3 text-[13px]">Appliquer</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="entete-section">
          <h2>Tous les paiements</h2>
          <div className="flex flex-wrap gap-1 text-[13px]">
            {[["", "Tous"], ["en_attente", "En attente"], ["confirme", "Confirmés"], ["annule", "Annulés"]].map(([v, l]) => (
              <Link key={v} href={v ? `/abonnement?statut=${v}` : "/abonnement"}
                className={`rounded-lg px-3 py-1.5 ${filtre === v ? "bg-emeraude-600 text-white" : "border border-bordure"}`}>{l}</Link>
            ))}
          </div>
        </div>
        {paiements.length === 0 ? (
          <p className="mt-2 text-secondaire">Aucun paiement.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[14px]">
              <thead className="text-secondaire">
                <tr className="border-b border-bordure">
                  <th className="py-2 font-medium">Date</th><th className="py-2 font-medium">Pharmacie</th><th className="py-2 font-medium">Objet</th>
                  <th className="py-2 font-medium">Montant</th><th className="py-2 font-medium">Moyen</th><th className="py-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {paiements.map((p) => (
                  <tr key={p.id} className="border-b border-bordure last:border-0">
                    <td className="py-3 tabular-nums text-[13px]">{new Date(p.cree_le + "Z").toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                    <td className="py-3 font-semibold">{p.pharmacie}</td>
                    <td className="py-3">{p.objet === "abonnement" ? `Formule ${FORMULES[p.formule as Formule]?.nom} (${p.periode})` : `Animation : ${p.titre}`}</td>
                    <td className="py-3 tabular-nums">{formaterPrix(p.montant)}</td>
                    <td className="py-3">{p.moyen === "momo" ? "MTN MoMo" : p.moyen === "orange" ? "Orange Money" : "Carte"}</td>
                    <td className="py-3">
                      {p.statut === "en_attente" ? (
                        <form action={annulerPaiementAdmin} className="flex items-center gap-2">
                          <input type="hidden" name="paiement" value={p.id} />
                          <span className="badge bg-ambre/15 text-[#8a5a00] sombre:text-ambre">En attente</span>
                          <button className="text-[13px] text-erreur hover:underline">Annuler</button>
                        </form>
                      ) : (
                        <span className={`badge ${p.statut === "confirme" ? "bg-emeraude-50 text-teinte-texte" : "bg-surface-2 text-secondaire"}`}>
                          {p.statut === "confirme" ? "Confirmé" : "Annulé"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
