import Link from "next/link";
import { Lock, Play } from "lucide-react";
import type { Animation } from "@/lib/catalogue";
import { FORMULES } from "@/lib/catalogue";
import { dureeTexte } from "@/lib/croix";
import { apercuLeger } from "@/lib/apercu";
import { CroixLed } from "./CroixLed";

/** Animation longue (spectacle) : grand écran à gauche, fiche à droite. */
export function CarteLongue({ animation: a, droit, prix }: { animation: Animation; droit: boolean; prix: string }) {
  return (
    <Link href={`/catalogue/${a.slug}`} className="group grid items-center gap-6 rounded-3xl sm:grid-cols-[minmax(0,300px)_1fr] lg:gap-10">
      <div className="boitier p-3 transition group-hover:shadow-[0_0_0_2px_#3DF59A,0_24px_60px_-24px_rgba(61,245,154,.5)]">
        <CroixLed {...apercuLeger(a.trames, a.duree_image_ms, 512)} taille="auto" />
        {!droit && (
          <span className="absolute right-4 top-4 rounded-lg bg-nuit-900/80 p-1.5 text-white" title="Verrouillée"><Lock size={14} /></span>
        )}
      </div>
      <div>
        <p className="surtitre">Animation longue · {dureeTexte(a.trames.length, a.duree_image_ms)}</p>
        <h3 className="mt-2 font-titre text-[clamp(24px,2.4vw,34px)] font-semibold leading-tight group-hover:text-teinte-texte">{a.titre}</h3>
        <p className="mt-3 max-w-xl text-secondaire">{a.description}</p>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 font-mono text-[13px]">
          <div><dt className="inline text-secondaire">images </dt><dd className="inline">{a.trames.length}</dd></div>
          <div><dt className="inline text-secondaire">cadence </dt><dd className="inline">{Math.round(1000 / a.duree_image_ms)} img/s</dd></div>
        </dl>
        <p className="mt-5 inline-flex items-center gap-2 font-semibold text-teinte-texte">
          <Play size={16} /> {droit ? "Voir et mettre sur ma croix" : `${FORMULES[a.formule].nom} · ${prix}`}
        </p>
      </div>
    </Link>
  );
}
