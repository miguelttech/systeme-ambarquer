"use client";
import { useState } from "react";
import { CroixLed } from "./CroixLed";

/** Apercu grand format : nuit, plein jour, ou avant/apres (animation actuelle a gauche). */
export function ApercuAnimation({ trames, dureeMs = 256, avant, avantDureeMs = 256 }: {
  trames: string[][];
  dureeMs?: number;
  avant?: string[][] | null;
  avantDureeMs?: number;
}) {
  const [mode, setMode] = useState<"nuit" | "jour" | "avant-apres">("nuit");
  return (
    <div className="flex flex-col items-center gap-5 rounded-3xl bg-nuit-900 p-6 sm:p-8">
      {mode === "avant-apres" && avant ? (
        <div className="flex flex-wrap items-center justify-center gap-6">
          <figure className="text-center">
            <CroixLed trames={avant} dureeMs={avantDureeMs} taille={200} />
            <figcaption className="mt-2 text-[13px] text-white/60">Avant</figcaption>
          </figure>
          <span className="text-2xl text-white/40">→</span>
          <figure className="text-center">
            <CroixLed trames={trames} dureeMs={dureeMs} taille={200} />
            <figcaption className="mt-2 text-[13px] text-white/60">Après</figcaption>
          </figure>
        </div>
      ) : (
        <CroixLed trames={trames} dureeMs={dureeMs} taille={360} mode={mode === "jour" ? "jour" : "nuit"} className="max-w-full" />
      )}
      <div className="flex rounded-xl bg-white/10 p-1" role="tablist">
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
            className={`h-10 rounded-lg px-4 text-[14px] font-medium transition disabled:opacity-40 ${
              mode === id ? "bg-white text-nuit-900" : "text-white hover:bg-white/10"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
