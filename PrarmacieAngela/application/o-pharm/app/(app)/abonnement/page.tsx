import Link from "next/link";
import { Check } from "lucide-react";
import { exigerUtilisateur } from "@/lib/auth";
import { tous, un } from "@/lib/db";
import { achatsDe, aLeDroit, FORMULES, formaterPrix, listerAnimations, trouverAnimation, type Formule } from "@/lib/catalogue";
import { prixFormule, annulerPaiement, revenirGratuite } from "@/app/actions/gestion";
import { Paiement } from "@/components/Paiement";
import { compacter } from "@/lib/apercu";
import { CroixLed } from "@/components/CroixLed";

// ce que chaque formule ajoute réellement : l'accès aux animations du catalogue de son niveau
const AVANTAGES: Record<Formule, string[]> = {
  gratuite: ["Studio et créations illimitées", "Programmation, garde et séquences", "Publication directe dans Proteus"],
  essentiel: ["Tout ce qu'offre Gratuite"],
  premium: ["Tout ce qu'offre Essentiel", "Le spectacle « Pharmacie Angela »"],
  professionnel: ["Tout le catalogue, sans exception"],
};

const fcfa = (n: number) => `${n.toLocaleString("fr-FR").replace(/\u202f| /g, " ")} FCFA`;

export default async function Abonnement({
  searchParams,
}: {
  searchParams: Promise<{ animation?: string; periode?: string; formule?: string; confirme?: string }>;
}) {
  const u = await exigerUtilisateur();
  const achats = await achatsDe(u.pharmacie_id);
  const sp = await searchParams;
  const periode = sp.periode === "annuel" ? "annuel" : "mensuel";
  const actuelle = (u.formule ?? "gratuite") as Formule;
  const gerant = u.role === "gerant";
  const anim = sp.animation ? (await trouverAnimation(sp.animation, u.pharmacie_id)) : null;
  const animDroit = anim ? aLeDroit(u, anim, achats) : null;
  const choisie = sp.formule && sp.formule in FORMULES && sp.formule !== "gratuite" ? (sp.formule as Formule) : null;
  const prix = Object.fromEntries(
    await Promise.all((Object.keys(FORMULES) as Formule[]).map(async (f) => [f, await prixFormule(f, periode)] as const)),
  ) as Record<Formule, number>;

  const historique = await tous<{
    id: number; objet: string; formule: string | null; periode: string | null; montant: number; moyen: string; statut: string; cree_le: string; titre: string | null;
  }>(
      `SELECT p.id, p.objet, p.formule, p.periode, p.montant, p.moyen, p.statut, p.cree_le, a.titre
       FROM paiements p LEFT JOIN animations a ON a.id = p.animation_id
       WHERE p.pharmacie_id = ? ORDER BY p.id DESC LIMIT 20`,
      u.pharmacie_id ?? -1);
  // reçu d'un paiement qui vient d'être confirmé
  const recu = sp.confirme
    ? await un<{ objet: string; formule: string | null; montant: number; moyen: string; titre: string | null; slug: string | null }>(
        `SELECT p.objet, p.formule, p.montant, p.moyen, a.titre, a.slug FROM paiements p LEFT JOIN animations a ON a.id = p.animation_id
         WHERE p.id = ? AND p.pharmacie_id = ? AND p.statut = 'confirme'`,
        Number(sp.confirme) || 0, u.pharmacie_id ?? -1)
    : undefined;
  const catalogue = (await listerAnimations({})).filter((a) => a.origine === "catalogue");
  const parNiveau = Object.fromEntries(
    (Object.keys(FORMULES) as Formule[]).map((f) => [f, catalogue.filter((a) => FORMULES[a.formule].rang <= FORMULES[f].rang).length]),
  ) as Record<Formule, number>;
  const verrouillees = (await listerAnimations({ pharmacieId: u.pharmacie_id })).filter((a) => !aLeDroit(u, a, achats).ok).length;
  const lien = (p: Record<string, string | undefined>) =>
    "/abonnement?" + new URLSearchParams(Object.entries({ animation: sp.animation, periode, ...p }).filter(([, v]) => v) as [string, string][]).toString();

  if (u.role === "admin")
    return (
      <div className="carte max-w-xl p-6">
        <h1 className="titre-page">Abonnement</h1>
        <p className="mt-2 text-secondaire">Les administrateurs n&apos;ont pas d&apos;abonnement. Les prix se règlent dans l&apos;administration.</p>
        <Link href="/admin" className="btn-secondaire mt-4">Administration</Link>
      </div>
    );

  return (
    <div className="space-y-14">
      <header>
        <h1 className="titre-page">Abonnement</h1>
        <p className="text-secondaire">
          Formule actuelle : <b className="text-texte">{FORMULES[actuelle].nom}</b>
          {u.abonnement_expire && <> · jusqu&apos;au {new Date(u.abonnement_expire).toLocaleDateString("fr-FR")}</>}
          {verrouillees > 0 && <> · {verrouillees} animation{verrouillees > 1 ? "s" : ""} encore verrouillée{verrouillees > 1 ? "s" : ""}</>}
        </p>
        {!gerant && (
          <p className="mt-3 rounded-xl bg-surface-2 p-3 text-[14px]">
            Vous êtes employé : seul le gérant de la pharmacie peut acheter. Demandez-lui de débloquer l&apos;animation voulue.
          </p>
        )}
      </header>

      {recu && (
        <section role="status" className="border-l-4 border-emeraude-600 bg-emeraude-50 px-5 py-4">
          <p className="font-semibold text-teinte-texte">Paiement confirmé · {fcfa(Number(recu.montant))} (simulation)</p>
          {recu.objet === "abonnement" ? (
            <p className="mt-1">
              Formule {FORMULES[recu.formule as Formule]?.nom} activée
              {u.abonnement_expire && <> jusqu&apos;au {new Date(u.abonnement_expire).toLocaleDateString("fr-FR")}</>}. Les animations de ce niveau sont
              débloquées dans le <Link className="lien" href="/catalogue">catalogue</Link>.
            </p>
          ) : (
            <p className="mt-1">
              « {recu.titre} » est débloquée.{" "}
              {recu.slug && <Link className="lien" href={`/catalogue/${recu.slug}#proteus`}>L&apos;appliquer à ma croix</Link>}
            </p>
          )}
        </section>
      )}

      {anim && (
        <section className="grid items-start gap-8 md:grid-cols-[minmax(0,260px)_1fr]">
          <div className="boitier p-4">
            <CroixLed trames={compacter(anim.trames)} dureeMs={anim.duree_image_ms} taille="auto" />
          </div>
          <div>
            <h2 className="font-titre text-[28px] font-semibold leading-tight">Débloquer « {anim.titre} »</h2>
            {animDroit?.ok ? (
              <p className="mt-2">
                Cette animation est déjà accessible ({animDroit.raison}).{" "}
                <Link className="font-semibold text-teinte-texte hover:underline" href={`/catalogue/${anim.slug}#proteus`}>Appliquer à ma croix</Link>
              </p>
            ) : (
              <>
                <p className="mt-1 text-secondaire">
                  Réservée à la formule {FORMULES[anim.formule].nom}. Deux possibilités : l&apos;acheter seule, ou changer de formule ci-dessous.
                </p>
                {gerant && (
                  <div className="mt-4 max-w-lg">
                    <Paiement
                      objet="animation"
                      libelle={`Achat à l'unité : ${anim.titre}`}
                      montant={anim.prix}
                      champs={{ animation: anim.slug }}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[20px] font-semibold">Les formules</h2>
          <div className="inline-flex rounded-xl border border-bordure p-1">
            <Link href={lien({ periode: "mensuel", formule: choisie ?? undefined })} className={`rounded-lg px-4 py-2 text-[14px] ${periode === "mensuel" ? "bg-emeraude-600 text-white" : ""}`}>Mensuel</Link>
            <Link href={lien({ periode: "annuel", formule: choisie ?? undefined })} className={`rounded-lg px-4 py-2 text-[14px] ${periode === "annuel" ? "bg-emeraude-600 text-white" : ""}`}>Annuel −15 %</Link>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(FORMULES) as Formule[]).map((f) => {
            const estActuelle = f === actuelle;
            return (
              <div key={f} className={`carte flex flex-col p-5 ${estActuelle ? "border-2 border-emeraude-600" : ""} ${choisie === f ? "ring-2 ring-led" : ""}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-[18px] font-semibold">{FORMULES[f].nom}</h3>
                  {estActuelle && <span className="badge bg-emeraude-50 text-teinte-texte">Actuelle</span>}
                </div>
                <p className="mt-2 font-titre text-[28px] font-semibold">
                  {prix[f] === 0 ? "0 FCFA" : fcfa(prix[f])}
                  <span className="text-[14px] font-normal text-secondaire"> / {periode === "annuel" ? "an" : "mois"}</span>
                </p>
                <ul className="mt-3 flex-1 space-y-1.5 text-[14px]">
                  <li className="flex gap-2 font-semibold"><Check size={16} className="mt-0.5 shrink-0 text-emeraude-600" />{parNiveau[f]} animations du catalogue</li>
                  {AVANTAGES[f].map((x) => (
                    <li key={x} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-emeraude-600" />{x}</li>
                  ))}
                </ul>
                {gerant && !estActuelle && f !== "gratuite" && (
                  <Link href={lien({ formule: f }) + "#payer"} className="btn-principal mt-4">Choisir</Link>
                )}
                {gerant && !estActuelle && f === "gratuite" && (
                  <form action={revenirGratuite} className="mt-4"><button className="btn-secondaire w-full">Revenir à Gratuite</button></form>
                )}
              </div>
            );
          })}
        </div>
        {gerant && choisie && choisie !== actuelle && (
          <div id="payer" className="max-w-lg">
            <Paiement
              key={`${choisie}-${periode}`}
              objet="abonnement"
              libelle={`Formule ${FORMULES[choisie].nom} (${periode})`}
              montant={prix[choisie]}
              champs={{ formule: choisie, periode }}
            />
          </div>
        )}
      </section>

      <section>
          <div className="entete-section"><h2>Historique des paiements</h2></div>
        {historique.length === 0 ? (
          <p className="mt-2 text-secondaire">Aucun paiement pour l&apos;instant.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[14px]">
              <thead className="text-secondaire">
                <tr className="border-b border-bordure">
                  <th className="py-2 font-medium">Objet</th><th className="py-2 font-medium">Montant</th>
                  <th className="py-2 font-medium">Moyen</th><th className="py-2 font-medium">Date</th><th className="py-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {historique.map((p) => (
                  <tr key={p.id} className="border-b border-bordure last:border-0">
                    <td className="py-3">{p.objet === "abonnement" ? `Formule ${FORMULES[p.formule as Formule]?.nom} (${p.periode})` : `Animation : ${p.titre}`}</td>
                    <td className="py-3 tabular-nums">{formaterPrix(p.montant)}</td>
                    <td className="py-3">{p.moyen === "momo" ? "MTN MoMo" : p.moyen === "orange" ? "Orange Money" : "Carte"}</td>
                    <td className="py-3 tabular-nums text-[13px]">{new Date(p.cree_le + "Z").toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                    <td className="py-3">
                      {p.statut === "en_attente" && gerant ? (
                        <form action={annulerPaiement} className="flex items-center gap-2">
                          <input type="hidden" name="paiement" value={p.id} />
                          <span className="badge bg-ambre/15 text-[#8a5a00] sombre:text-ambre">En attente</span>
                          <button className="text-[13px] text-erreur hover:underline">Annuler</button>
                        </form>
                      ) : (
                        <span className={`badge ${p.statut === "confirme" ? "bg-emeraude-50 text-teinte-texte" : "bg-surface-2 text-secondaire"}`}>
                          {p.statut === "confirme" ? "Confirmé" : p.statut === "annule" ? "Annulé" : "En attente"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[13px] text-secondaire">Paiements simulés (MTN MoMo, Orange Money, carte) : aucune donnée bancaire n&apos;est collectée.</p>
      </section>
    </div>
  );
}
