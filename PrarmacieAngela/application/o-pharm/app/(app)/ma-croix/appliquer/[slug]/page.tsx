import { notFound, redirect } from "next/navigation";
import { exigerUtilisateur } from "@/lib/auth";
import { aLeDroit, trouverAnimation } from "@/lib/catalogue";
import { maxImages, MONTAGES, QUADRANTS, validerAnimation, type Montage } from "@/lib/croix";
import { CroixLed } from "@/components/CroixLed";
import { Deploiement } from "@/components/Deploiement";

export default async function Appliquer({ params }: { params: Promise<{ slug: string }> }) {
  const u = await exigerUtilisateur(["gerant", "employe"]);
  const { slug } = await params;
  const a = trouverAnimation(slug, u.pharmacie_id);
  if (!a) notFound();
  const droit = aLeDroit(u, a);
  if (!droit.ok) redirect(`/catalogue/${slug}`);
  const montage = (u.montage ?? "un-compteur") as Montage;
  const erreurs = validerAnimation(a.trames, montage, a.duree_image_ms);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[13px] text-teinte-texte">UC15 · UC16</p>
          <h1 className="text-[26px] font-semibold lg:text-[32px]">Appliquer à ma croix</h1>
        </div>
        <span className="badge bg-surface text-texte ring-1 ring-bordure">◆ Simulation Proteus · {MONTAGES[montage].nom}</span>
      </header>
      <div className="grid gap-6 lg:grid-cols-[1fr_460px]">
        <div className="flex flex-col items-center justify-center rounded-3xl bg-nuit-900 p-8">
          <CroixLed trames={a.trames} dureeMs={a.duree_image_ms} taille={320} />
          <p className="mt-4 text-[14px] text-white/60">{a.titre}</p>
        </div>
        {erreurs.length ? (
          <div className="carte p-6 text-erreur">{erreurs.join(" ")}</div>
        ) : (
          <Deploiement
            slug={a.slug}
            titre={a.titre}
            droit={droit.raison}
            compatibilite={`${MONTAGES[montage].nom} · ${a.trames.length} images de ${a.duree_image_ms} ms sur ${maxImages(montage, a.duree_image_ms)} possibles`}
            fichiers={QUADRANTS.map((q) => ({ eprom: q.eprom, quart: q.quart, fichier: q.fichier }))}
            deuxCompteurs={montage !== "un-compteur"}
            tailleKo={MONTAGES[montage].tailleEprom / 1024}
            eprom={MONTAGES[montage].eprom}
          />
        )}
      </div>
    </div>
  );
}
