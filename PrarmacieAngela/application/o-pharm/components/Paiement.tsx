"use client";
/**
 * Paiement SIMULE en deux etapes : 1) moyen + numero, 2) code de confirmation affiche a l'ecran.
 * Aucune donnee bancaire n'est demandee ni stockee (carte = simple choix, sans saisie).
 */
import { useActionState, useState } from "react";
import Link from "next/link";
import { confirmerPaiement, demarrerPaiement, type EtatPaiement } from "@/app/actions/gestion";

type Props = {
  objet: "abonnement" | "animation";
  libelle: string;
  montant: number;
  champs: Record<string, string>;
  retour?: string;
};

const fcfa = (n: number) => `${n.toLocaleString("fr-FR").replace(/\u202f| /g, " ")} FCFA`;

export function Paiement({ objet, libelle, montant, champs, retour }: Props) {
  const [etape1, demarrer, enCours1] = useActionState<EtatPaiement, FormData>(demarrerPaiement, undefined);
  const [etape2, confirmer, enCours2] = useActionState<EtatPaiement, FormData>(confirmerPaiement, undefined);
  const [moyen, setMoyen] = useState("momo");
  const enAttente = etape2?.paiementId ? etape2 : etape1?.paiementId ? etape1 : undefined;

  if (etape2?.fini)
    return (
      <div className="rounded-2xl border-2 border-emeraude-600 bg-emeraude-50 p-5">
        <p className="font-semibold text-teinte-texte">Paiement confirmé (simulation)</p>
        <p className="mt-1">{etape2.fini}</p>
        {retour && <Link href={retour} className="btn-principal mt-4">Continuer</Link>}
      </div>
    );

  if (enAttente && !(etape2 && !etape2.paiementId && etape2.erreur))
    return (
      <form action={confirmer} className="space-y-4 rounded-2xl border border-bordure p-5">
        <input type="hidden" name="paiement" value={enAttente.paiementId} />
        <p className="font-semibold">Confirmez le paiement de {fcfa(enAttente.montant ?? 0)} — {enAttente.moyen}</p>
        <div className="rounded-xl bg-surface-2 p-4 text-[14px]">
          <span className="badge bg-ambre/15 text-[#8a5a00] sombre:text-ambre">Simulation</span>
          <p className="mt-2">
            Dans la réalité, vous recevriez ce code par SMS ou validation sur votre téléphone. Code simulé :{" "}
            <span className="font-mono text-[18px] font-semibold tracking-widest">{enAttente.code}</span>
          </p>
        </div>
        <div>
          <label className="etiquette" htmlFor="code">Code de confirmation</label>
          <input className="champ font-mono tracking-widest" id="code" name="code" inputMode="numeric" maxLength={4} required autoFocus />
        </div>
        {etape2?.erreur && <p className="text-[14px] font-medium text-erreur">{etape2.erreur}</p>}
        <button className="btn-principal w-full" disabled={enCours2}>{enCours2 ? "Vérification…" : "Confirmer le paiement"}</button>
      </form>
    );

  return (
    <form action={demarrer} className="space-y-4 rounded-2xl border border-bordure p-5">
      <input type="hidden" name="objet" value={objet} />
      {Object.entries(champs).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <p className="font-semibold">
        {libelle} — <span className="text-teinte-texte">{fcfa(montant)}</span>
      </p>
      <fieldset>
        <legend className="etiquette">Moyen de paiement</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            ["momo", "MTN MoMo"],
            ["orange", "Orange Money"],
            ["carte", "Carte"],
          ].map(([id, nom]) => (
            <label
              key={id}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 ${moyen === id ? "border-2 border-emeraude-600 bg-emeraude-50" : "border-bordure"}`}
            >
              <input type="radio" name="moyen" value={id} checked={moyen === id} onChange={() => setMoyen(id)} className="accent-emeraude-600" />
              {nom}
            </label>
          ))}
        </div>
      </fieldset>
      {moyen !== "carte" ? (
        <div>
          <label className="etiquette" htmlFor="numero">Numéro {moyen === "momo" ? "MTN" : "Orange"}</label>
          <input className="champ tabular-nums" id="numero" name="numero" inputMode="tel" placeholder="6XX XX XX XX" required />
        </div>
      ) : (
        <p className="text-[14px] text-secondaire">Simulation : aucune donnée de carte n&apos;est demandée.</p>
      )}
      {etape1?.erreur && <p className="text-[14px] font-medium text-erreur">{etape1.erreur}</p>}
      <button className="btn-principal w-full" disabled={enCours1}>{enCours1 ? "Envoi…" : `Payer ${fcfa(montant)}`}</button>
      <p className="text-[13px] text-secondaire">Paiement simulé : aucun argent n&apos;est débité.</p>
    </form>
  );
}
