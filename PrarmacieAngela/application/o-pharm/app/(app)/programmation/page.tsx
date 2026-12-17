import Link from "next/link";
import { Trash2 } from "lucide-react";
import { exigerUtilisateur } from "@/lib/auth";
import { db } from "@/lib/db";
import { aLeDroit, listerAnimations } from "@/lib/catalogue";
import { reglerGarde, supprimerCreneau } from "@/app/actions/gestion";
import { FormulaireCreneau, Sequence } from "@/components/Programmation";
import { CroixLed } from "@/components/CroixLed";
import { estMontage, MONTAGES } from "@/lib/croix";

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
  const u = await exigerUtilisateur(["gerant", "employe"]);
  const accessibles = listerAnimations({ pharmacieId: u.pharmacie_id }).filter((a) => aLeDroit(u, a).ok);
  const options = accessibles.map((a) => ({ slug: a.slug, titre: a.titre, nb: a.trames.length, dureeMs: a.duree_image_ms }));
  const creneaux = db
    .prepare(
      `SELECT c.id, c.jours, c.debut, c.fin, a.titre, a.slug FROM creneaux c JOIN animations a ON a.id = c.animation_id
       WHERE c.pharmacie_id = ? ORDER BY c.debut`,
    )
    .all(u.pharmacie_id ?? -1) as Creneau[];
  const pharma = db
    .prepare("SELECT p.garde, a.slug AS garde_slug, a.titre AS garde_titre FROM pharmacies p LEFT JOIN animations a ON a.id = p.garde_animation_id WHERE p.id = ?")
    .get(u.pharmacie_id ?? -1) as { garde: number; garde_slug: string | null; garde_titre: string | null };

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
  const trames = Object.fromEntries(accessibles.map((a) => [a.slug, a.trames]));
  const montage = estMontage(u.montage) ? u.montage : "un-compteur";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-[26px] font-semibold lg:text-[32px]">Programmation</h1>
        <p className="text-secondaire">
          Le planning indique quelle animation charger et à quel moment. Le chargement dans Proteus reste manuel.
        </p>
      </header>

      <section className="carte grid gap-6 p-6 md:grid-cols-[auto_1fr]">
        <div className="h-fit self-start rounded-3xl bg-nuit-900 p-4">
          {aAfficher ? <CroixLed trames={aAfficher.trames} dureeMs={aAfficher.duree_image_ms} taille={170} /> : <div className="grid h-[170px] w-[170px] place-items-center text-center text-[13px] text-led/60">Aucun créneau en cours</div>}
        </div>
        <div>
          <p className="font-mono text-[13px] text-teinte-texte">
            Maintenant · {JOURS[jour - 1]} {maintenant.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
          </p>
          <h2 className="mt-1 text-[22px] font-semibold">
            {pharma.garde ? `Mode garde : ${pharma.garde_titre ?? "animation de garde"}` : enCours ? enCours.titre : "Rien de programmé"}
          </h2>
          <p className="mt-1 text-secondaire">
            {pharma.garde
              ? "Le mode garde est prioritaire sur le planning."
              : enCours
                ? `Créneau ${enCours.debut} – ${enCours.fin}.`
                : "Ajoutez des créneaux ci-dessous."}
          </p>
          {aAfficher && (
            <Link href={`/ma-croix/appliquer/${aAfficher.slug}`} className="btn-principal mt-4">Préparer les fichiers</Link>
          )}

          <form action={reglerGarde} className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-bordure p-4">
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
              {pharma.garde ? "Désactiver le mode garde" : "Activer le mode garde"}
            </button>
          </form>
        </div>
      </section>

      <section className="carte p-6">
        <h2 className="text-[22px] font-semibold">Planning sur 24 h</h2>
        <div className="mt-4 overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="ml-12 flex justify-between font-mono text-[11px] text-secondaire">
              {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => <span key={h}>{String(h).padStart(2, "0")}h</span>)}
            </div>
            {JOURS.map((j, i) => (
              <div key={j} className="mt-1 flex items-center gap-2">
                <span className={`w-10 text-[13px] ${i + 1 === jour ? "font-bold text-teinte-texte" : "text-secondaire"}`}>{j}</span>
                <div className="relative h-7 flex-1 rounded-md bg-surface-2">
                  {creneaux
                    .filter((c) => c.jours.includes(String(i + 1)))
                    .map((c) => {
                      const d = Number(c.debut.slice(0, 2)) * 60 + Number(c.debut.slice(3));
                      let f = Number(c.fin.slice(0, 2)) * 60 + Number(c.fin.slice(3));
                      if (f <= d) f = 1440;
                      return (
                        <span key={c.id} title={`${c.titre} ${c.debut}–${c.fin}`}
                          className="absolute top-0 h-7 truncate rounded-md bg-emeraude-600 px-1.5 text-[11px] leading-7 text-white"
                          style={{ left: `${(d / 1440) * 100}%`, width: `${((f - d) / 1440) * 100}%` }}>
                          {c.titre}
                        </span>
                      );
                    })}
                  {i + 1 === jour && <span className="absolute top-0 h-7 w-0.5 bg-erreur" style={{ left: `${(min / 1440) * 100}%` }} />}
                </div>
              </div>
            ))}
          </div>
        </div>

        {creneaux.length > 0 && (
          <ul className="mt-6 divide-y divide-bordure">
            {creneaux.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2">
                <span className="font-mono text-[14px]">{c.debut} – {c.fin}</span>
                <span className="flex-1 font-medium">{c.titre}</span>
                <span className="text-[13px] text-secondaire">{c.jours.length === 7 ? "tous les jours" : c.jours.split("").map((d) => JOURS[Number(d) - 1]).join(", ")}</span>
                <form action={supprimerCreneau}>
                  <input type="hidden" name="id" value={c.id} />
                  <button aria-label="Supprimer le créneau" className="p-2 text-erreur"><Trash2 size={16} /></button>
                </form>
              </li>
            ))}
          </ul>
        )}

        <h3 className="mt-8 text-[18px] font-semibold">Ajouter un créneau</h3>
        <div className="mt-3">
          <FormulaireCreneau animations={options} />
        </div>
      </section>

      <section className="carte p-6">
        <h2 className="text-[22px] font-semibold">Séquence (montages à deux compteurs)</h2>
        <p className="mt-1 text-secondaire">
          Enchaînez plusieurs animations dans un seul jeu de fichiers, dans la limite de la mémoire de votre montage
          ({(MONTAGES[montage].capaciteMs / 1000).toFixed(1).replace(".", ",")} s), puis la séquence recommence.
        </p>
        <div className="mt-5">
          <Sequence animations={options} trames={trames} actif={montage !== "un-compteur"}
            capaciteMs={MONTAGES[montage].capaciteMs} imagesFluides={montage === "deux-compteurs-27c512"} />
        </div>
      </section>
    </div>
  );
}
