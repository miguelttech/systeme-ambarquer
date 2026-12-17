import Link from "next/link";
import { exigerUtilisateur } from "@/lib/auth";
import { db } from "@/lib/db";
import { aLeDroit, FORMULES, formaterPrix, listerAnimations, trouverAnimation, type Formule } from "@/lib/catalogue";
import { MONTAGES, type Montage } from "@/lib/croix";
import { CroixLed } from "@/components/CroixLed";
import { CarteAnimation } from "@/components/CarteAnimation";

function salutation() {
  const h = new Date().getHours();
  return h < 18 ? "Bonjour" : "Bonsoir";
}

export default async function Accueil() {
  const u = await exigerUtilisateur();
  const derniere = db
    .prepare(
      `SELECT g.*, a.slug, a.titre FROM generations g JOIN animations a ON a.id = g.animation_id
       WHERE g.pharmacie_id = ? ORDER BY g.id DESC LIMIT 1`,
    )
    .get(u.pharmacie_id ?? -1) as { slug: string; titre: string; statut: string; cree_le: string } | undefined;
  const enCours = derniere ? trouverAnimation(derniere.slug, u.pharmacie_id) : trouverAnimation("pharmacie-de-garde");
  const toutes = listerAnimations({ pharmacieId: u.pharmacie_id });
  const accessibles = toutes.filter((a) => aLeDroit(u, a).ok).length;
  const creations = toutes.filter((a) => a.origine === "creation").length;
  const suggestions = listerAnimations({ pharmacieId: u.pharmacie_id, tri: "nouveaute" }).slice(0, 3);
  const activite = db
    .prepare(
      `SELECT g.statut, g.cree_le, g.montage, a.titre FROM generations g JOIN animations a ON a.id = g.animation_id
       WHERE g.pharmacie_id = ? ORDER BY g.id DESC LIMIT 4`,
    )
    .all(u.pharmacie_id ?? -1) as { statut: string; cree_le: string; montage: string; titre: string }[];
  const formule = FORMULES[(u.formule ?? "gratuite") as Formule];
  const montage = MONTAGES[(u.montage ?? "un-compteur") as Montage];
  const jour = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-8">
      <header>
        <p className="text-secondaire first-letter:uppercase">{jour}</p>
        <h1 className="text-[26px] font-semibold lg:text-[32px]">
          {salutation()} {u.nom.split(" ")[0]}
        </h1>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <section className="flex flex-col items-center gap-8 rounded-3xl bg-nuit-900 p-6 text-white sm:flex-row sm:p-8">
          {enCours && <CroixLed trames={enCours.trames} dureeMs={enCours.duree_image_ms} taille={220} />}
          <div className="flex-1">
            <p className="text-[14px] text-white/70">{derniere ? "Dernière animation préparée pour votre croix" : "Exemple d'animation"}</p>
            <h2 className="mt-1 text-[26px] font-semibold">{enCours?.titre}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="badge bg-emeraude-600/25 text-led">● {montage.nom}</span>
              <span className="badge bg-white/10 text-white">◆ Simulation Proteus</span>
              {derniere && (
                <span className="badge bg-white/10 text-white">
                  {derniere.statut === "chargee" ? "Chargée dans Proteus" : "Téléchargée, à charger"}
                </span>
              )}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/catalogue" className="btn-led">Changer d&apos;animation</Link>
              <Link href="/programmation" className="btn-sombre">Programmer</Link>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-4 xl:grid-cols-1 xl:grid-rows-[auto_1fr]">
          <div className="carte col-span-2 p-5 xl:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-secondaire">Abonnement</span>
              <span className="badge bg-nuit-900 text-led">{formule.nom}</span>
            </div>
            <p className="mt-2 font-titre text-[22px] font-semibold">
              {u.abonnement_expire
                ? `Expire le ${new Date(u.abonnement_expire).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}`
                : "Sans engagement"}
            </p>
            <Link href="/abonnement" className="mt-2 inline-block font-semibold text-teinte-texte hover:underline">Gérer</Link>
          </div>
          <div className="grid grid-cols-2 gap-4 col-span-2 xl:col-span-1">
            <div className="carte p-5">
              <p className="font-titre text-[32px] font-bold">{accessibles}</p>
              <p className="text-[14px] text-secondaire">animations accessibles</p>
            </div>
            <div className="carte p-5">
              <p className="font-titre text-[32px] font-bold">{creations}</p>
              <p className="text-[14px] text-secondaire">créations perso</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[22px] font-semibold">Nouveautés</h2>
            <Link href="/catalogue" className="font-semibold text-teinte-texte hover:underline">Tout le catalogue →</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {suggestions.map((a) => (
              <CarteAnimation key={a.id} animation={a} droit={aLeDroit(u, a).ok} prix={formaterPrix(a.prix)} />
            ))}
          </div>
        </section>
        <section className="carte p-5">
          <h2 className="mb-4 text-[22px] font-semibold">Activité récente</h2>
          {activite.length === 0 ? (
            <p className="text-secondaire">Aucune animation préparée pour l&apos;instant. Choisissez-en une dans le catalogue.</p>
          ) : (
            <ul className="space-y-4">
              {activite.map((g, i) => (
                <li key={i} className="flex gap-3">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${g.statut === "chargee" ? "bg-emeraude-600" : "bg-ambre"}`} />
                  <div>
                    <p className="font-semibold">{g.titre}</p>
                    <p className="text-[13px] text-secondaire">
                      {g.statut === "chargee" ? "Chargée dans Proteus" : "Fichiers téléchargés"} ·{" "}
                      {new Date(g.cree_le + "Z").toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
