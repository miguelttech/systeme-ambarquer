"use client";
/** Suivi « Appliquer à ma croix » en 5 etapes (adapte : l'utilisateur charge lui-meme les .BIN dans Proteus). */
import { useState } from "react";
import Link from "next/link";
import { Check, Download, LoaderCircle, X } from "lucide-react";
import { confirmerChargement } from "@/app/actions/compte";

type Etape = { titre: string; detail: string; etat: "attente" | "encours" | "ok" | "echec" };

type Props = {
  slug: string;
  titre: string;
  droit: string;
  compatibilite: string;
  fichiers: { eprom: string; quart: string; fichier: string }[];
  deuxCompteurs: boolean;
  tailleKo: number;
  eprom: string;
};

export function Deploiement({ slug, titre, droit, compatibilite, fichiers, deuxCompteurs, tailleKo, eprom }: Props) {
  const [etapes, setEtapes] = useState<Etape[]>([
    { titre: "Droits d'utilisation", detail: droit, etat: "ok" },
    { titre: "Compatibilité", detail: compatibilite, etat: "ok" },
    { titre: "Génération des fichiers", detail: `4 fichiers .BIN de ${tailleKo} Ko, un par EPROM ${eprom}`, etat: "attente" },
    { titre: "Téléchargement", detail: "Un zip avec les 4 fichiers et la notice", etat: "attente" },
    { titre: "Chargement dans Proteus", detail: "À faire par vous, puis à confirmer ici", etat: "attente" },
  ]);
  const [generation, setGeneration] = useState<number | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [confirme, setConfirme] = useState(false);

  const maj = (i: number, e: Partial<Etape>) => setEtapes((l) => l.map((x, k) => (k === i ? { ...x, ...e } : x)));
  const fait = etapes.filter((e) => e.etat === "ok").length;

  async function lancer() {
    setErreur(null);
    setEnCours(true);
    maj(2, { etat: "encours" });
    try {
      const r = await fetch(`/api/binaires/${slug}`);
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { erreur?: string };
        throw new Error(j.erreur ?? "La génération a échoué.");
      }
      const blob = await r.blob();
      setGeneration(Number(r.headers.get("X-Generation-Id")));
      maj(2, { etat: "ok" });
      maj(3, { etat: "encours" });
      const nom = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "o-pharm.zip";
      const url = URL.createObjectURL(blob);
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = nom;
      lien.click();
      URL.revokeObjectURL(url);
      maj(3, { etat: "ok", detail: `${nom} (${Math.round(blob.size / 1024)} Ko)` });
      maj(4, { etat: "encours" });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Erreur inconnue";
      setErreur(message);
      setEtapes((l) => l.map((x) => (x.etat === "encours" ? { ...x, etat: "echec" } : x)));
    } finally {
      setEnCours(false);
    }
  }

  async function confirmer() {
    if (!generation) return;
    await confirmerChargement(generation);
    setConfirme(true);
    maj(4, { etat: "ok", detail: "Confirmé : la croix affiche la nouvelle animation" });
  }

  return (
    <div className="carte p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] text-secondaire">Animation</p>
          <h2 className="text-[22px] font-semibold">{titre}</h2>
        </div>
        <span className={`badge ${confirme ? "bg-emeraude-50 text-teinte-texte" : "bg-surface-2 text-secondaire"}`}>
          {confirme ? "Installée" : enCours ? "En cours" : generation ? "À charger" : "En attente"}
        </span>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-emeraude-600 transition-all" style={{ width: `${(fait / 5) * 100}%` }} />
      </div>

      <ol className="mt-6 space-y-4">
        {etapes.map((e, i) => (
          <li key={e.titre} className="flex gap-4">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-[14px] font-semibold ${
                e.etat === "ok"
                  ? "border-emeraude-600 bg-emeraude-600 text-white"
                  : e.etat === "echec"
                    ? "border-erreur bg-erreur text-white"
                    : e.etat === "encours"
                      ? "border-emeraude-600 text-teinte-texte"
                      : "border-bordure text-secondaire"
              }`}
            >
              {e.etat === "ok" ? <Check size={18} /> : e.etat === "echec" ? <X size={18} /> : e.etat === "encours" ? <LoaderCircle size={18} className="animate-spin" /> : i + 1}
            </span>
            <div>
              <p className="font-semibold">{e.titre}</p>
              <p className="text-[14px] text-secondaire">{e.detail}</p>
            </div>
          </li>
        ))}
      </ol>

      {erreur && (
        <div className="mt-5 rounded-xl border border-erreur/30 bg-erreur/5 p-4 text-[14px] text-erreur">
          {erreur}
        </div>
      )}

      {generation && !confirme && (
        <div className="mt-6 rounded-xl bg-emeraude-50 p-4 text-[14px]">
          <p className="mb-2 font-semibold text-teinte-texte">Charger les fichiers dans Proteus</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Décompressez le zip dans le dossier de votre projet Proteus.</li>
            <li>
              Double-cliquez sur chaque EPROM 27C64 et remplissez « Image File » :
              <ul className="mt-1 space-y-0.5 font-mono text-[13px]">
                {fichiers.map((f) => (
                  <li key={f.fichier}>{f.eprom} ({f.quart}) → {f.fichier}</li>
                ))}
              </ul>
            </li>
            <li>Lancez la simulation.{deuxCompteurs && " (Projet à deux compteurs.)"}</li>
          </ol>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {!generation ? (
          <button onClick={lancer} disabled={enCours} className="btn-principal flex-1">
            <Download size={18} /> {erreur ? "Réessayer" : "Générer et télécharger"}
          </button>
        ) : !confirme ? (
          <button onClick={confirmer} className="btn-principal flex-1">
            <Check size={18} /> J&apos;ai chargé les fichiers dans Proteus
          </button>
        ) : (
          <Link href="/accueil" className="btn-principal flex-1">Retour à l&apos;accueil</Link>
        )}
        <Link href={`/catalogue/${slug}`} className="btn-secondaire">{confirme ? "Revoir l'aperçu" : "Annuler"}</Link>
      </div>
    </div>
  );
}
