import Link from "next/link";
import { Lock } from "lucide-react";
import type { Animation } from "@/lib/catalogue";
import { CATEGORIES, FORMULES } from "@/lib/catalogue";
import { CroixLed } from "./CroixLed";
import { apercuLeger } from "@/lib/apercu";

/** Carte du catalogue : apercu anime sur fond nuit, titre, statut (inclus / prix / verrouille). */
export function CarteAnimation({ animation: a, droit, prix }: { animation: Animation; droit: boolean; prix: string }) {
  return (
    <Link
      href={`/catalogue/${a.slug}`}
      className="group overflow-hidden rounded-2xl border border-bordure bg-surface transition hover:shadow-[var(--ombre)]"
    >
      <div className="relative flex justify-center bg-nuit-900 py-5">
        <CroixLed {...apercuLeger(a.trames, a.duree_image_ms)} taille={128} />
        {!droit && (
          <span className="absolute right-3 top-3 rounded-lg bg-white/10 p-1.5 text-white" title="Verrouillée">
            <Lock size={16} strokeWidth={1.8} />
          </span>
        )}
      </div>
      <div className="p-4">
        <p className="text-[13px] text-secondaire">{CATEGORIES[a.categorie] ?? "Ma création"}</p>
        <h3 className="mt-0.5 font-sans text-[17px] font-semibold leading-snug group-hover:text-teinte-texte">{a.titre}</h3>
        <p className={`mt-1 text-[14px] font-semibold ${droit ? "text-teinte-texte" : "text-texte"}`}>
          {droit ? "Inclus" : `${FORMULES[a.formule].nom} · ${prix}`}
        </p>
      </div>
    </Link>
  );
}
