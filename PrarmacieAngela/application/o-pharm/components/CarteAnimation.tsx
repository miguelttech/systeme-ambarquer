import Link from "next/link";
import { Lock } from "lucide-react";
import type { Animation } from "@/lib/catalogue";
import { CATEGORIES, estLongue } from "@/lib/catalogue";
import { dureeTexte } from "@/lib/croix";
import { CroixLed } from "./CroixLed";
import { apercuLeger } from "@/lib/apercu";

/** Vignette du catalogue : l'écran LED occupe toute la largeur, le texte se tient dessous, sans cadre. */
export function CarteAnimation({ animation: a, droit, prix }: { animation: Animation; droit: boolean; prix: string }) {
  return (
    <Link href={`/catalogue/${a.slug}`} className="group block rounded-2xl">
      <div className="boitier p-2.5 transition group-hover:shadow-[0_0_0_2px_#3DF59A,0_18px_40px_-20px_rgba(61,245,154,.45)]">
        <CroixLed {...apercuLeger(a.trames, a.duree_image_ms, estLongue(a) ? 320 : 160)} taille="auto" />
        {estLongue(a) && <span className="plaque absolute left-3 top-3 rounded-md bg-nuit-900/80 px-1.5 py-0.5 text-led">Longue</span>}
        {!droit && (
          <span className="absolute right-3 top-3 rounded-lg bg-nuit-900/80 p-1.5 text-white" title="Verrouillée">
            <Lock size={14} strokeWidth={2} />
          </span>
        )}
      </div>
      <div className="mt-3 flex items-start justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <h3 className="truncate font-sans text-[16px] font-semibold leading-snug group-hover:text-teinte-texte">{a.titre}</h3>
          <p className="text-[13px] text-secondaire">
            {CATEGORIES[a.categorie] ?? "Ma création"} · {dureeTexte(a.trames.length, a.duree_image_ms)}
          </p>
        </div>
        <span className={`shrink-0 pt-0.5 text-[13px] font-semibold ${droit ? "text-teinte-texte" : "text-texte"}`}>
          {droit ? "Inclus" : prix}
        </span>
      </div>
    </Link>
  );
}
