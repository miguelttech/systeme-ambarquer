import Link from "next/link";
import { exigerUtilisateur } from "@/lib/auth";
import { db } from "@/lib/db";
import { estMontage, MONTAGES, QUADRANTS, type Montage } from "@/lib/croix";
import { changerMontage } from "@/app/actions/compte";

export default async function MaCroix() {
  const u = await exigerUtilisateur();
  const montage = (u.montage ?? "un-compteur") as Montage;
  const historique = db
    .prepare(
      `SELECT g.id, g.montage, g.nb_trames, g.statut, g.cree_le, a.titre, a.slug, ut.nom AS par
       FROM generations g JOIN animations a ON a.id = g.animation_id JOIN utilisateurs ut ON ut.id = g.utilisateur_id
       WHERE g.pharmacie_id = ? ORDER BY g.id DESC LIMIT 30`,
    )
    .all(u.pharmacie_id ?? -1) as {
    id: number; montage: Montage; nb_trames: number; statut: string; cree_le: string; titre: string; slug: string; par: string;
  }[];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-[26px] font-semibold lg:text-[32px]">Ma croix</h1>
        <p className="text-secondaire">Écran LED 16 × 16 · 4 EPROM 27C64 · simulation sous Proteus</p>
      </header>

      <section className="carte p-6">
        <h2 className="text-[22px] font-semibold">Montage</h2>
        <p className="mt-1 text-secondaire">
          Les fichiers .BIN dépendent du montage de votre projet Proteus. Choisissez celui que vous simulez.
        </p>
        <form action={changerMontage} className="mt-5 grid gap-4 md:grid-cols-2">
          {(Object.keys(MONTAGES) as Montage[]).map((id) => (
            <label
              key={id}
              className={`flex cursor-pointer gap-3 rounded-2xl border p-5 ${
                montage === id ? "border-2 border-emeraude-600 bg-emeraude-50" : "border-bordure"
              }`}
            >
              <input type="radio" name="montage" value={id} defaultChecked={montage === id} disabled={u.role !== "gerant"} className="mt-1 accent-emeraude-600" />
              <span>
                <span className="block font-semibold">{MONTAGES[id].nom}</span>
                <span className="text-[14px] text-secondaire">{MONTAGES[id].description}</span>
              </span>
            </label>
          ))}
          {u.role === "gerant" ? (
            <button className="btn-principal md:col-span-2 md:w-fit">Enregistrer le montage</button>
          ) : (
            <p className="text-[14px] text-secondaire md:col-span-2">Seul le gérant peut changer le montage.</p>
          )}
        </form>
        <div className="mt-6 rounded-xl bg-surface-2 p-4 text-[14px]">
          <p className="mb-1 font-semibold">Correspondance fichiers ↔ EPROM (câblage groupe)</p>
          <ul className="grid gap-1 font-mono text-[13px] sm:grid-cols-2">
            {QUADRANTS.map((q) => (
              <li key={q.fichier}>{q.eprom} · matrice {q.quart} → {q.fichier}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="carte p-6">
        <h2 className="text-[22px] font-semibold">Historique des fichiers générés</h2>
        {historique.length === 0 ? (
          <p className="mt-3 text-secondaire">
            Rien pour l&apos;instant. <Link href="/catalogue" className="font-semibold text-teinte-texte hover:underline">Choisir une animation</Link>
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[14px]">
              <thead className="text-secondaire">
                <tr className="border-b border-bordure">
                  <th className="py-2 font-medium">Animation</th>
                  <th className="py-2 font-medium">Montage</th>
                  <th className="py-2 font-medium">Par</th>
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">Statut</th>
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
                    <td className="py-3 font-mono text-[13px]">
                      {new Date(g.cree_le + "Z").toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                    </td>
                    <td className="py-3">
                      <span className={`badge ${g.statut === "chargee" ? "bg-emeraude-50 text-teinte-texte" : "bg-ambre/15 text-[#8a5a00] sombre:text-ambre"}`}>
                        {g.statut === "chargee" ? "Chargée" : "Téléchargée"}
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
