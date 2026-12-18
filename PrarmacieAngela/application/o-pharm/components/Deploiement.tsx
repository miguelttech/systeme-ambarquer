"use client";
/**
 * Envoi d'une animation (ou d'une séquence) à la croix :
 * - « Publier dans Proteus » : les 4 .BIN sont écrits dans le dossier du projet et la simulation est relancée,
 *   soit par le serveur (application lancée sur le PC du projet), soit par l'agent local outils/agent_proteus.py
 *   (version en ligne : la page lui remet les fichiers sur http://127.0.0.1:8765) ;
 * - « Télécharger le zip » : pour un autre projet Proteus, chargement manuel puis confirmation.
 */
import { useEffect, useState } from "react";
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

const AGENT = "http://127.0.0.1:8765";
type EtatAgent = { projet: string | null; dossier: string; tailleActuelle: number | null };

async function interrogerAgent(): Promise<EtatAgent | null> {
  try {
    const r = await fetch(`${AGENT}/etat`, { signal: AbortSignal.timeout(1500) });
    return r.ok ? ((await r.json()) as EtatAgent) : null;
  } catch {
    return null;
  }
}

export function Deploiement({ slugs, controles, fichiers, eprom, tailleKo, proteus, retour }: Props) {
  const [publication, setPublication] = useState<"attente" | "encours" | "faite">("attente");
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [zip, setZip] = useState<"attente" | "encours" | number>("attente"); // number : id de la génération
  const [confirme, setConfirme] = useState(false);
  // sans projet Proteus à côté du serveur (version en ligne), on cherche l'agent local sur ce PC
  const [agent, setAgent] = useState<EtatAgent | null | "recherche">(proteus.trouve ? null : "recherche");
  useEffect(() => {
    if (!proteus.trouve) interrogerAgent().then(setAgent);
  }, [proteus.trouve]);
  const agentPret = !proteus.trouve && agent !== null && agent !== "recherche" && agent.projet !== null;
  const agentCompatible =
    agentPret && (agent.tailleActuelle === null || agent.tailleActuelle === tailleKo * 1024);
  const publiable = proteus.trouve ? proteus.compatible : agentCompatible;

  async function appeler(mode?: string) {
    const r = await fetch("/api/proteus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slugs, mode }),
    });
    const j = (await r.json()) as {
      erreur?: string; message?: string; relancee?: boolean; tailleKo?: number; fichiers?: Record<string, string>;
    };
    if (!r.ok) throw new Error(j.erreur ?? "La publication a échoué.");
    return j;
  }

  async function publier() {
    setPublication("encours");
    setResultat(null);
    try {
      if (proteus.trouve) {
        const j = await appeler();
        setPublication("faite");
        setResultat({
          type: j.relancee ? "ok" : "info",
          texte: `4 fichiers de ${j.tailleKo} Ko écrits dans ${proteus.dossier}. ${j.message ?? ""}`,
        });
        return;
      }
      const { fichiers: bins } = await appeler("agent");
      let r: Response;
      try {
        r = await fetch(`${AGENT}/publier`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fichiers: bins }),
        });
      } catch {
        throw new Error("L'agent local ne répond plus : relancez outils/agent_proteus.cmd sur votre PC.");
      }
      const j = (await r.json()) as { erreur?: string; message?: string; relancee?: boolean; tailleKo?: number; dossier?: string };
      if (!r.ok) throw new Error(j.erreur ?? "L'agent local a refusé les fichiers.");
      await appeler("confirmer");
      setPublication("faite");
      setResultat({
        type: j.relancee ? "ok" : "info",
        texte: `4 fichiers de ${j.tailleKo} Ko écrits par l'agent dans ${j.dossier}. ${j.message ?? ""}`,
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
                {proteus.trouve ? (
                  proteus.compatible ? `${proteus.projet} · 4 EPROM ${eprom} de ${tailleKo} Ko` : proteus.raison
                ) : agent === "recherche" ? (
                  "Recherche de l'agent Pharmacie Angela sur ce PC…"
                ) : agentPret ? (
                  agentCompatible
                    ? `Agent local prêt · ${agent.projet} · 4 EPROM ${eprom} de ${tailleKo} Ko`
                    : `Le schéma de ce PC attend des EPROM de ${(agent.tailleActuelle ?? 0) / 1024} Ko ; votre montage produit ${tailleKo} Ko. Changez de montage dans « Ma croix ».`
                ) : (
                  <>
                    Pour publier d&apos;un clic depuis la version en ligne, lancez l&apos;agent sur le PC qui a Proteus :{" "}
                    <span className="font-mono text-[13px]">outils\agent_proteus.cmd</span>.{" "}
                    <button type="button" className="lien" onClick={() => { setAgent("recherche"); interrogerAgent().then(setAgent); }}>
                      Réessayer
                    </button>{" "}
                    Sinon, téléchargez le zip.
                  </>
                )}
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
          Écrit {fichiers.map((f) => f.fichier).join(", ")} dans le dossier du projet, puis relance la simulation
          {proteus.trouve ? "." : " (par l'agent local)."}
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
