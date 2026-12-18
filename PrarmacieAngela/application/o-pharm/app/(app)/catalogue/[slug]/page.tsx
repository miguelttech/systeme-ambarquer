import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, CircleAlert, Copy, Heart, Lock, PencilLine, Send } from "lucide-react";
import { exigerUtilisateur } from "@/lib/auth";
import { un } from "@/lib/db";
import { achatsDe, aLeDroit, CATEGORIES, favorisDe, FORMULES, formaterPrix, trouverAnimation } from "@/lib/catalogue";
import { dureeTexte, MAX_STUDIO, maxImages, MONTAGES, QUADRANTS, validerAnimation } from "@/lib/croix";
import { montageDe } from "@/lib/preparation";
import { compacter } from "@/lib/apercu";
import { infosProteus } from "@/lib/proteus";
import { ApercuAnimation } from "@/components/ApercuAnimation";
import { Deploiement } from "@/components/Deploiement";
import { basculerFavori } from "@/app/actions/compte";

export default async function Fiche({ params }: { params: Promise<{ slug: string }> }) {
  const u = await exigerUtilisateur();
  const achats = await achatsDe(u.pharmacie_id);
  const { slug } = await params;
  const a = (await trouverAnimation(slug, u.pharmacie_id));
  if (!a) notFound();

  const admin = u.role === "admin";
  const droit = aLeDroit(u, a, achats);
  const montage = montageDe(u);
  const m = MONTAGES[montage];
  const erreurs = validerAnimation(a.trames, montage, a.duree_image_ms);
  const exportable = (admin || droit.ok) && erreurs.length === 0;
  const favori = (await favorisDe(u.id)).has(a.id);
  const derniere = await un<{ slug: string }>(
      `SELECT a.slug FROM generations g JOIN animations a ON a.id = g.animation_id
       WHERE g.pharmacie_id = ? AND a.slug <> ? ORDER BY g.id DESC LIMIT 1`,
      u.pharmacie_id ?? -1, a.slug);
  const precedente = derniere ? (await trouverAnimation(derniere.slug, u.pharmacie_id)) : null;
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
          trames={compacter(a.trames)}
          dureeMs={a.duree_image_ms}
          avant={precedente ? compacter(precedente.trames) : null}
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
              <dd className="tabular-nums font-semibold">{a.trames.length} × {a.duree_image_ms} ms</dd>
            </div>
            <div>
              <dt className="text-secondaire">Durée</dt>
              <dd className="tabular-nums font-semibold">{dureeTexte(a.trames.length, a.duree_image_ms)}, en boucle</dd>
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

          <ul className="mt-5 space-y-2 text-[14px]">
            {!admin && (
              <li className="flex gap-2">
                {droit.ok ? <Check size={18} className="shrink-0 text-emeraude-600" /> : <Lock size={18} className="shrink-0 text-secondaire" />}
                {droit.raison}
              </li>
            )}
              <li className={`flex gap-2 ${erreurs.length ? "text-erreur" : ""}`}>
                {erreurs.length ? <CircleAlert size={18} className="shrink-0" /> : <Check size={18} className="shrink-0 text-emeraude-600" />}
                {erreurs.length
                  ? erreurs[0]
                  : admin
                    ? `Compatible avec le projet Proteus : ${m.nom}`
                    : `Compatible avec votre montage : ${m.nom}`}
              </li>
            </ul>

          <div className="mt-8 space-y-3">
            {exportable ? (
              <a href="#proteus" className="btn-principal w-full"><Send size={18} /> Mettre dans Proteus</a>
            ) : !admin && !droit.ok ? (
              u.role === "gerant" ? (
                <Link href={`/abonnement?animation=${a.slug}`} className="btn-principal w-full"><Lock size={18} /> Débloquer · {formaterPrix(a.prix)}</Link>
              ) : (
                <p className="text-[14px] text-secondaire">Demandez au gérant de débloquer cette animation.</p>
              )
            ) : (
              !admin && <Link href="/ma-croix" className="btn-principal w-full">Changer de montage</Link>
            )}
            {editable && (admin || a.origine === "creation") && (
              <Link href={`/studio?creation=${a.slug}`} className="btn-secondaire w-full"><PencilLine size={18} /> Modifier dans le Studio</Link>
            )}
            {editable && (admin || droit.ok) && (
              <Link href={`/studio?depuis=${a.slug}`} className="btn-secondaire w-full"><Copy size={18} /> {admin ? "Dupliquer" : "Créer une variante"}</Link>
            )}
          </div>
        </aside>
      </div>

      {exportable && (
        <section id="proteus" className="scroll-mt-24 border-t border-bordure pt-10">
          <p className="surtitre">Fichiers binaires · {m.court}</p>
          <h2 className="mt-2 text-[28px]">Mettre cette animation dans Proteus</h2>
          <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_420px]">
            <div className="max-w-[640px] space-y-6 text-[14px] leading-relaxed">
              <p className="text-secondaire">
                Proteus ne lit pas l&apos;animation directement : il lit le contenu de 4 mémoires EPROM {m.eprom}. L&apos;application
                transforme donc l&apos;animation en 4 fichiers binaires (.BIN), un par EPROM, c&apos;est-à-dire un par quart de l&apos;écran.
              </p>
              <ol className="space-y-5">
                <li className="grid grid-cols-[2rem_1fr] gap-2">
                  <span className="tabular-nums font-semibold text-emeraude-600">1</span>
                  <div>
                    <p className="font-semibold">Générer les fichiers .BIN</p>
                    <p className="text-secondaire">
                      Chaque image est découpée en 4 quarts de 8 × 8 LED, et chaque quart est écrit octet par octet dans le fichier
                      de son EPROM ({maxImages(montage, a.duree_image_ms)} images au plus pour ce montage).
                    </p>
                  </div>
                </li>
                <li className="grid grid-cols-[2rem_1fr] gap-2">
                  <span className="tabular-nums font-semibold text-emeraude-600">2</span>
                  <div>
                    <p className="font-semibold">Charger chaque fichier dans son EPROM</p>
                    <p className="text-secondaire">Dans Proteus, double-clic sur l&apos;EPROM, champ « Image File » :</p>
                    <ul className="mt-2 space-y-0.5 text-[14px]">
                      {QUADRANTS.map((q) => <li key={q.fichier}>{q.eprom} · {q.quart} → <span className="font-mono text-[13px]">{q.fichier}</span></li>)}
                    </ul>
                  </div>
                </li>
                <li className="grid grid-cols-[2rem_1fr] gap-2">
                  <span className="tabular-nums font-semibold text-emeraude-600">3</span>
                  <div>
                    <p className="font-semibold">Relancer la simulation</p>
                    <p className="text-secondaire">Proteus ne relit les EPROM qu&apos;au démarrage : arrêtez puis relancez la simulation.</p>
                  </div>
                </li>
              </ol>
              <p className="text-secondaire">
                Le projet <span className="font-mono text-[13px]">proteus/feu_pharmacie.pdsprj</span>{" "}pointe déjà vers ces 4 fichiers :
                « Publier dans Proteus » fait les étapes 1 à 3 automatiquement. « Télécharger les fichiers .BIN » donne les fichiers pour les
                charger à la main (autre ordinateur, autre projet, rendu à l&apos;enseignant).
              </p>
            </div>
            <Deploiement
              slugs={[a.slug]}
              controles={[
                ...(admin ? [] : [{ titre: "Droits d'utilisation", detail: droit.raison }]),
                { titre: "Compatibilité", detail: `${m.nom} · ${a.trames.length} images sur ${maxImages(montage, a.duree_image_ms)} possibles` },
              ]}
              fichiers={QUADRANTS.map((q) => ({ eprom: q.eprom, quart: q.quart, fichier: q.fichier }))}
              eprom={m.eprom}
              tailleKo={m.tailleEprom / 1024}
              proteus={infosProteus(m.tailleEprom)}
            />
          </div>
        </section>
      )}
    </div>
  );
}
