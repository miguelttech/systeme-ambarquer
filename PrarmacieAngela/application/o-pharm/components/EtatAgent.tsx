"use client";
/**
 * Version en ligne : le serveur ne voit pas le PC de la pharmacie. Ce bloc interroge l'agent local
 * (outils/agent_proteus.py, http://127.0.0.1:8765) pour montrer le projet Proteus qu'il pilote.
 */
import { useCallback, useEffect, useState } from "react";

type Etat = { projet: string | null; dossier: string; fichiers: { nom: string; taille: number }[] };

export function EtatAgent() {
  const [etat, setEtat] = useState<Etat | null | "recherche">("recherche");
  const chercher = useCallback(() => {
    setEtat("recherche");
    fetch("http://127.0.0.1:8765/etat", { signal: AbortSignal.timeout(1500) })
      .then((r) => (r.ok ? r.json() : null))
      .then(setEtat)
      .catch(() => setEtat(null));
  }, []);
  useEffect(chercher, [chercher]);

  if (etat === "recherche") return <p className="mt-4 text-secondaire">Recherche de l&apos;agent Pharmacie Angela sur ce PC…</p>;
  if (etat && etat.projet)
    return (
      <dl className="mt-6 grid gap-x-8 gap-y-3 text-[14px] sm:grid-cols-2">
        <div>
          <dt className="text-secondaire">Projet (agent local)</dt>
          <dd className="font-mono">{etat.projet}</dd>
        </div>
        <div>
          <dt className="text-secondaire">Dossier</dt>
          <dd className="break-all font-mono text-[13px]">{etat.dossier}</dd>
        </div>
        {etat.fichiers.map((f) => (
          <div key={f.nom}>
            <dt className="text-secondaire">{f.nom}</dt>
            <dd className="tabular-nums text-[13px]">{f.taille / 1024} Ko</dd>
          </div>
        ))}
      </dl>
    );
  return (
    <div className="mt-4 space-y-2 text-secondaire">
      <p>
        L&apos;application en ligne ne peut pas écrire sur votre ordinateur. Pour publier d&apos;un clic, lancez l&apos;agent sur le
        PC qui a Proteus : double-clic sur <span className="font-mono text-[13px] text-texte">outils\agent_proteus.cmd</span> (dépôt du projet).
      </p>
      <p>
        Sans agent, le téléchargement du zip reste possible.{" "}
        <button type="button" onClick={chercher} className="lien">Réessayer</button>
      </p>
    </div>
  );
}
