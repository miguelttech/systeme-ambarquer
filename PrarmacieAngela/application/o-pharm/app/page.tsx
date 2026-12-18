import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ChoixTheme } from "@/components/ChoixTheme";
import { VitrineStyles } from "@/components/VitrineStyles";
import { trouverAnimation } from "@/lib/catalogue";

export const revalidate = 3600; // vitrine relue au plus une fois par heure

const STYLES = ["angela-eveil-de-la-croix", "angela-lettres-qui-tombent", "angela-coupe-hygie-serpent", "angela-ecg-et-coeur", "angela-feu-artifice-croix"];

const ETAPES = [
  ["Choisir", "Une animation du catalogue, ou la vôtre créée dans le Studio."],
  ["Voir", "L'aperçu fidèle sur la croix virtuelle, de nuit comme de jour."],
  ["Générer", "L’application vérifie vos droits et fabrique les 4 fichiers des EPROM."],
  ["Publier", "Les fichiers partent dans le projet Proteus et la simulation redémarre."],
];

export default async function Accueil() {
  const styles = (await Promise.all(STYLES.map((s) => trouverAnimation(s)))).filter((a) => a !== null);
  return (
    <div className="min-h-screen">
      <section className="bg-nuit-900 text-white">
        <header className="mx-auto flex max-w-[1280px] items-center justify-between px-4 py-6 sm:px-8">
          <Logo clair />
          <div className="flex items-center gap-3">
            <ChoixTheme compact />
            <Link href="/connexion" className="btn-sombre">Se connecter</Link>
            <Link href="/inscription" className="btn-led hidden sm:inline-flex">Créer un compte</Link>
          </div>
        </header>
        <div className="mx-auto grid max-w-[1280px] items-center gap-12 px-4 pb-20 pt-8 sm:px-8 lg:grid-cols-2">
          <div>
            <h1 className="text-[34px] font-semibold leading-[1.08] lg:text-[48px]">Votre croix, votre lumière.</h1>
            <p className="mt-5 max-w-[520px] text-[16px] text-white/75">
              Choisissez une animation, prévisualisez-la sur une croix virtuelle fidèle, et récupérez en un geste les
              fichiers à charger dans les mémoires de votre écran LED 16 × 16.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/inscription" className="btn-led">Inscrire ma pharmacie</Link>
              <Link href="/connexion" className="btn-sombre">J&apos;ai déjà un compte</Link>
            </div>
          </div>
          <VitrineStyles styles={styles.map((a) => ({ titre: a.titre, trames: a.trames, dureeMs: a.duree_image_ms }))} />
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-4 py-20 sm:px-8">
        <h2 className="titre-page">De l&apos;écran à la croix</h2>
        <ol className="mt-10 grid gap-10 border-t border-bordure pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {ETAPES.map(([titre, texte], i) => (
            <li key={titre}>
              <span className="tabular-nums text-[13px] text-teinte-texte">Étape {i + 1}</span>
              <h3 className="mt-1 text-[20px] font-semibold">{titre}</h3>
              <p className="mt-2 text-secondaire">{texte}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
