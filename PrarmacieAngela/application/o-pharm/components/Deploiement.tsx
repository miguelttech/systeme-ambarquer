"use client";
/**
 * Envoi d'une animation (ou d'une séquence) à la croix :
 * - « Publier dans Proteus » : les 4 .BIN sont écrits dans le dossier du projet et la simulation est relancée ;
 * - « Télécharger le zip » : pour un autre projet Proteus, chargement manuel puis confirmation.
 */
import { useState } from "react";
import Link from "next/link";
import { Check, CircleAlert, Download, LoaderCircle, Send } from "lucide-react";
import { confirmerChargement } from "@/app/actions/compte";

export type InfosProteus = { trouve: boolean; dossier: string; projet: string | null; compatible: boolean; raison: string | null };

type Props = {
  slugs: string[];
  controles: { titre: string; detail: string }[];
  fichiers: { eprom: string; quart: string; fichier: string }[];
  eprom: string;
  tailleKo: number;
  proteus: InfosProteus;
  retour?: string; // lien « Revoir l'aperçu »
};

type Resultat = { type: "ok" | "erreur" | "info"; texte: string };

export function Deploiement({ slugs, controles, fichiers, eprom, tailleKo, proteus, retour }: Props) {
  const [publication, setPublication] = useState<"attente" | "encours" | "faite">("attente");
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [zip, setZip] = useState<"attente" | "encours" | number>("attente"); // number : id de la génération
  const [confirme, setConfirme] = useState(false);
  const publiable = proteus.trouve && proteus.compatible;

  async function publier() {
    setPublication("encours");
    setResultat(null);
    try {
      const r = await fetch("/api/proteus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slugs }),
      });
      const j = (await r.json()) as { erreur?: string; message?: string; relancee?: boolean; tailleKo?: number };
      if (!r.ok) throw new Error(j.erreur ?? "La publication a échoué.");
      setPublication("faite");
      setResultat({
        type: j.relancee ? "ok" : "info",
        texte: `4 fichiers de ${j.tailleKo} Ko écrits dans ${proteus.dossier}. ${j.message ?? ""}`,
      });
    } catch (e) {
      setPublication("attente");
      setResultat({ type: "erreur", texte: e instanceof Error ? e.message : "Erreur inconnue" });
    }
  }

  async function telecharger() {
    setZip("encours");
    setResultat(null);
    try {
      const url = slugs.length === 1 ? `/api/binaires/${slugs[0]}` : `/api/sequence?slugs=${slugs.join(",")}`;
      const r = await fetch(url);
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { erreur?: string };
        throw new Error(j.erreur ?? "La génération a échoué.");
      }
      const blob = await r.blob();
      const nom = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "o-pharm.zip";
      const lien = document.createElement("a");
      lien.href = URL.createObjectURL(blob);
      lien.download = nom;
      lien.click();
      URL.revokeObjectURL(lien.href);
      setZip(Number(r.headers.get("X-Generation-Id")) || 0);
    } catch (e) {
      setZip("attente");
      setResultat({ type: "erreur", texte: e instanceof Error ? e.message : "Erreur inconnue" });
    }
  }

  async function confirmer() {
    if (typeof zip === "number" && zip > 0) await confirmerChargement(zip);
    setConfirme(true);
  }

  return (
    <div className="space-y-8">
      <section>
        <div className="entete-section"><h2>Vérifications</h2></div>
        <ul className="space-y-3">
          {controles.map((c) => (
            <li key={c.titre} className="flex gap-3">
              <Check size={20} className="mt-0.5 shrink-0 text-emeraude-600" />
              <div>
                <p className="font-semibold">{c.titre}</p>
                <p className="text-[14px] text-secondaire">{c.detail}</p>
              </div>
            </li>
          ))}
          <li className="flex gap-3">
            {publiable ? (
              <Check size={20} className="mt-0.5 shrink-0 text-emeraude-600" />
            ) : (
              <CircleAlert size={20} className="mt-0.5 shrink-0 text-ambre" />
            )}
            <div>
              <p className="font-semibold">Projet Proteus</p>
              <p className="text-[14px] text-secondaire">
                {!proteus.trouve
                  ? "Aucun projet Proteus à côté de l'application : utilisez le zip."
                  : proteus.compatible
                    ? `${proteus.projet} · 4 EPROM ${eprom} de ${tailleKo} Ko`
                    : proteus.raison}
              </p>
            </div>
          </li>
        </ul>
      </section>

      <section>
        <div className="entete-section"><h2>Envoyer à la croix</h2></div>
        <button onClick={publier} disabled={!publiable || publication === "encours"} className="btn-principal w-full">
          {publication === "encours" ? <LoaderCircle size={18} className="animate-spin" /> : <Send size={18} />}
          {publication === "faite" ? "Publier à nouveau" : "Publier dans Proteus"}
        </button>
        <p className="mt-2 text-[13px] text-secondaire">
          Écrit {fichiers.map((f) => f.fichier).join(", ")} dans le dossier du projet, puis relance la simulation.
        </p>

        {resultat && (
          <p
            role="status"
            className={`mt-4 rounded-xl border px-4 py-3 text-[14px] ${
              resultat.type === "ok"
                ? "border-emeraude-600/30 bg-emeraude-50 text-teinte-texte"
                : resultat.type === "info"
                  ? "border-ambre/40 bg-ambre/10"
                  : "border-erreur/30 bg-erreur/10 text-erreur"
            }`}
          >
            {resultat.texte}
          </p>
        )}

        <div className="my-6 flex items-center gap-3 text-[13px] text-secondaire">
          <span className="h-px flex-1 bg-bordure" /> ou, pour un autre projet <span className="h-px flex-1 bg-bordure" />
        </div>

        {zip === "attente" || zip === "encours" ? (
          <button onClick={telecharger} disabled={zip === "encours"} className="btn-secondaire w-full">
            {zip === "encours" ? <LoaderCircle size={18} className="animate-spin" /> : <Download size={18} />} Télécharger les fichiers .BIN (zip)
          </button>
        ) : confirme ? (
          <p className="flex items-center gap-2 font-semibold text-teinte-texte"><Check size={18} /> Chargement confirmé.</p>
        ) : (
          <div className="space-y-4 text-[14px]">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Décompressez le zip à côté du fichier .pdsprj.</li>
              <li>
                Chaque EPROM {eprom} pointe vers son fichier (double-clic, « Image File ») :
                <ul className="mt-1 space-y-0.5">
                  {fichiers.map((f) => <li key={f.fichier}>{f.eprom} · {f.quart} → <span className="font-mono text-[13px]">{f.fichier}</span></li>)}
                </ul>
              </li>
              <li>Arrêtez puis relancez la simulation.</li>
            </ol>
            <button onClick={confirmer} className="btn-secondaire w-full"><Check size={18} /> J&apos;ai chargé les fichiers</button>
          </div>
        )}

        {retour && (
          <Link href={retour} className="lien mt-6 inline-block text-[14px]">Revoir l&apos;aperçu</Link>
        )}
      </section>
    </div>
  );
}
