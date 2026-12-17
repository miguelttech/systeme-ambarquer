/**
 * Publication directe dans le projet Proteus du dépôt (proteus/feu_pharmacie.pdsprj).
 *
 * Le schéma référence ses EPROM par des chemins relatifs (U3_HG.BIN … U6_BD.BIN, à côté du .pdsprj) :
 * écrire ces 4 fichiers suffit pour changer d'animation. Proteus ne relit les EPROM qu'au démarrage
 * de la simulation, d'où la relance (outils/proteus.py relancer, Windows, Proteus ouvert).
 *
 * Dossier : variable OPHARM_PROTEUS si elle existe, sinon ../../../proteus depuis l'application.
 */
import { execFile } from "node:child_process";
import { existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { QUADRANTS } from "./croix";

const PROJET = "feu_pharmacie.pdsprj";

function racineDepot() {
  return resolve(process.cwd(), "..", "..", "..");
}

export function dossierProteus(): string {
  return process.env.OPHARM_PROTEUS ? resolve(process.env.OPHARM_PROTEUS) : join(racineDepot(), "proteus");
}

export type EtatProteus = {
  trouve: boolean;
  dossier: string;
  projet: string | null;
  fichiers: { nom: string; taille: number; modifie: string }[];
  /** taille des .BIN actuels (tous identiques) : ce que les EPROM du schéma attendent */
  tailleActuelle: number | null;
};

export function etatProteus(): EtatProteus {
  const dossier = dossierProteus();
  if (!existsSync(dossier)) return { trouve: false, dossier, projet: null, fichiers: [], tailleActuelle: null };
  const projet = readdirSync(dossier).includes(PROJET) ? PROJET : (readdirSync(dossier).find((f) => f.endsWith(".pdsprj")) ?? null);
  const fichiers = QUADRANTS.filter((q) => existsSync(join(dossier, q.fichier))).map((q) => {
    const s = statSync(join(dossier, q.fichier));
    return { nom: q.fichier, taille: s.size, modifie: s.mtime.toISOString() };
  });
  const tailles = new Set(fichiers.map((f) => f.taille));
  return {
    trouve: projet !== null,
    dossier,
    projet,
    fichiers,
    tailleActuelle: tailles.size === 1 ? [...tailles][0] : null,
  };
}

/** Écrit les 4 .BIN dans le dossier du projet. Refuse si leur taille ne correspond pas aux EPROM du schéma. */
export function ecrireBinaires(bins: Record<string, Uint8Array>): { ok: true } | { ok: false; erreur: string } {
  const etat = etatProteus();
  if (!etat.trouve)
    return { ok: false, erreur: `Projet Proteus introuvable dans ${etat.dossier}. Utilisez le téléchargement du zip.` };
  const taille = Object.values(bins)[0].length;
  if (etat.tailleActuelle !== null && etat.tailleActuelle !== taille)
    return {
      ok: false,
      erreur: `Les EPROM du schéma attendent des fichiers de ${etat.tailleActuelle / 1024} Ko, votre montage en produit de ${taille / 1024} Ko. Choisissez le bon montage dans « Ma croix ».`,
    };
  try {
    for (const [nom, contenu] of Object.entries(bins)) writeFileSync(join(etat.dossier, nom), contenu);
  } catch (e) {
    return { ok: false, erreur: `Écriture impossible : ${e instanceof Error ? e.message : String(e)}` };
  }
  return { ok: true };
}

/** Relance la simulation (stop puis play) pour que les EPROM relisent leurs fichiers. */
export function relancerSimulation(): Promise<{ relancee: boolean; message: string }> {
  const racine = racineDepot();
  const script = join(racine, "outils", "proteus.py");
  if (process.platform !== "win32" || !existsSync(script))
    return Promise.resolve({ relancee: false, message: "Relancez la simulation dans Proteus (■ puis ▶)." });
  const venv = join(racine, "outils", "pm_zagorneanuadrian", ".venv", "Scripts", "python.exe");
  const python = existsSync(venv) ? venv : "python";
  return new Promise((ok) => {
    execFile(python, [script, "relancer"], { timeout: 15000, windowsHide: true }, (err, sortie, erreurs) => {
      if (!err && /relanc/.test(sortie)) return ok({ relancee: true, message: "Simulation relancée dans Proteus." });
      const texte = `${sortie}${erreurs}`;
      ok({
        relancee: false,
        message: /pas ouvert/.test(texte)
          ? "Proteus n'est pas ouvert : ouvrez feu_pharmacie.pdsprj et lancez la simulation (▶)."
          : "Fichiers écrits. Relancez la simulation dans Proteus (■ puis ▶).",
      });
    });
  });
}

/** Résumé pour l'interface : le projet est-il là, et ses EPROM acceptent-elles les fichiers de ce montage ? */
export function infosProteus(tailleEprom: number) {
  const e = etatProteus();
  const compatible = e.tailleActuelle === null || e.tailleActuelle === tailleEprom;
  return {
    trouve: e.trouve,
    dossier: e.dossier,
    projet: e.projet,
    compatible,
    raison: compatible
      ? null
      : `Le schéma attend des EPROM de ${(e.tailleActuelle ?? 0) / 1024} Ko ; votre montage produit ${tailleEprom / 1024} Ko. Changez de montage dans « Ma croix ».`,
  };
}
