"use client";
/**
 * Ecran LED 16x16 anime : rendu fidele des trames envoyees aux EPROM (memes donnees que les .BIN).
 *
 * - L'image courante est calculee a partir de l'heure (requestAnimationFrame) : la vitesse est juste meme si le
 *   navigateur saute des rafraichissements.
 * - Fidele aux .BIN : chaque image est montee telle quelle, sans remanence ajoutee (exigence ENF2). Une LED en
 *   niveau de gris ("1", "2", "3") est dessinee a 25, 50 ou 75 % : c'est ce que l'oeil voit de la modulation
 *   (la LED n'est allumee que 1, 2 ou 3 balayages sur 4).
 * - Le fond (boitier + LED eteintes) est dessine une seule fois par taille : chaque image ne redessine que les
 *   LED allumees. L'ecran se met en pause hors de la fenetre (catalogue : des dizaines d'apercus).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { decompacter } from "@/lib/apercu";
import { TEINTES, teinteDe, useCouleurLed, type CouleurLed, type NomTeinte } from "@/lib/couleurLed";

type Props = {
  trames: string[][] | string; // images, ou code compact (lib/apercu)
  taille?: number | "auto"; // largeur en pixels CSS, ou "auto" : toute la largeur du conteneur
  dureeMs?: number;
  lecture?: boolean;
  mode?: "nuit" | "jour";
  trameFixe?: number; // affiche une seule trame (pas d'animation)
  className?: string;
  couleur?: CouleurLed; // impose une couleur ; sinon celle choisie par l'utilisateur (ChoixCouleur)
};

const LUMIERE: Record<string, number> = { "#": 1, "3": 0.75, "2": 0.5, "1": 0.25 };

const cache = new Map<string, HTMLCanvasElement>();

/** Image d'une LED allumee avec son halo, preparee une seule fois par taille et par mode. */
function spriteAllumee(pas: number, mode: "nuit" | "jour", teinte: NomTeinte): HTMLCanvasElement {
  const cle = `on|${pas}|${mode}|${teinte}`;
  const t = TEINTES[teinte];
  let s = cache.get(cle);
  if (s) return s;
  s = document.createElement("canvas");
  s.width = s.height = Math.ceil(pas * 2); // marge pour le halo
  const ctx = s.getContext("2d")!;
  const c = s.width / 2;
  const r = pas * 0.37;
  ctx.shadowColor = t.on;
  ctx.shadowBlur = mode === "nuit" ? pas * 0.85 : pas * 0.3;
  const g = ctx.createRadialGradient(c - r * 0.3, c - r * 0.3, r * 0.1, c, c, r); // point chaud : relief de la LED
  g.addColorStop(0, t.chaud);
  g.addColorStop(0.45, mode === "nuit" ? t.on : t.jour);
  g.addColorStop(1, t.froid);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fill();
  cache.set(cle, s);
  return s;
}

/** Boitier et 256 LED eteintes : dessine une seule fois par taille et par mode. */
function fond(cote: number, pas: number, mode: "nuit" | "jour", couleur: CouleurLed): HTMLCanvasElement {
  const cle = `fond|${cote}|${pas}|${mode}|${couleur}`;
  let f = cache.get(cle);
  if (f) return f;
  f = document.createElement("canvas");
  f.width = f.height = cote;
  const ctx = f.getContext("2d")!;
  ctx.fillStyle = mode === "nuit" ? "#0B1B2B" : "#1d2a33";
  ctx.fillRect(0, 0, cote, cote);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = mode === "nuit" ? TEINTES[teinteDe(couleur, x, y)].eteinte : "#2a3b33";
      ctx.beginPath();
      ctx.arc(pas * (x + 0.5), pas * (y + 0.5), pas * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
  cache.set(cle, f);
  return f;
}

export function CroixLed({ trames: source, taille = 240, dureeMs = 256, lecture = true, mode = "nuit", trameFixe, className, couleur: imposee }: Props) {
  const choisie = useCouleurLed();
  const couleur = imposee ?? choisie;
  const canvas = useRef<HTMLCanvasElement>(null);
  const auto = taille === "auto";
  const [mesure, setMesure] = useState(0);
  const trames = useMemo(() => (typeof source === "string" ? decompacter(source) : source), [source]);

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
    const ctx = c?.getContext("2d");
    if (!c || !ctx || cote <= 0) return;
    const ratio = window.devicePixelRatio || 1;
    const px = Math.round(cote * ratio);
    if (c.width !== px) {
      c.width = px;
      c.height = px;
    }
    const pas = Math.round((px / 16) * 4) / 4; // peu de tailles de sprite differentes
    const arriere = fond(px, pas, mode, couleur);
    const sprites = Array.from({ length: 256 }, (_, i) => spriteAllumee(pas, mode, teinteDe(couleur, i & 15, i >> 4)));
    const d = sprites[0].width / 2;
    const n = Math.max(trames.length, 1);
    const eclat = new Float32Array(256); // luminosite de chaque LED (0..1)

    const peindre = () => {
      ctx.globalAlpha = 1;
      ctx.drawImage(arriere, 0, 0);
      for (let i = 0; i < 256; i++) {
        const b = eclat[i];
        if (b < 0.03) continue;
        ctx.globalAlpha = b;
        ctx.drawImage(sprites[i], pas * ((i & 15) + 0.5) - d, pas * ((i >> 4) + 0.5) - d);
      }
      ctx.globalAlpha = 1;
    };
    const allumer = (t: string[] | undefined) => {
      for (let y = 0; y < 16; y++) {
        const ligne = t?.[y];
        for (let x = 0; x < 16; x++) eclat[y * 16 + x] = LUMIERE[ligne?.[x] ?? "."] ?? 0;
      }
    };

    if (trameFixe !== undefined || !lecture || trames.length < 2) {
      allumer(trames[(trameFixe ?? 0) % n]);
      peindre();
      return;
    }

    let id = 0;
    let derniere = -1;
    let visible = true;
    const debut = performance.now();
    const boucle = (maintenant: number) => {
      const k = Math.floor((maintenant - debut) / dureeMs) % n;
      if (k !== derniere) {
        derniere = k;
        allumer(trames[k]);
        peindre();
      }
      id = visible ? requestAnimationFrame(boucle) : 0;
    };
    // pause quand l'ecran LED sort de la fenetre
    const observateur = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !id) id = requestAnimationFrame(boucle);
    });
    observateur.observe(c);
    allumer(trames[0]);
    peindre();
    id = requestAnimationFrame(boucle);
    return () => {
      observateur.disconnect();
      cancelAnimationFrame(id);
    };
  }, [trames, cote, dureeMs, lecture, mode, trameFixe, couleur]);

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
