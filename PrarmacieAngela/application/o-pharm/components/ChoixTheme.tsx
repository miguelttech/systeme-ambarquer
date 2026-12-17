"use client";
/** Bascule clair / sombre / systeme. Le choix est garde dans le navigateur (localStorage). */
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type Choix = "clair" | "sombre" | "systeme";
import { CLE_THEME as CLE } from "@/lib/theme";

function appliquer(choix: Choix) {
  const sombre = choix === "sombre" || (choix === "systeme" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("sombre", sombre);
}

export function ChoixTheme({ compact = false }: { compact?: boolean }) {
  const [choix, setChoix] = useState<Choix>("systeme");

  useEffect(() => {
    const c = (localStorage.getItem(CLE) as Choix | null) ?? "systeme";
    setChoix(c);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const suivre = () => {
      if ((localStorage.getItem(CLE) ?? "systeme") === "systeme") appliquer("systeme");
    };
    mq.addEventListener("change", suivre);
    return () => mq.removeEventListener("change", suivre);
  }, []);

  const changer = (c: Choix) => {
    setChoix(c);
    localStorage.setItem(CLE, c);
    appliquer(c);
  };

  const options: [Choix, string, typeof Sun][] = [
    ["clair", "Clair", Sun],
    ["sombre", "Sombre", Moon],
    ["systeme", "Système", Monitor],
  ];

  return (
    <div className="inline-flex rounded-xl border border-bordure bg-surface p-1" role="radiogroup" aria-label="Thème">
      {options.map(([id, label, Icone]) => (
        <button
          key={id}
          role="radio"
          aria-checked={choix === id}
          onClick={() => changer(id)}
          title={`Thème ${label.toLowerCase()}`}
          className={`flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition ${
            choix === id ? "bg-emeraude-50 text-teinte-texte" : "text-secondaire hover:text-texte"
          }`}
        >
          <Icone size={16} strokeWidth={1.8} />
          {!compact && label}
        </button>
      ))}
    </div>
  );
}
