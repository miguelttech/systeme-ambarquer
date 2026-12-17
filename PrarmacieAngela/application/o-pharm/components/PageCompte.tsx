import Link from "next/link";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Logo } from "./Logo";
import { CroixLed } from "./CroixLed";
import { ChoixTheme } from "./ChoixTheme";

/** Mise en page des ecrans d'authentification : formulaire a gauche, croix animee sur fond nuit a droite. */
export function PageCompte({ titre, sousTitre, children }: { titre: string; sousTitre: string; children: React.ReactNode }) {
  const motifs = JSON.parse(readFileSync(join(process.cwd(), "..", "seed", "motifs.json"), "utf8")) as {
    slug: string;
    trames: string[][];
  }[];
  const vitrine = motifs.find((m) => m.slug === "onde-jaillissante") ?? motifs[0];
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <Link href="/">
            <Logo />
          </Link>
          <ChoixTheme compact />
        </div>
        <div className="mx-auto my-auto w-full max-w-[420px] py-10">
          <h1 className="text-[34px] font-bold leading-tight lg:text-[40px]">{titre}</h1>
          <p className="mb-8 mt-2 text-secondaire">{sousTitre}</p>
          {children}
        </div>
      </div>
      <div className="hidden items-center justify-center bg-nuit-900 lg:flex">
        <div className="rounded-3xl bg-[#081420] p-8">
          <CroixLed trames={vitrine.trames} taille={360} />
        </div>
      </div>
    </div>
  );
}
