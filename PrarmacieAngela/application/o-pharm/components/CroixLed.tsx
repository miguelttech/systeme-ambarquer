"use client";
/**
 * Ecran LED 16x16 anime : rendu fidele des trames envoyees aux EPROM (memes donnees que les .BIN).
 * Chaque image reste affichee dureeMs : 256 ms pour les motifs d'origine, 32 ms (31 images/s) pour les
 * animations fluides. L'image courante est calculee a partir de l'heure (requestAnimationFrame), donc la
 * vitesse est juste meme si le navigateur saute des rafraichissements ; on ne redessine que si elle change.
 */
import { useEffect, useRef, useState } from "react";

type Props = {
  trames: string[][];
  taille?: number | "auto"; // largeur en pixels CSS, ou "auto" : toute la largeur du conteneur
  dureeMs?: number;
  lecture?: boolean;
  mode?: "nuit" | "jour";
  trameFixe?: number; // affiche une seule trame (pas d'animation)
  className?: string;
};

const LED_ON = "#3DF59A";
const LED_OFF_NUIT = "#123426";
const LED_OFF_JOUR = "#2a3b33";

/** Image d'une LED (allumee avec son halo, ou eteinte), preparee une seule fois par taille et par mode. */
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(pasPx: number, allumee: boolean, mode: "nuit" | "jour"): HTMLCanvasElement {
  const cle = `${pasPx}|${allumee}|${mode}`;
  let s = sprites.get(cle);
  if (s) return s;
  s = document.createElement("canvas");
  s.width = s.height = Math.ceil(pasPx * 2); // marge pour le halo
  const ctx = s.getContext("2d")!;
  const c = s.width / 2;
  ctx.beginPath();
  ctx.arc(c, c, pasPx * 0.36, 0, Math.PI * 2);
  if (allumee) {
    ctx.shadowColor = LED_ON;
    ctx.shadowBlur = mode === "nuit" ? pasPx * 0.9 : pasPx * 0.3;
    ctx.fillStyle = mode === "nuit" ? LED_ON : "#7cf7bb";
  } else {
    ctx.fillStyle = mode === "nuit" ? LED_OFF_NUIT : LED_OFF_JOUR;
  }
  ctx.fill();
  sprites.set(cle, s);
  return s;
}

function dessiner(c: HTMLCanvasElement, t: string[] | undefined, taille: number, mode: "nuit" | "jour") {
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const ratio = window.devicePixelRatio || 1;
  const cote = Math.round(taille * ratio);
  if (c.width !== cote) {
    c.width = cote;
    c.height = cote;
  }
  const pas = Math.round((cote / 16) * 4) / 4; // en pixels reels (arrondi : peu de tailles de sprite differentes)
  ctx.fillStyle = mode === "nuit" ? "#0B1B2B" : "#1d2a33";
  ctx.fillRect(0, 0, cote, cote);
  const on = sprite(pas, true, mode);
  const off = sprite(pas, false, mode);
  const d = on.width / 2;
  // eteintes d'abord, allumees ensuite : le halo des allumees passe par-dessus
  for (const allumees of [false, true]) {
    const img = allumees ? on : off;
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++)
        if ((t?.[y]?.[x] === "#") === allumees) ctx.drawImage(img, pas * (x + 0.5) - d, pas * (y + 0.5) - d);
  }
}

export function CroixLed({ trames, taille = 240, dureeMs = 256, lecture = true, mode = "nuit", trameFixe, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const auto = taille === "auto";
  const [mesure, setMesure] = useState(0);

  // taille "auto" : l'ecran prend toute la largeur de son conteneur (carre)
  useEffect(() => {
    const c = canvas.current;
    if (!auto || !c) return;
    const obs = new ResizeObserver(([e]) => setMesure(Math.round(e.contentRect.width)));
    obs.observe(c);
    return () => obs.disconnect();
  }, [auto]);

  const cote = auto ? mesure : taille;

  useEffect(() => {
    const c = canvas.current;
    if (!c || cote <= 0) return;
    const n = Math.max(trames.length, 1);
    if (trameFixe !== undefined || !lecture || trames.length < 2) {
      dessiner(c, trames[(trameFixe ?? 0) % n] ?? [], cote, mode);
      return;
    }
    let id = 0;
    let derniere = -1;
    let visible = true;
    const debut = performance.now();
    dessiner(c, trames[0], cote, mode);
    const boucle = (maintenant: number) => {
      const k = Math.floor((maintenant - debut) / dureeMs) % n;
      if (k !== derniere) {
        derniere = k;
        dessiner(c, trames[k], cote, mode);
      }
      id = visible ? requestAnimationFrame(boucle) : 0;
    };
    // pause quand l'ecran LED sort de la fenetre (catalogue : des dizaines d'apercus animes)
    const observateur = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !id) id = requestAnimationFrame(boucle);
    });
    observateur.observe(c);
    id = requestAnimationFrame(boucle);
    return () => {
      observateur.disconnect();
      cancelAnimationFrame(id);
    };
  }, [trames, cote, dureeMs, lecture, mode, trameFixe]);

  return (
    <canvas
      ref={canvas}
      style={auto ? { width: "100%", aspectRatio: "1 / 1", display: "block" } : { width: taille, height: taille }}
      className={className}
      role="img"
      aria-label="Aperçu de l'écran LED 16 × 16"
    />
  );
}
