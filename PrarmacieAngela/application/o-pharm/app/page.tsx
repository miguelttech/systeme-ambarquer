import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ChoixTheme } from "@/components/ChoixTheme";
import { VitrineStyles } from "@/components/VitrineStyles";
import { trouverAnimation } from "@/lib/catalogue";

const STYLES = ["angela-eveil-de-la-croix", "angela-lettres-qui-tombent", "angela-coupe-hygie-serpent", "angela-ecg-et-coeur", "angela-feu-artifice-croix"];

const ETAPES = [
  ["Choisir", "Une animation du catalogue, ou la vôtre créée dans le Studio."],
  ["Voir", "L'aperçu fidèle sur la croix virtuelle, de nuit comme de jour."],
  ["Télécharger", "O-Pharm vérifie vos droits et génère les 4 fichiers des EPROM."],
  ["Charger", "Vous placez les fichiers dans les EPROM de votre projet Proteus."],
];

export default function Accueil() {
  const styles = STYLES.map((s) => trouverAnimation(s)).filter((a) => a !== null);
  return (
    <div className="min-h-screen">
      <section className="bg-nuit-900 text-white">
        <header className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-6 sm:px-8">
          <Logo clair />
          <div className="flex items-center gap-3">
            <ChoixTheme compact />
            <Link href="/connexion" className="btn-sombre">Se connecter</Link>
            <Link href="/inscription" className="btn-led hidden sm:inline-flex">Créer un compte</Link>
          </div>
        </header>
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 pb-20 pt-8 sm:px-8 lg:grid-cols-2">
          <div>
            <h1 className="text-[34px] font-bold leading-[1.08] lg:text-[48px]">Votre croix, votre lumière.</h1>
            <p className="mt-5 max-w-[520px] text-[17px] text-white/75">
              Choisissez une animation, prévisualisez-la sur une croix virtuelle fidèle, et récupérez en un geste les
              fichiers à charger dans les mémoires de votre écran LED 16 × 16.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/inscription" className="btn-led">Inscrire ma pharmacie</Link>
              <Link href="/connexion" className="btn-sombre">Voir le catalogue</Link>
            </div>
          </div>
          <VitrineStyles styles={styles.map((a) => ({ titre: a.titre, trames: a.trames, dureeMs: a.duree_image_ms }))} />
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-8">
        <h2 className="text-[26px] font-semibold lg:text-[32px]">Comment ça marche</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ETAPES.map(([titre, texte], i) => (
            <li key={titre} className="carte p-6">
              <span className="font-mono text-[13px] text-teinte-texte">0{i + 1}</span>
              <h3 className="mt-2 text-[22px] font-semibold">{titre}</h3>
              <p className="mt-2 text-secondaire">{texte}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
