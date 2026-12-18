"use client";
/**
 * Coque de l'application, facon Gmail :
 * - barre du haut : menu, logo, recherche, theme, avatar ;
 * - barre laterale repliable (pleine 256 px / rail d'icones 72 px, depliee au survol), memorisee ;
 * - bouton principal « Creer une animation » en tete, elements arrondis a droite, compteurs ;
 * - section « Categories » (comme les libelles) ;
 * - mobile : tiroir par-dessus la page + onglets du bas.
 */
import { estMontage, MONTAGES } from "@/lib/croix";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarDays, Clapperboard, Cpu, Heart, House, LayoutGrid, LogOut, Menu, PencilLine, Search, Settings2, ShieldCheck,
  ShoppingBag, Sparkles, UserRound,
} from "lucide-react";
import { Logo } from "./Logo";
import { ChoixTheme } from "./ChoixTheme";
import { deconnexion } from "@/app/actions/compte";

const CLE_REPLI = "opharm-menu-replie";

export type InfosCoque = {
  nom: string;
  pharmacie: string | null;
  role: string;
  montage: string | null;
  compteurs: { catalogue: number; longues: number; favoris: number; creations: number; aCharger: number };
  categories: { id: string; nom: string; nombre: number }[];
};

// une couleur de pastille par categorie (comme les libelles Gmail)
const PASTILLES = ["#0B8A5F", "#F5A524", "#C93A3A", "#3B82F6", "#8B5CF6", "#14B8A6", "#E11D48", "#0B8A5F", "#0EA5E9"];

function initiales(nom: string) {
  return nom.split(/\s+/).map((m) => m[0]).slice(0, 2).join("").toUpperCase();
}

export function Coque({ infos, children }: { infos: InfosCoque; children: React.ReactNode }) {
  const chemin = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [replie, setReplie] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [tiroir, setTiroir] = useState(false);

  useEffect(() => setReplie(localStorage.getItem(CLE_REPLI) === "1"), []);
  useEffect(() => setTiroir(false), [chemin, params]);

  const basculer = () => {
    // grand ecran : replier / deplier ; petit ecran : ouvrir le tiroir
    if (window.matchMedia("(min-width: 1024px)").matches) {
      const v = !replie;
      setReplie(v);
      setSurvol(false);
      localStorage.setItem(CLE_REPLI, v ? "1" : "0");
    } else setTiroir((t) => !t);
  };

  const categorieActive = chemin === "/catalogue" ? params.get("categorie") ?? "" : null;
  const typeLongues = chemin === "/catalogue" && params.get("type") === "longues";
  const actif = (href: string, categorie?: string) => {
    if (href.includes("type=longues")) return typeLongues;
    if (categorie !== undefined) return categorieActive === categorie && !typeLongues;
    if (href === "/catalogue") return chemin.startsWith("/catalogue") && (categorieActive === "" || categorieActive === null) && !typeLongues;
    return chemin === href || chemin.startsWith(href + "/");
  };

  const c = infos.compteurs;
  const admin = infos.role === "admin";
  const accueil = admin ? "/admin" : "/accueil";
  // chaque role ne voit que les pages qu'il peut ouvrir (pas de lien qui renvoie ailleurs)
  type Entree = { href: string; label: string; icone: typeof House; categorie?: string; compte?: number; alerte?: boolean };
  const principaux: Entree[] = admin
    ? [
        { href: "/admin", label: "Administration", icone: ShieldCheck },
        { href: "/catalogue", label: "Catalogue", icone: LayoutGrid, compte: c.catalogue },
        { href: "/catalogue?type=longues", label: "Animations longues", icone: Clapperboard, compte: c.longues },
        { href: "/catalogue?categorie=favoris", categorie: "favoris", label: "Favoris", icone: Heart, compte: c.favoris },
        { href: "/abonnement", label: "Abonnements", icone: ShoppingBag },
        { href: "/ma-croix", label: "Croix des pharmacies", icone: Cpu },
        { href: "/programmation", label: "Programmation", icone: CalendarDays },
        { href: "/parametres", label: "Paramètres", icone: Settings2 },
      ]
    : [
        { href: "/accueil", label: "Accueil", icone: House },
        { href: "/catalogue", label: "Catalogue", icone: LayoutGrid, compte: c.catalogue },
        { href: "/catalogue?type=longues", label: "Animations longues", icone: Clapperboard, compte: c.longues },
        { href: "/catalogue?categorie=favoris", categorie: "favoris", label: "Favoris", icone: Heart, compte: c.favoris },
        { href: "/catalogue?categorie=creations", categorie: "creations", label: "Mes créations", icone: Sparkles, compte: c.creations },
        { href: "/ma-croix", label: "Ma croix", icone: Cpu, compte: c.aCharger, alerte: c.aCharger > 0 },
        { href: "/programmation", label: "Programmation", icone: CalendarDays },
        { href: "/abonnement", label: "Abonnement", icone: ShoppingBag },
        { href: "/parametres", label: "Paramètres", icone: Settings2 },
      ];
  const onglets: Entree[] = admin
    ? [
        { href: "/admin", label: "Admin", icone: ShieldCheck },
        { href: "/catalogue", label: "Catalogue", icone: LayoutGrid },
        { href: "/studio", label: "Créer", icone: PencilLine },
        { href: "/abonnement", label: "Abonnements", icone: ShoppingBag },
        { href: "/parametres", label: "Profil", icone: UserRound },
      ]
    : [
        { href: "/accueil", label: "Accueil", icone: House },
        { href: "/catalogue", label: "Catalogue", icone: LayoutGrid },
        { href: "/studio", label: "Créer", icone: PencilLine },
        { href: "/ma-croix", label: "Ma croix", icone: Cpu },
        { href: "/programmation", label: "Planning", icone: CalendarDays },
      ];

  const etroit = replie && !survol; // rail d'icones seulement

  const contenuMenu = (mode: "lateral" | "tiroir") => {
    const compact = mode === "lateral" && etroit;
    return (
      <div className="flex h-full flex-col overflow-y-auto overflow-x-hidden pb-4">
        <div className={`px-3 pb-3 pt-2 ${compact ? "flex justify-center" : ""}`}>
          <Link
            href="/studio"
            title="Studio de création : dessiner et animer"
            className={`flex h-14 items-center gap-3 rounded-2xl bg-emeraude-50 font-semibold text-teinte-texte shadow-[var(--ombre)] transition hover:brightness-95 ${
              compact ? "w-14 justify-center" : "px-5"
            }`}
          >
            <PencilLine size={22} strokeWidth={1.8} className="shrink-0" />
            {!compact && <span className="whitespace-nowrap">Studio de création</span>}
          </Link>
        </div>

        <nav className="flex flex-col pr-3">
          {principaux.map((e) => {
            const Icone = e.icone;
            const est = actif(e.href, e.categorie);
            return (
              <Link
                key={e.href}
                href={e.href}
                title={e.label}
                className={`relative flex h-10 items-center gap-4 text-[14px] transition ${
                  compact ? "mx-auto w-12 justify-center rounded-full" : "rounded-r-full pl-6 pr-4"
                } ${est ? "bg-emeraude-50 font-semibold text-teinte-texte" : "text-texte hover:bg-surface-2"}`}
              >
                <Icone size={20} strokeWidth={est ? 2.2 : 1.8} className="shrink-0" />
                {!compact && <span className="flex-1 truncate">{e.label}</span>}
                {!compact && e.compte !== undefined && e.compte > 0 && (
                  <span className={`text-[12px] ${e.alerte ? "font-semibold text-ambre" : "font-semibold"}`}>{e.compte}</span>
                )}
                {compact && e.alerte && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-ambre" />}
              </Link>
            );
          })}
        </nav>

        {!compact && (
          <div className="mt-4 pr-3">
            <p className="px-6 pb-1 pt-2 text-[13px] font-semibold text-secondaire">Catégories</p>
            {infos.categories.map((cat, i) => {
              const est = actif("", cat.id);
              return (
                <Link
                  key={cat.id}
                  href={`/catalogue?categorie=${cat.id}`}
                  className={`flex h-9 items-center gap-4 rounded-r-full pl-6 pr-4 text-[14px] ${
                    est ? "bg-emeraude-50 font-semibold text-teinte-texte" : "text-texte hover:bg-surface-2"
                  }`}
                >
                  <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: PASTILLES[i % PASTILLES.length] }} />
                  <span className="flex-1 truncate">{cat.nom}</span>
                  <span className="text-[12px] text-secondaire">{cat.nombre}</span>
                </Link>
              );
            })}
          </div>
        )}

        {!admin && (
          <div className={`mt-auto pt-4 ${compact ? "flex flex-col items-center gap-3" : "px-3"}`}>
            {compact ? (
              <Link href="/ma-croix" title="Ma croix · Proteus" className="boitier flex h-10 w-10 items-center justify-center rounded-full">
                <span className="h-2.5 w-2.5 rounded-full bg-led shadow-[0_0_8px_#3DF59A]" />
              </Link>
            ) : (
              <Link href="/ma-croix" className="boitier block p-4 transition hover:brightness-110">
                <div className="flex items-center gap-2 font-semibold">
                  <span className="h-2 w-2 rounded-full bg-led shadow-[0_0_8px_#3DF59A]" />
                  {infos.pharmacie ?? "Ma croix"}
                </div>
                <p className="plaque mt-2">
                  {MONTAGES[estMontage(infos.montage) ? infos.montage : "un-compteur"].court}
                </p>
              </Link>
            )}
          </div>
        )}
      </div>
    );
  };

  const largeur = replie ? "lg:pl-[72px]" : "lg:pl-[256px]";

  return (
    <div className="min-h-screen">
      {/* barre du haut */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2 border-b border-bordure bg-surface px-2 sm:gap-4 sm:px-4">
        <button
          onClick={basculer}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-secondaire hover:bg-surface-2"
          aria-label="Menu principal"
          title="Menu principal"
        >
          <Menu size={22} strokeWidth={1.8} />
        </button>
        <Link href={accueil} className="shrink-0">
          <span className="hidden sm:inline"><Logo /></span>
          <span className="sm:hidden"><Logo texte={false} /></span>
        </Link>
        <form
          className="mx-auto hidden w-full max-w-[720px] md:block"
          onSubmit={(ev) => {
            ev.preventDefault();
            const q = String(new FormData(ev.currentTarget).get("q") ?? "").trim();
            router.push(q ? `/catalogue?q=${encodeURIComponent(q)}` : "/catalogue");
          }}
        >
          <label className="flex h-12 items-center gap-3 rounded-full bg-surface-2 px-4 focus-within:bg-surface focus-within:shadow-[var(--ombre)]">
            <Search size={20} strokeWidth={1.8} className="text-secondaire" />
            <input
              name="q"
              defaultValue={chemin === "/catalogue" ? params.get("q") ?? "" : ""}
              placeholder="Rechercher une animation"
              className="w-full bg-transparent text-[16px] text-texte outline-none placeholder:text-secondaire"
            />
          </label>
        </form>
        <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
          <span className="hidden sm:block"><ChoixTheme compact /></span>
          <div className="group relative">
            <button
              className="flex h-10 w-10 items-center justify-center rounded-full bg-emeraude-600 font-semibold text-white"
              aria-label={`Compte de ${infos.nom}`}
            >
              {initiales(infos.nom)}
            </button>
            <div className="invisible absolute right-0 top-12 w-72 rounded-2xl border border-bordure bg-surface p-4 opacity-0 shadow-[var(--ombre)] transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <p className="font-semibold">{infos.nom}</p>
              <p className="text-[13px] text-secondaire">
                {infos.pharmacie ?? "Administration"} · {infos.role === "gerant" ? "gérant" : infos.role === "employe" ? "employé" : "administrateur"}
              </p>
              <div className="mt-3 sm:hidden"><ChoixTheme /></div>
              <div className="mt-3 flex gap-2">
                <Link href="/parametres" className="btn-secondaire h-10 flex-1 text-[14px]">
                  <UserRound size={16} /> Mon compte
                </Link>
                <form action={deconnexion} className="flex-1">
                  <button className="btn-secondaire h-10 w-full text-[14px]">
                    <LogOut size={16} /> Quitter
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* barre laterale (grand ecran) */}
      <aside
        onMouseEnter={() => replie && setSurvol(true)}
        onMouseLeave={() => setSurvol(false)}
        className={`fixed bottom-0 left-0 top-16 z-30 hidden bg-surface pt-2 transition-[width] duration-200 lg:block ${
          etroit ? "w-[72px]" : "w-[256px]"
        } ${replie && survol ? "shadow-[var(--ombre)]" : ""}`}
      >
        {contenuMenu("lateral")}
      </aside>

      {/* tiroir (petit ecran) */}
      {tiroir && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-nuit-900/50" aria-label="Fermer le menu" onClick={() => setTiroir(false)} />
          <aside className="absolute bottom-0 left-0 top-0 w-[280px] bg-surface pt-4">
            <div className="px-6 pb-3"><Logo /></div>
            {contenuMenu("tiroir")}
          </aside>
        </div>
      )}

      <main className={`px-4 pb-24 pt-[92px] transition-[padding] duration-200 sm:px-6 lg:pb-16 ${largeur}`}>
        <div className="mx-auto max-w-[1400px] lg:px-6">{children}</div>
      </main>

      {/* onglets du bas (mobile, comme les maquettes) */}
      <nav className={`fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-bordure bg-surface lg:hidden`}>
        {onglets.map(({ href, label, icone: Icone }) => (
          <Link
            key={href}
            href={href}
            className={`flex h-16 flex-col items-center justify-center gap-1 text-[12px] font-medium ${
              chemin === href || chemin.startsWith(href + "/") ? "text-teinte-texte" : "text-secondaire"
            }`}
          >
            <Icone size={22} strokeWidth={1.8} />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
