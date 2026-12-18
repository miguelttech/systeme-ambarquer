"use client";
import { choisirCouleur, COULEURS, QUATRE, TEINTES, useCouleurLed } from "@/lib/couleurLed";

/**
 * Pastilles de couleur des LED. Le choix vaut pour tous les aperçus et rappelle quel composant poser dans Proteus :
 * les .BIN sont les mêmes quelle que soit la couleur.
 */
export function ChoixCouleur({ sombre = false, className = "" }: { sombre?: boolean; className?: string }) {
  const couleur = useCouleurLed();
  const aide =
    couleur === "quatre"
      ? `Dans Proteus : U3 ${TEINTES[QUATRE[0]].proteus}, U4 ${TEINTES[QUATRE[1]].proteus}, U5 ${TEINTES[QUATRE[2]].proteus}, U6 ${TEINTES[QUATRE[3]].proteus}`
      : `Dans Proteus : 4 × ${TEINTES[couleur].proteus}`;
  return (
    <div className={className}>
      <div className="flex items-center gap-2" role="radiogroup" aria-label="Couleur des LED">
        {COULEURS.map(({ id, nom }) => {
          const fond =
            id === "quatre"
              ? `conic-gradient(${TEINTES[QUATRE[1]].on} 0 25%, ${TEINTES[QUATRE[3]].on} 0 50%, ${TEINTES[QUATRE[2]].on} 0 75%, ${TEINTES[QUATRE[0]].on} 0)`
              : TEINTES[id].on;
          const actif = couleur === id;
          return (
            <button
              key={id}
              role="radio"
              aria-checked={actif}
              aria-label={nom}
              title={nom}
              onClick={() => choisirCouleur(id)}
              className={`h-7 w-7 rounded-full transition ${actif ? "ring-2 ring-offset-2 " + (sombre ? "ring-white ring-offset-nuit-900" : "ring-current") : "opacity-80 hover:opacity-100"}`}
              style={{ background: fond }}
            />
          );
        })}
      </div>
      <p className={`mt-2 text-[12px] ${sombre ? "text-white/70" : "text-secondaire"}`}>{aide}</p>
    </div>
  );
}
