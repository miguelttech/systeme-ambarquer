import Link from "next/link";
import { ChoixCouleur } from "@/components/ChoixCouleur";
import { exigerUtilisateur } from "@/lib/auth";
import { tous } from "@/lib/db";
import { trouverAnimation } from "@/lib/catalogue";
import { dureeTexte, estMontage, MONTAGES, QUADRANTS, type Montage } from "@/lib/croix";
import { etatProteus } from "@/lib/proteus";
import { EtatAgent } from "@/components/EtatAgent";
import { changerMontage } from "@/app/actions/compte";
import { compacter } from "@/lib/apercu";
import { CroixLed } from "@/components/CroixLed";
import { AdminGenerations } from "@/components/admin/AdminSupervision";

const date = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

export default async function MaCroix() {
  const u = await exigerUtilisateur(["gerant", "employe", "admin"]);
  if (u.role === "admin") return <AdminGenerations />;
  const montage = estMontage(u.montage) ? u.montage : "un-compteur";
  const m = MONTAGES[montage];
  const proteus = etatProteus();
  const historique = await tous<{
    id: number; montage: string; nb_trames: number; statut: string; via: string; cree_le: string; titre: string; slug: string; par: string;
  }>(
      `SELECT g.id, g.montage, g.nb_trames, g.statut, g.via, g.cree_le, a.titre, a.slug, ut.nom AS par
       FROM generations g JOIN animations a ON a.id = g.animation_id JOIN utilisateurs ut ON ut.id = g.utilisateur_id
       WHERE g.pharmacie_id = ? ORDER BY g.id DESC LIMIT 30`,
      u.pharmacie_id ?? -1);
  const publiee = historique.find((g) => g.via === "proteus");
  const enPlace = publiee ? (await trouverAnimation(publiee.slug, u.pharmacie_id)) : null;
  const tailleOk = proteus.tailleActuelle === null || proteus.tailleActuelle === m.tailleEprom;

  return (
    <div className="space-y-14">
      <header>
        <p className="surtitre">Écran 16 × 16 · 4 EPROM {m.eprom} · simulation Proteus</p>
        <h1 className="titre-page mt-2">Ma croix</h1>
      </header>

      <section className="grid items-start gap-8 md:grid-cols-[minmax(0,340px)_1fr]">
        <div className="boitier p-4">
          {enPlace ? (
            <CroixLed trames={compacter(enPlace.trames)} dureeMs={enPlace.duree_image_ms} taille="auto" />
          ) : (
            <div className="plaque grid aspect-square place-items-center px-6 text-center">
              Rien de publié depuis Pharmacie Angela pour l&apos;instant
            </div>
          )}
          <p className="plaque mt-3 text-center">U3 · U4 / U5 · U6</p>
          <ChoixCouleur sombre className="mt-4" />
        </div>
        <div>
          <p className="text-[14px] text-secondaire">Dans le projet Proteus</p>
          <h2 className="mt-1 font-titre text-[28px] font-semibold leading-tight">
            {enPlace ? enPlace.titre : proteus.trouve ? "Fichiers d'origine du projet" : "Projet Proteus de votre PC"}
          </h2>
          {enPlace && publiee && (
            <p className="mt-1 text-secondaire">
              Publiée le {date(publiee.cree_le + "Z")} par {publiee.par} ·{" "}
              {dureeTexte(enPlace.trames.length, enPlace.duree_image_ms)} en boucle
            </p>
          )}

          {proteus.trouve ? (
            <dl className="mt-6 grid gap-x-8 gap-y-3 text-[14px] sm:grid-cols-2">
              <div>
                <dt className="text-secondaire">Projet</dt>
                <dd className="font-mono">{proteus.projet}</dd>
              </div>
              <div>
                <dt className="text-secondaire">Dossier</dt>
                <dd className="break-all font-mono text-[13px]">{proteus.dossier}</dd>
              </div>
              {proteus.fichiers.map((f) => (
                <div key={f.nom}>
                  <dt className="text-secondaire">{f.nom}</dt>
                  <dd className="tabular-nums text-[13px]">{f.taille / 1024} Ko · {date(f.modifie)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <EtatAgent />
          )}
          {!tailleOk && (
            <p className="mt-4 rounded-xl border border-ambre/40 bg-ambre/10 px-4 py-3 text-[14px]">
              Les EPROM du schéma attendent des fichiers de {(proteus.tailleActuelle ?? 0) / 1024} Ko, votre montage en produit de{" "}
              {m.tailleEprom / 1024} Ko : choisissez le montage qui correspond au schéma.
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/catalogue" className="btn-principal">Changer d&apos;animation</Link>
            <Link href="/programmation" className="btn-secondaire">Composer une séquence</Link>
          </div>
        </div>
      </section>

      <section>
        <div className="entete-section">
          <h2>Montage</h2>
          <span className="text-[14px] text-secondaire">Les fichiers .BIN dépendent du circuit simulé.</span>
        </div>
        <form action={changerMontage}>
          <div className="divide-y divide-bordure border-y border-bordure">
            {(Object.keys(MONTAGES) as Montage[]).map((id) => (
              <label key={id} className="flex cursor-pointer items-start gap-4 py-4 has-[:checked]:text-teinte-texte">
                <input type="radio" name="montage" value={id} defaultChecked={montage === id} disabled={u.role !== "gerant"} className="mt-1.5 size-4 accent-emeraude-600" />
                <span className="flex-1">
                  <span className="block font-semibold">{MONTAGES[id].nom}</span>
                  <span className="text-[14px] text-secondaire">{MONTAGES[id].description}</span>
                </span>
                <span className="hidden tabular-nums text-[13px] text-secondaire sm:block">
                  {MONTAGES[id].eprom} · {MONTAGES[id].tailleEprom / 1024} Ko
                </span>
              </label>
            ))}
          </div>
          {u.role === "gerant" ? (
            <button className="btn-principal mt-5">Enregistrer le montage</button>
          ) : (
            <p className="mt-4 text-[14px] text-secondaire">Seul le gérant peut changer le montage.</p>
          )}
        </form>

        <h3 className="mb-3 mt-10 text-[16px] font-semibold">Fichiers et EPROM</h3>
        <ul className="grid gap-x-8 gap-y-1 text-[14px] sm:grid-cols-2">
          {QUADRANTS.map((q) => (
            <li key={q.fichier} className="flex justify-between border-b border-bordure py-2">
              <span>{q.eprom} · matrice {q.quart}</span>
              <span className="font-mono text-[13px] text-teinte-texte">{q.fichier}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="entete-section"><h2>Historique</h2></div>
        {historique.length === 0 ? (
          <p className="text-secondaire">
            Rien pour l&apos;instant. <Link href="/catalogue" className="lien">Choisir une animation</Link>
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead className="text-secondaire">
                <tr className="border-b border-bordure">
                  <th className="py-2 font-medium">Animation</th>
                  <th className="py-2 font-medium">Montage</th>
                  <th className="py-2 font-medium">Par</th>
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">État</th>
                </tr>
              </thead>
              <tbody>
                {historique.map((g) => (
                  <tr key={g.id} className="border-b border-bordure last:border-0">
                    <td className="py-3 font-semibold">
                      <Link href={`/catalogue/${g.slug}`} className="hover:text-teinte-texte">{g.titre}</Link>
                    </td>
                    <td className="py-3">{MONTAGES[estMontage(g.montage) ? g.montage : "un-compteur"].court} · {g.nb_trames} images</td>
                    <td className="py-3">{g.par}</td>
                    <td className="py-3 tabular-nums text-[13px]">{date(g.cree_le + "Z")}</td>
                    <td className="py-3">
                      <span className={`badge ${g.statut === "chargee" ? "bg-emeraude-50 text-teinte-texte" : "bg-ambre/15 text-[#8a5a00] sombre:text-ambre"}`}>
                        {g.via === "proteus" ? "Publiée dans Proteus" : g.statut === "chargee" ? "Zip chargé" : "Zip téléchargé"}
                      </span>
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
