"use client";
import { useState } from "react";
import { CroixLed } from "./CroixLed";

/** Croix animee de la page d'accueil, avec 5 styles a essayer. */
export function VitrineStyles({ styles }: { styles: { titre: string; trames: string[][]; dureeMs: number }[] }) {
  const [i, setI] = useState(0);
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="rounded-3xl bg-[#081420] p-6 shadow-[0_0_60px_rgba(61,245,154,.12)]">
        <CroixLed key={i} trames={styles[i].trames} dureeMs={styles[i].dureeMs} taille={300} />
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {styles.map((s, k) => (
          <button
            key={s.titre}
            onClick={() => setI(k)}
            className={`rounded-full px-4 py-2 text-[14px] font-medium transition ${
              k === i ? "bg-led text-nuit-900" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            {s.titre}
          </button>
        ))}
      </div>
    </div>
  );
}
