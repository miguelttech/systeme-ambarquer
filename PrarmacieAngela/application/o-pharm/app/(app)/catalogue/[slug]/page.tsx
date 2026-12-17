import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, CircleAlert, Copy, Heart, Lock, PencilLine, Send } from "lucide-react";
import { exigerUtilisateur } from "@/lib/auth";
import { db } from "@/lib/db";
import { aLeDroit, CATEGORIES, favorisDe, FORMULES, formaterPrix, trouverAnimation } from "@/lib/catalogue";
import { dureeTexte, estMontage, MAX_STUDIO, MONTAGES, validerAnimation } from "@/lib/croix";
import { ApercuAnimation } from "@/components/ApercuAnimation";
import { basculerFavori } from "@/app/actions/compte";

export default async function Fiche({ params }: { params: Promise<{ slug: string }> }) {
  const u = await exigerUtilisateur();
  const { slug } = await params;
  const a = trouverAnimation(slug, u.pharmacie_id);
  if (!a) notFound();

  const admin = u.role === "admin";
  const droit = aLeDroit(u, a);
  const montage = estMontage(u.montage) ? u.montage : "un-compteur";
  const erreurs = admin ? [] : validerAnimation(a.trames, montage, a.duree_image_ms);
  const favori = favorisDe(u.id).has(a.id);
  const derniere = db
    .prepare(
      `SELECT a.slug FROM generations g JOIN animations a ON a.id = g.animation_id
       WHERE g.pharmacie_id = ? AND a.slug <> ? ORDER BY g.id DESC LIMIT 1`,
    )
    .get(u.pharmacie_id ?? -1, a.slug) as { slug: string } | undefined;
  const precedente = derniere ? trouverAnimation(derniere.slug, u.pharmacie_id) : null;
  const basculer = basculerFavori.bind(null, a.id);
  const editable = a.trames.length <= MAX_STUDIO;
  const ips = Math.round(1000 / a.duree_image_ms);

  return (
    <div className="space-y-6">
      <Link href={a.origine === "creation" ? "/catalogue?categorie=creations" : `/catalogue?categorie=${a.categorie}`} className="lien inline-flex items-center gap-2 text-[14px]">
        <ArrowLeft size={16} /> {a.origine === "creation" ? "Mes créations" : CATEGORIES[a.categorie] ?? "Catalogue"}
      </Link>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <ApercuAnimation
          trames={a.trames}
          dureeMs={a.duree_image_ms}
          avant={precedente?.trames}
          avantDureeMs={precedente?.duree_image_ms}
          plaque={`${a.trames.length} img · ${ips} img/s · ${dureeTexte(a.trames.length, a.duree_image_ms)}`}
        />

        <aside className="flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="surtitre">{CATEGORIES[a.categorie] ?? "Ma création"}</p>
              <h1 className="titre-page mt-2">{a.titre}</h1>
            </div>
            <form action={basculer}>
              <button
                className={`rounded-full border p-2.5 transition ${favori ? "border-erreur/30 bg-erreur/10 text-erreur" : "border-bordure text-secondaire hover:bg-surface-2"}`}
                aria-label={favori ? "Retirer des favoris" : "Ajouter aux favoris"}
                title={favori ? "Retirer des favoris" : "Ajouter aux favoris"}
              >
                <Heart size={20} strokeWidth={1.8} fill={favori ? "currentColor" : "none"} />
              </button>
            </form>
          </div>
          <p className="mt-4 text-[16px] leading-relaxed text-secondaire">{a.description}</p>

          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-bordure py-5 text-[14px]">
            <div>
              <dt className="text-secondaire">Images</dt>
              <dd className="font-mono font-semibold">{a.trames.length} × {a.duree_image_ms} ms</dd>
            </div>
            <div>
              <dt className="text-secondaire">Durée</dt>
              <dd className="font-mono font-semibold">{dureeTexte(a.trames.length, a.duree_image_ms)}, en boucle</dd>
            </div>
            <div>
              <dt className="text-secondaire">Formule</dt>
              <dd className="font-semibold">{a.origine === "creation" ? "Création privée" : FORMULES[a.formule].nom}</dd>
            </div>
            <div>
              <dt className="text-secondaire">À l&apos;unité</dt>
              <dd className="font-semibold">{formaterPrix(a.prix)}</dd>
            </div>
          </dl>

          {!admin && (
            <ul className="mt-5 space-y-2 text-[14px]">
              <li className="flex gap-2">
                {droit.ok ? <Check size={18} className="shrink-0 text-emeraude-600" /> : <Lock size={18} className="shrink-0 text-secondaire" />}
                {droit.raison}
              </li>
              <li className={`flex gap-2 ${erreurs.length ? "text-erreur" : ""}`}>
                {erreurs.length ? <CircleAlert size={18} className="shrink-0" /> : <Check size={18} className="shrink-0 text-emeraude-600" />}
                {erreurs.length ? erreurs[0] : `Compatible avec votre montage : ${MONTAGES[montage].nom}`}
              </li>
            </ul>
          )}

          <div className="mt-8 space-y-3">
            {admin ? (
              editable && (
                <Link href={`/studio?creation=${a.slug}`} className="btn-principal w-full"><PencilLine size={18} /> Modifier dans le Studio</Link>
              )
            ) : droit.ok ? (
              erreurs.length ? (
                <Link href="/ma-croix" className="btn-principal w-full">Changer de montage</Link>
              ) : (
                <Link href={`/ma-croix/appliquer/${a.slug}`} className="btn-principal w-full"><Send size={18} /> Mettre sur ma croix</Link>
              )
            ) : u.role === "gerant" ? (
              <Link href={`/abonnement?animation=${a.slug}`} className="btn-principal w-full"><Lock size={18} /> Débloquer · {formaterPrix(a.prix)}</Link>
            ) : (
              <p className="text-[14px] text-secondaire">Demandez au gérant de débloquer cette animation.</p>
            )}
            {!admin && a.origine === "creation" && (
              <Link href={`/studio?creation=${a.slug}`} className="btn-secondaire w-full"><PencilLine size={18} /> Modifier</Link>
            )}
            {editable && droit.ok && (
              <Link href={`/studio?depuis=${a.slug}`} className="btn-secondaire w-full"><Copy size={18} /> {admin ? "Dupliquer" : "Créer une variante"}</Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
