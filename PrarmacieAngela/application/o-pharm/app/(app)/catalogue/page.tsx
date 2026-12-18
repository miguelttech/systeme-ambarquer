import Link from "next/link";
import { Search } from "lucide-react";
import { exigerUtilisateur } from "@/lib/auth";
import { achatsDe, aLeDroit, CATEGORIES, formaterPrix, listerAnimations } from "@/lib/catalogue";
import { CarteAnimation } from "@/components/CarteAnimation";
import { CarteLongue } from "@/components/CarteLongue";

export default async function Catalogue({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await exigerUtilisateur();
  const achats = await achatsDe(u.pharmacie_id);
  const admin = u.role === "admin";
  const { q = "", categorie = "", tri = "popularite", type = "" } = await searchParams;
  const animations = (await listerAnimations({ pharmacieId: u.pharmacie_id, utilisateurId: u.id, q, categorie, tri, type }));
  const longues = type === "longues";
  const onglets = [
    { id: "", label: "Tout" },
    ...Object.entries(CATEGORIES).map(([id, label]) => ({ id, label })),
    { id: "favoris", label: "Favoris" },
    ...(admin ? [] : [{ id: "creations", label: "Mes créations" }]),
  ];
  const lien = (c: string, ty = type) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (ty) p.set("type", ty);
    if (c) p.set("categorie", c);
    if (tri !== "popularite") p.set("tri", tri);
    const s = p.toString();
    return s ? `/catalogue?${s}` : "/catalogue";
  };
  const titre = onglets.find((o) => o.id === categorie)?.label ?? "Tout";

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="surtitre">{animations.length} animation{animations.length > 1 ? "s" : ""} · écran 16 × 16</p>
          <h1 className="titre-page mt-2">{longues ? "Animations longues" : categorie ? titre : "Catalogue"}</h1>
        </div>
        <form className="flex w-full flex-wrap gap-2 sm:w-auto" action="/catalogue">
          {categorie && <input type="hidden" name="categorie" value={categorie} />}
          {type && <input type="hidden" name="type" value={type} />}
          <label className="relative flex-1 sm:w-72">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-secondaire" />
            <input name="q" defaultValue={q} placeholder="Rechercher" aria-label="Rechercher une animation" className="champ pl-10" />
          </label>
          <select name="tri" defaultValue={tri} className="champ w-auto" aria-label="Trier">
            <option value="popularite">Les plus utilisées</option>
            <option value="nouveaute">Les plus récentes</option>
            <option value="prix">Prix croissant</option>
          </select>
          <button className="btn-principal">Afficher</button>
        </form>
      </header>

      <div className="inline-flex max-w-full overflow-x-auto rounded-xl bg-surface-2 p-1" role="tablist" aria-label="Type d'animation">
        {[["", "Tout"], ["courtes", "Motifs courts"], ["longues", "Animations longues"]].map(([id, nom]) => (
          <Link key={id} href={lien(categorie, id)} role="tab" aria-selected={type === id}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-[14px] font-semibold transition sm:px-4 ${type === id ? "bg-surface text-teinte-texte shadow-[var(--ombre)]" : "text-secondaire hover:text-texte"}`}>
            {nom}
          </Link>
        ))}
      </div>

      <nav className="-mx-4 flex gap-6 overflow-x-auto border-b border-bordure px-4" aria-label="Catégories">
        {onglets.map((o) => (
          <Link
            key={o.id}
            href={lien(o.id)}
            aria-current={categorie === o.id ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 pb-3 text-[14px] font-medium transition ${
              categorie === o.id ? "border-emeraude-600 text-teinte-texte" : "border-transparent text-secondaire hover:text-texte"
            }`}
          >
            {o.label}
          </Link>
        ))}
      </nav>

      {q && (
        <p className="text-[14px] text-secondaire">
          Résultats pour « <b className="text-texte">{q}</b> » ·{" "}
          <Link href={lien(categorie)} className="lien">effacer la recherche</Link>
        </p>
      )}

      {animations.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-[16px] font-semibold">
            {categorie === "favoris" ? "Aucun favori" : categorie === "creations" ? "Aucune création" : "Aucune animation trouvée"}
          </p>
          <p className="mt-1 text-secondaire">
            {categorie === "favoris"
              ? "Ouvrez une animation et touchez le cœur pour la retrouver ici."
              : categorie === "creations"
                ? "Dessinez votre propre animation, image par image ou en message défilant."
                : "Essayez un autre mot, ou une autre catégorie."}
          </p>
          {categorie === "creations" && <Link href="/studio" className="btn-principal mt-6">Ouvrir le Studio de création</Link>}
        </div>
      ) : longues ? (
        <div className="space-y-14">
          <p className="-mt-2 max-w-2xl text-secondaire">
            Des spectacles complets qui remplissent toute la mémoire des EPROM 27C512 (65 s à 31 images/s) et bouclent sans
            coupure. Ils demandent le montage à deux compteurs et 27C512.
          </p>
          {animations.map((a) => (
            <CarteLongue key={a.id} animation={a} droit={aLeDroit(u, a, achats).ok} prix={formaterPrix(a.prix)} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-5 gap-y-9 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {animations.map((a) => (
            <CarteAnimation key={a.id} animation={a} droit={aLeDroit(u, a, achats).ok} prix={formaterPrix(a.prix)} />
          ))}
        </div>
      )}
    </div>
  );
}
