"use client";
import { useState } from "react";
import { ChoixCouleur } from "./ChoixCouleur";
import { CroixLed } from "./CroixLed";

/** Aperçu grand format : nuit, plein jour, ou avant/après (animation actuellement sur la croix à gauche). */
export function ApercuAnimation({ trames, dureeMs = 256, avant, avantDureeMs = 256, plaque }: {
  trames: string[][] | string;
  dureeMs?: number;
  avant?: string[][] | string | null;
  avantDureeMs?: number;
  plaque?: string;
}) {
  const [mode, setMode] = useState<"nuit" | "jour" | "avant-apres">("nuit");
  return (
    <div className={`boitier flex flex-col items-center gap-6 p-5 sm:p-8 ${mode === "jour" ? "bg-[#27343c]" : ""}`}>
      {mode === "avant-apres" && avant ? (
        <div className="grid w-full max-w-[640px] grid-cols-2 gap-6">
          <figure>
            <CroixLed trames={avant} dureeMs={avantDureeMs} taille="auto" />
            <figcaption className="plaque mt-3 text-center">Actuellement</figcaption>
          </figure>
          <figure>
            <CroixLed trames={trames} dureeMs={dureeMs} taille="auto" />
            <figcaption className="plaque mt-3 text-center">Après</figcaption>
          </figure>
        </div>
      ) : (
        <div className="w-full max-w-[560px]">
          <CroixLed trames={trames} dureeMs={dureeMs} taille="auto" mode={mode === "jour" ? "jour" : "nuit"} />
        </div>
      )}
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <span className="plaque">{plaque}</span>
        <div className="flex rounded-xl bg-white/10 p-1" role="tablist" aria-label="Mode d'aperçu">
          {([
            ["nuit", "Nuit"],
            ["jour", "Plein jour"],
            ["avant-apres", "Avant / après"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
              disabled={id === "avant-apres" && !avant}
              className={`h-9 rounded-lg px-3.5 text-[13px] font-medium transition disabled:opacity-35 ${
                mode === id ? "bg-white text-nuit-900" : "text-white hover:bg-white/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <ChoixCouleur sombre className="w-full" />
    </div>
  );
}
