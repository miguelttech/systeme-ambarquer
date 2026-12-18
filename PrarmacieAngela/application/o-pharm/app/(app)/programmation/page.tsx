import Link from "next/link";
import { Trash2 } from "lucide-react";
import { exigerUtilisateur } from "@/lib/auth";
import { tous, un } from "@/lib/db";
import { achatsDe, aLeDroit, listerAnimations } from "@/lib/catalogue";
import { reglerGarde, supprimerCreneau } from "@/app/actions/gestion";
import { FormulaireCreneau, Sequence } from "@/components/Programmation";
import { compacter } from "@/lib/apercu";
import { CroixLed } from "@/components/CroixLed";
import { estMontage, MONTAGES, QUADRANTS } from "@/lib/croix";
import { infosProteus } from "@/lib/proteus";
import { AdminProgrammation } from "@/components/admin/AdminSupervision";

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

type Creneau = { id: number; jours: string; debut: string; fin: string; titre: string; slug: string };

/** Un creneau couvre-t-il l'instant (jour 1..7, minutes) ? Gere les creneaux qui passent minuit. */
function couvre(c: Creneau, jour: number, min: number) {
  const d = Number(c.debut.slice(0, 2)) * 60 + Number(c.debut.slice(3));
  const f = Number(c.fin.slice(0, 2)) * 60 + Number(c.fin.slice(3));
  if (d < f) return c.jours.includes(String(jour)) && min >= d && min < f;
  const veille = jour === 1 ? 7 : jour - 1;
  return (c.jours.includes(String(jour)) && min >= d) || (c.jours.includes(String(veille)) && min < f);
}

export default async function Programmation() {
  const u = await exigerUtilisateur(["gerant", "employe", "admin"]);
  if (u.role === "admin") return <AdminProgrammation />;
  const achats = await achatsDe(u.pharmacie_id);
  const accessibles = (await listerAnimations({ pharmacieId: u.pharmacie_id })).filter((a) => aLeDroit(u, a, achats).ok);
  const options = accessibles.map((a) => ({ slug: a.slug, titre: a.titre, nb: a.trames.length, dureeMs: a.duree_image_ms }));
  const creneaux = await tous<Creneau>(
      `SELECT c.id, c.jours, c.debut, c.fin, a.titre, a.slug FROM creneaux c JOIN animations a ON a.id = c.animation_id
       WHERE c.pharmacie_id = ? ORDER BY c.debut`,
      u.pharmacie_id ?? -1);
  const pharma = (await un<{ garde: number; garde_slug: string | null; garde_titre: string | null }>(
    "SELECT p.garde, a.slug AS garde_slug, a.titre AS garde_titre FROM pharmacies p LEFT JOIN animations a ON a.id = p.garde_animation_id WHERE p.id = ?",
    u.pharmacie_id ?? -1)) ?? { garde: 0, garde_slug: null, garde_titre: null };

  const maintenant = new Date();
  const jour = ((maintenant.getDay() + 6) % 7) + 1; // lundi = 1
  const min = maintenant.getHours() * 60 + maintenant.getMinutes();
  const enCours = creneaux.find((c) => couvre(c, jour, min));
  const gardeSlug = pharma.garde_slug ?? (accessibles.find((a) => a.categorie === "garde")?.slug ?? "");
  const aAfficher = pharma.garde
    ? accessibles.find((a) => a.slug === gardeSlug)
    : enCours
      ? accessibles.find((a) => a.slug === enCours.slug)
      : undefined;
  const montage = estMontage(u.montage) ? u.montage : "un-compteur";

  const m = MONTAGES[montage];

  return (
    <div className="space-y-14">
      <header>
        <p className="surtitre">
          Maintenant · {JOURS[jour - 1]} {maintenant.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
        </p>
        <h1 className="titre-page mt-2">Programmation</h1>
        <p className="mt-2 max-w-2xl text-secondaire">
          Le planning dit quelle animation mettre sur la croix, et quand. La mise en place se fait depuis la fiche de
          l&apos;animation, en un clic dans Proteus.
        </p>
      </header>

      <section className="grid items-start gap-8 md:grid-cols-[minmax(0,300px)_1fr]">
        <div className="boitier p-4">
          {aAfficher ? (
            <CroixLed trames={compacter(aAfficher.trames)} dureeMs={aAfficher.duree_image_ms} taille="auto" />
          ) : (
            <div className="plaque grid aspect-square place-items-center text-center">Aucun créneau en cours</div>
          )}
        </div>
        <div>
          <p className="text-[14px] text-secondaire">{pharma.garde ? "Mode garde actif" : enCours ? `Créneau ${enCours.debut} – ${enCours.fin}` : "En ce moment"}</p>
          <h2 className="mt-1 font-titre text-[28px] font-semibold leading-tight">
            {pharma.garde ? pharma.garde_titre ?? "Animation de garde" : enCours ? enCours.titre : "Rien de programmé"}
          </h2>
          <p className="mt-1 text-secondaire">
            {pharma.garde ? "La garde passe avant le planning." : enCours ? "Selon le planning de la semaine." : "Ajoutez un créneau ci-dessous."}
          </p>
          {aAfficher && (
            <Link href={`/catalogue/${aAfficher.slug}#proteus`} className="btn-principal mt-5">Mettre sur la croix</Link>
          )}

          <form action={reglerGarde} className="mt-8 flex flex-wrap items-end gap-3 border-t border-bordure pt-6">
            <div className="min-w-56 flex-1">
              <label className="etiquette" htmlFor="garde-anim">Animation de garde</label>
              <select className="champ" id="garde-anim" name="animation" defaultValue={gardeSlug}>
                {accessibles.map((a) => (
                  <option key={a.slug} value={a.slug}>{a.titre}</option>
                ))}
              </select>
            </div>
            <input type="hidden" name="active" value={pharma.garde ? "0" : "1"} />
            <button className={pharma.garde ? "btn-secondaire" : "btn-principal"}>
              {pharma.garde ? "Désactiver la garde" : "Activer la garde"}
            </button>
          </form>
        </div>
      </section>

      <section>
        <div className="entete-section">
          <h2>La semaine</h2>
          <span className="tabular-nums text-[13px] text-secondaire">{creneaux.length} créneau{creneaux.length > 1 ? "x" : ""}</span>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="ml-12 flex justify-between tabular-nums text-[12px] text-secondaire">
              {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => <span key={h}>{String(h).padStart(2, "0")}h</span>)}
            </div>
            {JOURS.map((j, i) => (
              <div key={j} className="mt-1.5 flex items-center gap-2">
                <span className={`w-10 text-[13px] ${i + 1 === jour ? "font-semibold text-teinte-texte" : "text-secondaire"}`}>{j}</span>
                <div className="relative h-8 flex-1 rounded-md bg-surface-2">
                  {creneaux
                    .filter((c) => c.jours.includes(String(i + 1)))
                    .map((c) => {
                      const d = Number(c.debut.slice(0, 2)) * 60 + Number(c.debut.slice(3));
                      let f = Number(c.fin.slice(0, 2)) * 60 + Number(c.fin.slice(3));
                      if (f <= d) f = 1440;
                      return (
                        <span key={c.id} title={`${c.titre} ${c.debut}–${c.fin}`}
                          className="absolute top-0 h-8 truncate rounded-md bg-emeraude-600 px-1.5 text-[12px] leading-8 text-white"
                          style={{ left: `${(d / 1440) * 100}%`, width: `${((f - d) / 1440) * 100}%` }}>
                          {c.titre}
                        </span>
                      );
                    })}
                  {i + 1 === jour && <span className="absolute -top-1 h-10 w-0.5 bg-erreur" style={{ left: `${(min / 1440) * 100}%` }} />}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-[16px] font-semibold">Créneaux</h3>
            {creneaux.length === 0 ? (
              <p className="text-secondaire">Aucun créneau. Le premier s&apos;ajoute avec le formulaire.</p>
            ) : (
              <ul className="divide-y divide-bordure border-y border-bordure">
                {creneaux.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-2.5">
                    <span className="tabular-nums text-[14px]">{c.debut} – {c.fin}</span>
                    <Link href={`/catalogue/${c.slug}`} className="flex-1 font-medium hover:text-teinte-texte">{c.titre}</Link>
                    <span className="text-[13px] text-secondaire">{c.jours.length === 7 ? "tous les jours" : c.jours.split("").map((d) => JOURS[Number(d) - 1]).join(", ")}</span>
                    <form action={supprimerCreneau}>
                      <input type="hidden" name="id" value={c.id} />
                      <button aria-label={`Supprimer le créneau ${c.debut} – ${c.fin}`} className="rounded-lg p-2 text-erreur hover:bg-erreur/10"><Trash2 size={16} /></button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="mb-3 text-[16px] font-semibold">Ajouter un créneau</h3>
            <FormulaireCreneau animations={options} />
          </div>
        </div>
      </section>

      <section>
        <div className="entete-section">
          <h2>Séquence</h2>
          <span className="tabular-nums text-[13px] text-secondaire">{m.court}</span>
        </div>
        <p className="-mt-2 mb-6 max-w-2xl text-secondaire">
          Plusieurs animations à la suite dans un seul jeu de fichiers, dans la limite de la mémoire des EPROM
          ({(m.capaciteMs / 1000).toFixed(1).replace(".", ",")} s), puis la séquence recommence.
        </p>
        <Sequence
          animations={options}
          actif={montage !== "un-compteur"}
          capaciteMs={m.capaciteMs}
          imagesFluides={m.balayages !== null}
          envoi={{
            fichiers: QUADRANTS.map((q) => ({ eprom: q.eprom, quart: q.quart, fichier: q.fichier })),
            eprom: m.eprom,
            tailleKo: m.tailleEprom / 1024,
            proteus: infosProteus(m.tailleEprom),
          }}
        />
      </section>
    </div>
  );
}
