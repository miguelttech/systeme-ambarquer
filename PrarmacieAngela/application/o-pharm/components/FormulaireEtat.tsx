"use client";
/** Formulaire relie a une action serveur qui renvoie { erreur } ou { ok } : affiche le message sous les champs. */
import { useActionState } from "react";
import type { Etat } from "@/app/actions/gestion";

type Props = {
  action: (etat: Etat, form: FormData) => Promise<Etat>;
  bouton: string;
  children: React.ReactNode;
  className?: string;
  reinitialiser?: boolean;
};

export function FormulaireEtat({ action, bouton, children, className, reinitialiser }: Props) {
  const [etat, envoyer, enCours] = useActionState<Etat, FormData>(action, undefined);
  return (
    <form action={envoyer} className={className ?? "space-y-4"} key={reinitialiser && etat?.ok ? etat.ok : undefined}>
      {children}
      {etat?.erreur && <p className="text-[14px] font-medium text-erreur">{etat.erreur}</p>}
      {etat?.ok && <p className="text-[14px] font-medium text-teinte-texte">{etat.ok}</p>}
      <button className="btn-principal w-fit" disabled={enCours}>{enCours ? "Enregistrement…" : bouton}</button>
    </form>
  );
}
