import { notFound, redirect } from "next/navigation";
import { exigerUtilisateur } from "@/lib/auth";
import { aLeDroit, trouverAnimation } from "@/lib/catalogue";
import { dureeTexte, estMontage, maxImages, MONTAGES, QUADRANTS, validerAnimation } from "@/lib/croix";
import { infosProteus } from "@/lib/proteus";
import { CroixLed } from "@/components/CroixLed";
import { Deploiement } from "@/components/Deploiement";
import Link from "next/link";

export default async function Appliquer({ params }: { params: Promise<{ slug: string }> }) {
  const u = await exigerUtilisateur(["gerant", "employe"]);
  const { slug } = await params;
  const a = trouverAnimation(slug, u.pharmacie_id);
  if (!a) notFound();
  const droit = aLeDroit(u, a);
  if (!droit.ok) redirect(`/catalogue/${slug}`);
  const montage = estMontage(u.montage) ? u.montage : "un-compteur";
  const m = MONTAGES[montage];
  const erreurs = validerAnimation(a.trames, montage, a.duree_image_ms);

  return (
    <div className="space-y-8">
      <header>
        <p className="surtitre">Ma croix · {m.court}</p>
        <h1 className="titre-page mt-2">{a.titre}</h1>
      </header>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="boitier flex flex-col items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-[560px]">
            <CroixLed trames={a.trames} dureeMs={a.duree_image_ms} taille="auto" />
          </div>
          <p className="plaque mt-6">
            {a.trames.length} images · {a.duree_image_ms} ms · {dureeTexte(a.trames.length, a.duree_image_ms)} en boucle
          </p>
        </div>
        {erreurs.length ? (
          <div className="space-y-4">
            <div className="entete-section"><h2>Incompatible avec votre montage</h2></div>
            <p className="text-erreur">{erreurs.join(" ")}</p>
            <Link href="/ma-croix" className="btn-secondaire">Changer de montage</Link>
          </div>
        ) : (
          <Deploiement
            slugs={[a.slug]}
            controles={[
              { titre: "Droits d'utilisation", detail: droit.raison },
              {
                titre: "Compatibilité",
                detail: `${m.nom} · ${a.trames.length} images sur ${maxImages(montage, a.duree_image_ms)} possibles`,
              },
            ]}
            fichiers={QUADRANTS.map((q) => ({ eprom: q.eprom, quart: q.quart, fichier: q.fichier }))}
            eprom={m.eprom}
            tailleKo={m.tailleEprom / 1024}
            proteus={infosProteus(m.tailleEprom)}
            retour={`/catalogue/${a.slug}`}
          />
        )}
      </div>
    </div>
  );
}
