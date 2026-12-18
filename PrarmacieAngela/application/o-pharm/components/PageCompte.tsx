import Link from "next/link";
import { trouverAnimation } from "@/lib/catalogue";
import { Logo } from "./Logo";
import { CroixLed } from "./CroixLed";
import { compacter } from "@/lib/apercu";

/**
 * Écrans de connexion et d'inscription.
 * Fond : une vraie croix de pharmacie à LED photographiée dans une rue de Paris (Wikimedia Commons),
 * retournée sur grand écran pour que la croix reste entière à gauche du panneau.
 * À droite, sur toute la hauteur, un panneau de verre dépoli sans arrondi porte le formulaire et, en
 * tête, la croix virtuelle de Pharmacie Angela qui joue une animation du catalogue : la croix réelle à gauche,
 * celle que l'on programme à droite.
 */
export async function PageCompte({ titre, sousTitre, children }: { titre: string; sousTitre: string; children: React.ReactNode }) {
  const vitrine = (await trouverAnimation("angela-eveil-de-la-croix")) ?? (await trouverAnimation("onde-jaillissante"));
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#06110c] text-white">
      <picture>
        <source media="(max-width: 900px)" srcSet="/images/pharmacie-croix-960.webp" />
        <source media="(max-width: 2000px)" srcSet="/images/pharmacie-croix-1920.webp" />
        <img
          src="/images/pharmacie-croix-3840.webp"
          alt="Croix verte à LED d'une pharmacie, accrochée à une façade de Paris"
          className="absolute inset-0 h-full w-full object-cover object-[30%_45%] lg:-scale-x-100 lg:object-[40%_45%]"
          fetchPriority="high"
        />
      </picture>
      {/* assombrit vers la droite, là où se pose le verre, sans éteindre la croix */}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(4,12,9,0.6)_0%,rgba(4,12,9,0.08)_30%,rgba(4,12,9,0.08)_55%,rgba(4,12,9,0.45)_100%)]" />

      <div className="relative z-10 flex min-h-screen">
        {/* colonne gauche : marque et légende de la photo */}
        <div className="hidden flex-1 flex-col justify-between p-10 lg:flex">
          <Link href="/" className="w-fit">
            <Logo clair />
          </Link>
          <div className="max-w-md">
            <p className="font-mono text-[12px] uppercase tracking-[0.22em] text-led/90">16 × 16 LED · 4 EPROM</p>
            <p className="mt-3 text-[30px] font-semibold leading-[1.15] tracking-tight [text-shadow:0_2px_24px_rgba(0,0,0,0.6)]">
              La croix de votre pharmacie,<br />programmée depuis le comptoir.
            </p>
            <p className="mt-6 text-[12px] text-white/55">
              Photo : Daniel Stockman, « Pharmacie, Paris 2010 » (image retournée), CC BY-SA 2.0, via Wikimedia Commons.
            </p>
          </div>
        </div>

        {/* panneau de verre */}
        <div className="flex w-full flex-col border-white/15 bg-[rgba(8,22,17,0.32)] px-6 py-8 backdrop-blur-xl backdrop-saturate-150 sm:px-12 lg:w-[480px] lg:border-l xl:w-[520px]">
          <div className="flex items-center justify-between lg:hidden">
            <Link href="/"><Logo clair /></Link>
          </div>

          <div className="mx-auto my-auto w-full max-w-[400px] py-10">
            {vitrine && (
              <div className="mb-8 flex items-center gap-4 border-b border-white/10 pb-6">
                <div className="w-[76px] shrink-0">
                  <CroixLed trames={compacter(vitrine.trames)} dureeMs={vitrine.duree_image_ms} taille="auto" />
                </div>
                <p className="text-[13px] leading-snug text-white/60">
                  En ce moment sur la croix de démonstration :<br />
                  <span className="text-white/90">{vitrine.titre}</span>
                </p>
              </div>
            )}
            <h1 className="text-[34px] font-semibold leading-tight tracking-tight">{titre}</h1>
            <p className="mb-8 mt-2 text-white/65">{sousTitre}</p>
            <div className="formulaire-verre">{children}</div>
          </div>

          <p className="text-[12px] text-white/40 lg:hidden">
            Photo : Daniel Stockman, CC BY-SA 2.0, via Wikimedia Commons.
          </p>
        </div>
      </div>
    </div>
  );
}
