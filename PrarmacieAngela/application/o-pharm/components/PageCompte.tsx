import Link from "next/link";
import { trouverAnimation } from "@/lib/catalogue";
import { Logo } from "./Logo";
import { CroixLed } from "./CroixLed";
import { ChoixTheme } from "./ChoixTheme";

/** Mise en page des ecrans d'authentification : formulaire a gauche, croix animee sur fond nuit a droite. */
export function PageCompte({ titre, sousTitre, children }: { titre: string; sousTitre: string; children: React.ReactNode }) {
  const vitrine = trouverAnimation("angela-eveil-de-la-croix") ?? trouverAnimation("onde-jaillissante");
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
          <h1 className="text-[34px] font-semibold leading-tight lg:text-[40px]">{titre}</h1>
          <p className="mb-8 mt-2 text-secondaire">{sousTitre}</p>
          {children}
        </div>
      </div>
      <div className="boitier hidden items-center justify-center rounded-none lg:flex">
        {vitrine && (
          <div className="w-full max-w-[440px] p-8">
            <CroixLed trames={vitrine.trames} dureeMs={vitrine.duree_image_ms} taille="auto" />
            <p className="plaque mt-5 text-center">{vitrine.titre}</p>
          </div>
        )}
      </div>
    </div>
  );
}
