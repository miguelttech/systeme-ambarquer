"use client";
import { useState } from "react";
import { CroixLed } from "./CroixLed";

/** Croix animee de la page d'accueil, avec 5 styles a essayer. */
export function VitrineStyles({ styles }: { styles: { titre: string; trames: string[][]; dureeMs: number }[] }) {
  const [i, setI] = useState(0);
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="boitier w-full max-w-[460px] p-5 shadow-[0_0_80px_rgba(61,245,154,.14)]">
        <CroixLed key={i} trames={styles[i].trames} dureeMs={styles[i].dureeMs} taille="auto" />
        <p className="plaque mt-4 text-center">Pharmacie Angela · 4 EPROM 27C512 · 31 img/s</p>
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
