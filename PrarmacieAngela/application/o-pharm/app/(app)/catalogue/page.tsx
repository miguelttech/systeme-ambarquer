import Link from "next/link";
import { Search } from "lucide-react";
import { exigerUtilisateur } from "@/lib/auth";
import { aLeDroit, CATEGORIES, formaterPrix, listerAnimations } from "@/lib/catalogue";
import { CarteAnimation } from "@/components/CarteAnimation";

const ONGLETS = [{ id: "", label: "Tout" }, ...Object.entries(CATEGORIES).map(([id, label]) => ({ id, label })),
  { id: "favoris", label: "Favoris" }, { id: "creations", label: "Mes créations" }];

export default async function Catalogue({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await exigerUtilisateur();
  const { q = "", categorie = "", tri = "popularite" } = await searchParams;
  const animations = listerAnimations({ pharmacieId: u.pharmacie_id, utilisateurId: u.id, q, categorie, tri });
  const lien = (c: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (c) p.set("categorie", c);
    if (tri !== "popularite") p.set("tri", tri);
    const s = p.toString();
    return s ? `/catalogue?${s}` : "/catalogue";
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold lg:text-[32px]">Catalogue</h1>
          <p className="text-secondaire">{animations.length} animation{animations.length > 1 ? "s" : ""} pour votre écran 16 × 16</p>
        </div>
        <form className="flex w-full flex-wrap gap-3 sm:w-auto" action="/catalogue">
          {categorie && <input type="hidden" name="categorie" value={categorie} />}
          <label className="relative flex-1 sm:w-72">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-secondaire" />
            <input name="q" defaultValue={q} placeholder="Rechercher une animation" className="champ pl-10" />
          </label>
          <select name="tri" defaultValue={tri} className="champ w-auto" aria-label="Trier">
            <option value="popularite">Popularité</option>
            <option value="nouveaute">Nouveauté</option>
            <option value="prix">Prix</option>
          </select>
          <button className="btn-principal">Filtrer</button>
        </form>
      </header>

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {ONGLETS.map((o) => (
          <Link
            key={o.id}
            href={lien(o.id)}
            className={`shrink-0 rounded-full border px-4 py-2 text-[14px] font-medium ${
              categorie === o.id ? "border-emeraude-600 bg-emeraude-600 text-white" : "border-bordure bg-surface hover:bg-surface-2"
            }`}
          >
            {o.label}
          </Link>
        ))}
      </nav>

      {animations.length === 0 ? (
        <div className="carte p-10 text-center text-secondaire">
          {categorie === "favoris"
            ? "Vous n'avez pas encore de favori. Ouvrez une animation et touchez le cœur pour l'ajouter."
            : categorie === "creations"
              ? "Vous n'avez pas encore de création. Le Studio arrive à l'étape suivante."
              : "Aucune animation ne correspond à votre recherche."}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {animations.map((a) => (
            <CarteAnimation key={a.id} animation={a} droit={aLeDroit(u, a).ok} prix={formaterPrix(a.prix)} />
          ))}
        </div>
      )}
    </div>
  );
}
