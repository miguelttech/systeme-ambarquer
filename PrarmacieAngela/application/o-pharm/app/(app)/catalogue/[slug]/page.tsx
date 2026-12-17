import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Heart } from "lucide-react";
import { exigerUtilisateur } from "@/lib/auth";
import { db } from "@/lib/db";
import { aLeDroit, CATEGORIES, favorisDe, FORMULES, formaterPrix, trouverAnimation } from "@/lib/catalogue";
import { dureeTexte, MONTAGES, validerAnimation, type Montage } from "@/lib/croix";
import { ApercuAnimation } from "@/components/ApercuAnimation";
import { basculerFavori } from "@/app/actions/compte";

export default async function Apercu({ params }: { params: Promise<{ slug: string }> }) {
  const u = await exigerUtilisateur();
  const { slug } = await params;
  const a = trouverAnimation(slug, u.pharmacie_id);
  if (!a) notFound();

  const droit = aLeDroit(u, a);
  const montage = (u.montage ?? "un-compteur") as Montage;
  const erreurs = validerAnimation(a.trames, montage, a.duree_image_ms);
  const favori = favorisDe(u.id).has(a.id);
  const derniere = db
    .prepare(
      `SELECT a.slug FROM generations g JOIN animations a ON a.id = g.animation_id
       WHERE g.pharmacie_id = ? ORDER BY g.id DESC LIMIT 1`,
    )
    .get(u.pharmacie_id ?? -1) as { slug: string } | undefined;
  const precedente = derniere ? trouverAnimation(derniere.slug, u.pharmacie_id) : null;
  const duree = dureeTexte(a.trames.length, a.duree_image_ms);
  const basculer = basculerFavori.bind(null, a.id);

  return (
    <div className="space-y-6">
      <Link href="/catalogue" className="inline-flex items-center gap-2 font-medium text-teinte-texte hover:underline">
        <ArrowLeft size={18} /> Catalogue
      </Link>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <ApercuAnimation trames={a.trames} dureeMs={a.duree_image_ms} avant={precedente?.trames} avantDureeMs={precedente?.duree_image_ms} />

        <aside className="carte flex flex-col p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] text-secondaire">{CATEGORIES[a.categorie] ?? "Ma création"}</p>
              <h1 className="text-[26px] font-semibold leading-tight">{a.titre}</h1>
            </div>
            <form action={basculer}>
              <button
                className={`rounded-xl border p-2.5 ${favori ? "border-erreur/30 bg-erreur/10 text-erreur" : "border-bordure text-secondaire hover:bg-surface-2"}`}
                aria-label={favori ? "Retirer des favoris" : "Ajouter aux favoris"}
                title={favori ? "Retirer des favoris" : "Ajouter aux favoris"}
              >
                <Heart size={20} strokeWidth={1.8} fill={favori ? "currentColor" : "none"} />
              </button>
            </form>
          </div>
          <p className="mt-3 text-secondaire">{a.description}</p>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-bordure py-5 text-[14px]">
            <div>
              <dt className="text-secondaire">Images</dt>
              <dd className="font-semibold">{a.trames.length} × {a.duree_image_ms} ms{a.duree_image_ms < 256 && ` · ${Math.round(1000 / a.duree_image_ms)} img/s`}</dd>
            </div>
            <div>
              <dt className="text-secondaire">Durée</dt>
              <dd className="font-semibold">{duree}, en boucle</dd>
            </div>
            <div>
              <dt className="text-secondaire">Formule</dt>
              <dd className="font-semibold">{FORMULES[a.formule].nom}</dd>
            </div>
            <div>
              <dt className="text-secondaire">Prix à l&apos;unité</dt>
              <dd className="font-semibold">{formaterPrix(a.prix)}</dd>
            </div>
          </dl>

          <div className="mt-5 space-y-2 text-[14px]">
            <p className={`font-medium ${droit.ok ? "text-teinte-texte" : "text-texte"}`}>
              {droit.ok ? "✓" : "🔒"} {droit.raison}
            </p>
            <p className={`font-medium ${erreurs.length ? "text-erreur" : "text-teinte-texte"}`}>
              {erreurs.length ? `✕ ${erreurs[0]}` : `✓ Compatible avec votre montage : ${MONTAGES[montage].nom}`}
            </p>
          </div>

          <div className="mt-auto space-y-2 pt-6">
            {a.origine === "creation" && u.role !== "admin" && (
              <Link href={`/studio?creation=${a.slug}`} className="btn-secondaire w-full">Modifier dans le Studio</Link>
            )}
            {u.role === "admin" ? (
              <p className="text-[14px] text-secondaire">Les administrateurs prévisualisent ; les pharmacies appliquent.</p>
            ) : droit.ok ? (
              <Link href={`/ma-croix/appliquer/${a.slug}`} className="btn-principal w-full">Appliquer à ma croix</Link>
            ) : u.role === "gerant" ? (
              <Link href={`/abonnement?animation=${a.slug}`} className="btn-principal w-full">Débloquer</Link>
            ) : (
              <p className="text-[14px] text-secondaire">Demandez au gérant de débloquer cette animation.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
