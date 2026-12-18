import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerUtilisateur } from "@/lib/auth";
import { tous } from "@/lib/db";
import { achatsDe, aLeDroit, FORMULES, formaterPrix, listerAnimations, trouverAnimation, type Formule } from "@/lib/catalogue";
import { dureeTexte, estMontage, MONTAGES } from "@/lib/croix";
import { compacter } from "@/lib/apercu";
import { CroixLed } from "@/components/CroixLed";
import { CarteAnimation } from "@/components/CarteAnimation";
import { CarteLongue } from "@/components/CarteLongue";

const date = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

export default async function Accueil() {
  const u = await exigerUtilisateur();
  const achats = await achatsDe(u.pharmacie_id);
  if (u.role === "admin") redirect("/admin");
  const activite = await tous<{ statut: string; via: string; cree_le: string; titre: string; slug: string; par: string }>(
      `SELECT g.statut, g.via, g.cree_le, a.titre, a.slug, ut.nom AS par FROM generations g
       JOIN animations a ON a.id = g.animation_id JOIN utilisateurs ut ON ut.id = g.utilisateur_id
       WHERE g.pharmacie_id = ? ORDER BY g.id DESC LIMIT 6`,
      u.pharmacie_id ?? -1);
  const derniere = activite.find((g) => g.via === "proteus") ?? activite[0];
  const enCours = (derniere && (await trouverAnimation(derniere.slug, u.pharmacie_id))) || (await trouverAnimation("angela-spectacle-pharmacie-angela"));
  const toutes = (await listerAnimations({ pharmacieId: u.pharmacie_id }));
  const accessibles = toutes.filter((a) => aLeDroit(u, a, achats).ok).length;
  const creations = toutes.filter((a) => a.origine === "creation").length;
  const nouveautes = (await listerAnimations({ pharmacieId: u.pharmacie_id, tri: "nouveaute", type: "courtes" }))
    .filter((a) => a.origine === "catalogue")
    .slice(0, 4);
  const spectacles = (await listerAnimations({ pharmacieId: u.pharmacie_id, type: "longues", tri: "nouveaute" })).filter((a) => a.origine === "catalogue").slice(0, 2);
  const formule = FORMULES[(u.formule ?? "gratuite") as Formule];
  const montage = MONTAGES[estMontage(u.montage) ? u.montage : "un-compteur"];
  const maintenant = new Date();
  const jour = maintenant.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-14">
      <header>
        <p className="surtitre">{jour}</p>
        <h1 className="titre-page mt-2">
          {maintenant.getHours() < 18 ? "Bonjour" : "Bonsoir"} {u.nom.split(" ")[0]}
        </h1>
      </header>

      <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,460px)_1fr]">
        <div className="boitier p-5">
          {enCours && <CroixLed trames={compacter(enCours.trames)} dureeMs={enCours.duree_image_ms} taille="auto" />}
          <p className="plaque mt-4 flex justify-between">
            <span>{u.pharmacie_nom}</span>
            <span>{montage.eprom}</span>
          </p>
        </div>
        <div>
          <p className="text-[14px] text-secondaire">
            {derniere?.via === "proteus" ? "Sur la croix, dans Proteus" : derniere ? "Dernière animation préparée" : "À découvrir"}
          </p>
          <h2 className="mt-1 font-titre text-[clamp(28px,3vw,40px)] font-semibold leading-tight">{enCours?.titre}</h2>
          {enCours && (
            <p className="mt-2 max-w-xl text-secondaire">
              {enCours.description} · {dureeTexte(enCours.trames.length, enCours.duree_image_ms)} en boucle
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/catalogue" className="btn-principal">Changer d&apos;animation</Link>
            <Link href="/studio" className="btn-secondaire">Créer la mienne</Link>
            <Link href="/programmation" className="btn-secondaire">Programmer</Link>
          </div>

          <dl className="mt-10 grid grid-cols-3 divide-x divide-bordure border-y border-bordure">
            <div className="py-4 pr-4">
              <dt className="text-[13px] text-secondaire">Animations accessibles</dt>
              <dd className="mt-1 font-titre text-[28px] font-semibold">{accessibles}<span className="text-[16px] text-secondaire"> / {toutes.length}</span></dd>
            </div>
            <div className="px-4 py-4">
              <dt className="text-[13px] text-secondaire">Mes créations</dt>
              <dd className="mt-1 font-titre text-[28px] font-semibold">{creations}</dd>
            </div>
            <div className="py-4 pl-4">
              <dt className="text-[13px] text-secondaire">Formule</dt>
              <dd className="mt-1 font-titre text-[20px] font-semibold leading-[42px]">
                <Link href="/abonnement" className="hover:text-teinte-texte">{formule.nom}</Link>
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-[13px] text-secondaire">
            {montage.nom}
            {u.abonnement_expire && ` · abonnement jusqu'au ${new Date(u.abonnement_expire).toLocaleDateString("fr-FR")}`}
          </p>
        </div>
      </section>

      {spectacles.length > 0 && (
        <section>
          <div className="entete-section">
            <h2>Animations longues</h2>
            <Link href="/catalogue?type=longues" className="lien text-[14px]">Toutes les animations longues</Link>
          </div>
          <div className="space-y-12">
            {spectacles.map((a) => (
              <CarteLongue key={a.id} animation={a} droit={aLeDroit(u, a, achats).ok} prix={formaterPrix(a.prix)} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="entete-section">
          <h2>Nouveautés</h2>
          <Link href="/catalogue?tri=nouveaute" className="lien text-[14px]">Tout le catalogue</Link>
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-9 md:grid-cols-4">
          {nouveautes.map((a) => (
            <CarteAnimation key={a.id} animation={a} droit={aLeDroit(u, a, achats).ok} prix={formaterPrix(a.prix)} />
          ))}
        </div>
      </section>

      <section>
        <div className="entete-section">
          <h2>Activité</h2>
          <Link href="/ma-croix" className="lien text-[14px]">Historique complet</Link>
        </div>
        {activite.length === 0 ? (
          <p className="text-secondaire">
            Aucune animation envoyée pour l&apos;instant. <Link href="/catalogue" className="lien">Choisir dans le catalogue</Link>
          </p>
        ) : (
          <ul className="divide-y divide-bordure">
            {activite.map((g, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${g.statut === "chargee" ? "bg-emeraude-600" : "bg-ambre"}`} />
                <Link href={`/catalogue/${g.slug}`} className="font-semibold hover:text-teinte-texte">{g.titre}</Link>
                <span className="text-[14px] text-secondaire">
                  {g.via === "proteus" ? "publiée dans Proteus" : g.statut === "chargee" ? "zip chargé" : "zip téléchargé"} par {g.par}
                </span>
                <span className="ml-auto tabular-nums text-[13px] text-secondaire">{date(g.cree_le + "Z")}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
