"use client";
import { useActionState } from "react";
import Link from "next/link";
import { connexion, inscription, type EtatFormulaire } from "@/app/actions/compte";

export function FormulaireConnexion() {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(connexion, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="etiquette" htmlFor="email">E-mail</label>
        <input className="champ" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="etiquette" htmlFor="mdp">Mot de passe</label>
        <input className="champ" id="mdp" name="mot_de_passe" type="password" autoComplete="current-password" required />
      </div>
      {etat?.erreur && <p className="text-[14px] font-medium text-erreur">{etat.erreur}</p>}
      <button className="btn-principal w-full" disabled={enCours}>{enCours ? "Connexion…" : "Se connecter"}</button>
      <p className="text-center text-[14px] text-secondaire">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="font-semibold text-teinte-texte hover:underline">Inscrire ma pharmacie</Link>
      </p>
      <p className="border-t border-white/10 pt-4 text-[13px] leading-relaxed text-secondaire">
        Démonstration : <span className="font-mono">gerant@o-pharm.cm</span> ou <span className="font-mono">admin@o-pharm.cm</span>,
        mot de passe <span className="font-mono">demo1234</span>.
      </p>
    </form>
  );
}

export function FormulaireInscription() {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(inscription, undefined);
  return (
    <form action={action} className="space-y-4">
      <fieldset className="space-y-4">
        <legend className="mb-1 font-titre text-[16px] font-semibold">1. Votre pharmacie</legend>
        <div>
          <label className="etiquette" htmlFor="pharmacie">Nom de la pharmacie</label>
          <input className="champ" id="pharmacie" name="pharmacie" required />
        </div>
        <div>
          <label className="etiquette" htmlFor="ville">Ville</label>
          <input className="champ" id="ville" name="ville" placeholder="Douala" />
        </div>
      </fieldset>
      <fieldset className="space-y-4 pt-2">
        <legend className="mb-1 font-titre text-[16px] font-semibold">2. Responsable</legend>
        <div>
          <label className="etiquette" htmlFor="nom">Nom et prénom</label>
          <input className="champ" id="nom" name="nom" autoComplete="name" required />
        </div>
      </fieldset>
      <fieldset className="space-y-4 pt-2">
        <legend className="mb-1 font-titre text-[16px] font-semibold">3. Connexion</legend>
        <div>
          <label className="etiquette" htmlFor="email">E-mail</label>
          <input className="champ" id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <label className="etiquette" htmlFor="mdp">Mot de passe (8 caractères minimum)</label>
          <input className="champ" id="mdp" name="mot_de_passe" type="password" autoComplete="new-password" minLength={8} required />
        </div>
      </fieldset>
      {etat?.erreur && <p className="text-[14px] font-medium text-erreur">{etat.erreur}</p>}
      <button className="btn-principal w-full" disabled={enCours}>{enCours ? "Création…" : "Créer mon compte"}</button>
      <p className="text-center text-[14px] text-secondaire">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="font-semibold text-teinte-texte hover:underline">Se connecter</Link>
      </p>
    </form>
  );
}
