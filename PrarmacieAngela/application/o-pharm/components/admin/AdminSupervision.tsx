import Link from "next/link";
import { tous } from "@/lib/db";
import { estMontage, MONTAGES } from "@/lib/croix";

const date = (iso: string) => new Date(iso + "Z").toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const court = (m: string) => MONTAGES[estMontage(m) ? m : "un-compteur"].court;

/** « Ma croix » vue par l'administrateur : les fichiers .BIN générés par toutes les pharmacies. */
export async function AdminGenerations() {
  const generations = await tous<{ id: number; montage: string; nb_trames: number; statut: string; via: string; cree_le: string; titre: string; slug: string; par: string; pharmacie: string }>(
    `SELECT g.id, g.montage, g.nb_trames, g.statut, g.via, g.cree_le, a.titre, a.slug, ut.nom AS par, ph.nom AS pharmacie
     FROM generations g JOIN animations a ON a.id = g.animation_id JOIN utilisateurs ut ON ut.id = g.utilisateur_id
     JOIN pharmacies ph ON ph.id = g.pharmacie_id ORDER BY g.id DESC LIMIT 80`);
  const croix = await tous<{ nom: string; montage: string; derniere: string | null; titre: string | null }>(
    `SELECT ph.nom, ph.montage,
            (SELECT g.cree_le FROM generations g WHERE g.pharmacie_id = ph.id ORDER BY g.id DESC LIMIT 1) AS derniere,
            (SELECT a.titre FROM generations g JOIN animations a ON a.id = g.animation_id WHERE g.pharmacie_id = ph.id ORDER BY g.id DESC LIMIT 1) AS titre
     FROM pharmacies ph ORDER BY ph.nom`);

  return (
    <div className="space-y-12">
      <header>
        <p className="surtitre">Administration · supervision</p>
        <h1 className="titre-page mt-2">Croix des pharmacies</h1>
        <p className="mt-2 max-w-2xl text-secondaire">Le montage de chaque croix et les fichiers .BIN générés par toutes les pharmacies.</p>
      </header>

      <section>
        <div className="entete-section"><h2>Les croix</h2></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {croix.map((c) => (
            <div key={c.nom} className="carte p-4">
              <p className="font-semibold">{c.nom}</p>
              <p className="text-[14px] text-secondaire">Montage {court(c.montage)}</p>
              <p className="mt-2 text-[14px]">{c.titre ? <>Dernier envoi : <b>{c.titre}</b> · {date(c.derniere!)}</> : "Aucun fichier généré"}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="entete-section"><h2>Fichiers générés</h2><span className="text-[14px] text-secondaire">{generations.length} derniers</span></div>
        {generations.length === 0 ? (
          <p className="mt-2 text-secondaire">Aucun fichier généré.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[14px]">
              <thead className="text-secondaire">
                <tr className="border-b border-bordure">
                  <th className="py-2 font-medium">Date</th><th className="py-2 font-medium">Pharmacie</th><th className="py-2 font-medium">Animation</th>
                  <th className="py-2 font-medium">Montage</th><th className="py-2 font-medium">Envoi</th><th className="py-2 font-medium">Par</th>
                </tr>
              </thead>
              <tbody>
                {generations.map((g) => (
                  <tr key={g.id} className="border-b border-bordure last:border-0">
                    <td className="py-3 tabular-nums text-[13px]">{date(g.cree_le)}</td>
                    <td className="py-3 font-semibold">{g.pharmacie}</td>
                    <td className="py-3"><Link href={`/catalogue/${g.slug}`} className="hover:text-teinte-texte">{g.titre}</Link><span className="text-secondaire"> · {g.nb_trames} images</span></td>
                    <td className="py-3">{court(g.montage)}</td>
                    <td className="py-3">
                      <span className={`badge ${g.via === "proteus" ? "bg-emeraude-50 text-teinte-texte" : "bg-surface-2 text-secondaire"}`}>
                        {g.via === "proteus" ? "Publié dans Proteus" : g.statut === "chargee" ? "Zip chargé" : "Zip téléchargé"}
                      </span>
                    </td>
                    <td className="py-3">{g.par}</td>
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

/** « Programmation » vue par l'administrateur : mode garde et créneaux de chaque pharmacie. */
export async function AdminProgrammation() {
  const pharmacies = await tous<{ id: number; nom: string; garde: number; garde_titre: string | null }>(
    `SELECT p.id, p.nom, p.garde, a.titre AS garde_titre FROM pharmacies p LEFT JOIN animations a ON a.id = p.garde_animation_id ORDER BY p.nom`);
  const creneaux = await tous<{ id: number; pharmacie_id: number; jours: string; debut: string; fin: string; titre: string; slug: string }>(
    `SELECT c.id, c.pharmacie_id, c.jours, c.debut, c.fin, a.titre, a.slug FROM creneaux c JOIN animations a ON a.id = c.animation_id ORDER BY c.debut`);
  const enGarde = pharmacies.filter((p) => Number(p.garde)).length;

  return (
    <div className="space-y-12">
      <header>
        <p className="surtitre">Administration · supervision</p>
        <h1 className="titre-page mt-2">Programmation des pharmacies</h1>
        <p className="mt-2 max-w-2xl text-secondaire">
          {enGarde} pharmacie{enGarde > 1 ? "s" : ""} en mode garde · {creneaux.length} créneau{creneaux.length > 1 ? "x" : ""} programmé{creneaux.length > 1 ? "s" : ""}.
          Chaque pharmacie gère son planning ; cette page le montre en lecture.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        {pharmacies.map((p) => {
          const siens = creneaux.filter((c) => c.pharmacie_id === p.id);
          return (
            <section key={p.id} className="carte p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[18px] font-semibold">{p.nom}</h2>
                <span className={`badge ${Number(p.garde) ? "bg-emeraude-50 text-teinte-texte" : "bg-surface-2 text-secondaire"}`}>
                  {Number(p.garde) ? `De garde${p.garde_titre ? ` · ${p.garde_titre}` : ""}` : "Hors garde"}
                </span>
              </div>
              {siens.length === 0 ? (
                <p className="mt-3 text-[14px] text-secondaire">Aucun créneau programmé.</p>
              ) : (
                <ul className="mt-3 divide-y divide-bordure text-[14px]">
                  {siens.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                      <span className="tabular-nums font-semibold">{c.debut}–{c.fin}</span>
                      <span className="text-secondaire">{c.jours.split("").map((j) => JOURS[Number(j) - 1]).filter(Boolean).join(" ")}</span>
                      <Link href={`/catalogue/${c.slug}`} className="ml-auto hover:text-teinte-texte">{c.titre}</Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
