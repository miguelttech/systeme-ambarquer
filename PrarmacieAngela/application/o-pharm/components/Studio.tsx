"use client";
/**
 * Studio (UC12-UC14) : dessin LED par LED sur la grille 16x16, images successives, message defilant.
 * Les images sont des tableaux de 16 chaines de 16 caracteres ('#' allumee, '.' eteinte),
 * exactement le format que lib/croix.ts transforme en .BIN.
 */
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Copy, Eraser, FlipHorizontal2, Layers, Pause, Pencil, Play, Plus,
  Save, SquareDashed, Trash2, Type, Contrast,
} from "lucide-react";
import { CroixLed } from "./CroixLed";
import { messageDefilant } from "@/lib/police";
import { enregistrerCreation, supprimerCreation } from "@/app/actions/studio";

type Trame = string[];
const VIDE: Trame = Array(16).fill(".".repeat(16));
const DUREE_MS = 256;

const allumee = (t: Trame, x: number, y: number) => t[y][x] === "#";
const avecLed = (t: Trame, x: number, y: number, on: boolean): Trame =>
  t.map((l, j) => (j === y ? l.slice(0, x) + (on ? "#" : ".") + l.slice(x + 1) : l));
const decaler = (t: Trame, dx: number, dy: number): Trame =>
  t.map((_, y) => Array.from({ length: 16 }, (_, x) => t[(y - dy + 16) % 16][(x - dx + 16) % 16]).join(""));

export function Studio({
  maxTrames, nomMontage, initial,
}: {
  maxTrames: number;
  nomMontage: string;
  initial?: { slug: string; titre: string; trames: Trame[] };
}) {
  const router = useRouter();
  const [titre, setTitre] = useState(initial?.titre ?? "");
  const [trames, setTrames] = useState<Trame[]>(initial?.trames ?? [VIDE]);
  const [k, setK] = useState(0);
  const [outil, setOutil] = useState<"crayon" | "gomme">("crayon");
  const [calque, setCalque] = useState(true);
  const [lecture, setLecture] = useState(false);
  const [texte, setTexte] = useState("");
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();
  const peinture = useRef<boolean | null>(null); // valeur posee pendant le glisser

  const courante = trames[k] ?? VIDE;
  const precedente = k > 0 ? trames[k - 1] : null;

  useEffect(() => {
    const fin = () => (peinture.current = null);
    window.addEventListener("pointerup", fin);
    return () => window.removeEventListener("pointerup", fin);
  }, []);

  const modifier = (f: (t: Trame) => Trame) => setTrames((ts) => ts.map((t, i) => (i === k ? f(t) : t)));
  const poser = (x: number, y: number, debut: boolean) => {
    if (debut) peinture.current = outil === "gomme" ? false : !allumee(courante, x, y);
    if (peinture.current === null) return;
    const v = peinture.current;
    modifier((t) => (allumee(t, x, y) === v ? t : avecLed(t, x, y, v)));
  };

  const ajouter = (copie: boolean) => {
    if (trames.length >= maxTrames) return setMessage({ type: "erreur", texte: `Votre montage accepte au plus ${maxTrames} images.` });
    setTrames((ts) => [...ts.slice(0, k + 1), copie ? ts[k] : VIDE, ...ts.slice(k + 1)]);
    setK(k + 1);
  };
  const supprimer = () => {
    if (trames.length === 1) return modifier(() => VIDE);
    setTrames((ts) => ts.filter((_, i) => i !== k));
    setK(Math.max(0, k - 1));
  };
  const deplacer = (d: number) => {
    const j = k + d;
    if (j < 0 || j >= trames.length) return;
    setTrames((ts) => {
      const c = [...ts];
      [c[k], c[j]] = [c[j], c[k]];
      return c;
    });
    setK(j);
  };

  const genererTexte = () => {
    if (!texte.trim()) return;
    let pas = 1;
    let t = messageDefilant(texte, pas);
    while (t.length > maxTrames && pas < 8) t = messageDefilant(texte, ++pas);
    if (t.length > maxTrames) {
      return setMessage({
        type: "erreur",
        texte: `Texte trop long pour ${maxTrames} images : raccourcissez-le ou passez au montage 2 compteurs (Ma croix).`,
      });
    }
    setTrames(t);
    setK(0);
    if (!titre) setTitre(texte.slice(0, 60));
    setMessage({
      type: "ok",
      texte: `${t.length} images générées (${pas} colonne${pas > 1 ? "s" : ""} par image).`,
    });
  };

  const enregistrer = () =>
    demarrer(async () => {
      const r = await enregistrerCreation({ slug: initial?.slug, titre, trames });
      if (!r.ok) return setMessage({ type: "erreur", texte: r.erreur });
      router.push(`/catalogue/${r.slug}`);
    });
  const effacerCreation = () =>
    demarrer(async () => {
      if (!initial) return;
      const r = await supprimerCreation(initial.slug);
      if (!r.ok) return setMessage({ type: "erreur", texte: r.erreur });
      router.push("/catalogue?categorie=creations");
    });

  const allumees = courante.join("").split("#").length - 1;
  const duree = ((trames.length * DUREE_MS) / 1000).toFixed(1).replace(".", ",");
  const btnOutil = (actif: boolean) =>
    `flex h-11 items-center gap-2 rounded-xl border px-3 text-[14px] font-medium ${
      actif ? "border-emeraude-600 bg-emeraude-50 text-teinte-texte" : "border-bordure hover:bg-surface-2"
    }`;
  const btnIcone = "flex h-11 w-11 items-center justify-center rounded-xl border border-bordure hover:bg-surface-2 disabled:opacity-40";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-secondaire">Studio · {nomMontage}</p>
          <h1 className="text-[30px] font-bold leading-tight">{initial ? "Modifier ma création" : "Créer une animation"}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {initial && (
            <button onClick={effacerCreation} disabled={enCours} className="btn-secondaire text-erreur">
              <Trash2 size={18} /> Supprimer
            </button>
          )}
          <button onClick={enregistrer} disabled={enCours} className="btn-principal">
            <Save size={18} /> {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>

      {message && (
        <p
          role="status"
          className={`rounded-xl border px-4 py-3 text-[14px] ${
            message.type === "ok" ? "border-emeraude-600/30 bg-emeraude-50 text-teinte-texte" : "border-erreur/30 bg-erreur/10 text-erreur"
          }`}
        >
          {message.texte}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* --------------------------------------------------------- editeur */}
        <section className="carte p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button className={btnOutil(outil === "crayon")} onClick={() => setOutil("crayon")}>
              <Pencil size={18} /> Crayon
            </button>
            <button className={btnOutil(outil === "gomme")} onClick={() => setOutil("gomme")}>
              <Eraser size={18} /> Gomme
            </button>
            <span className="mx-1 h-8 w-px bg-bordure" />
            <button className={btnIcone} title="Décaler à gauche" onClick={() => modifier((t) => decaler(t, -1, 0))}><ArrowLeft size={18} /></button>
            <button className={btnIcone} title="Décaler à droite" onClick={() => modifier((t) => decaler(t, 1, 0))}><ArrowRight size={18} /></button>
            <button className={btnIcone} title="Décaler vers le haut" onClick={() => modifier((t) => decaler(t, 0, -1))}><ArrowUp size={18} /></button>
            <button className={btnIcone} title="Décaler vers le bas" onClick={() => modifier((t) => decaler(t, 0, 1))}><ArrowDown size={18} /></button>
            <button className={btnIcone} title="Miroir gauche-droite" onClick={() => modifier((t) => t.map((l) => [...l].reverse().join("")))}><FlipHorizontal2 size={18} /></button>
            <button className={btnIcone} title="Inverser (négatif)" onClick={() => modifier((t) => t.map((l) => [...l].map((c) => (c === "#" ? "." : "#")).join("")))}><Contrast size={18} /></button>
            <button className={btnIcone} title="Effacer l'image" onClick={() => modifier(() => VIDE)}><SquareDashed size={18} /></button>
            <button className={btnOutil(calque)} title="Voir l'image précédente en transparence" onClick={() => setCalque(!calque)}>
              <Layers size={18} /> Calque
            </button>
          </div>

          <div className="flex justify-center rounded-3xl bg-nuit-900 p-4 sm:p-6">
            <div
              className="grid aspect-square w-full max-w-[520px] touch-none select-none gap-[3px]"
              style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}
              onPointerLeave={() => (peinture.current = null)}
            >
              {courante.map((ligne, y) =>
                [...ligne].map((c, x) => {
                  const on = c === "#";
                  const fantome = !on && calque && precedente && allumee(precedente, x, y);
                  return (
                    <button
                      key={`${x}-${y}`}
                      aria-label={`LED ligne ${y + 1} colonne ${x + 1}${on ? " allumée" : ""}`}
                      onPointerDown={(e) => {
                        (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
                        poser(x, y, true);
                      }}
                      onPointerEnter={() => poser(x, y, false)}
                      className="rounded-full"
                      style={{
                        background: on ? "#3DF59A" : fantome ? "#1f6b4a" : "#123426",
                        boxShadow: on ? "0 0 8px #3DF59A" : undefined,
                        outline: x === 7 || y === 7 ? undefined : undefined,
                      }}
                    />
                  );
                }),
              )}
            </div>
          </div>
          <p className="mt-3 text-center font-mono text-[12px] text-secondaire">
            Image {k + 1} / {trames.length} · {allumees} LED allumée{allumees > 1 ? "s" : ""} · cliquez ou glissez pour dessiner
          </p>
        </section>

        {/* --------------------------------------------------------- colonne droite */}
        <aside className="space-y-6">
          <section className="carte space-y-3 p-5">
            <label className="etiquette" htmlFor="titre">Titre</label>
            <input id="titre" className="champ" value={titre} maxLength={60} onChange={(e) => setTitre(e.target.value)} placeholder="Ex. : Croix de garde" />
          </section>

          <section className="carte p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Aperçu</h2>
              <button onClick={() => setLecture(!lecture)} className="btn-secondaire h-10 text-[14px]">
                {lecture ? <Pause size={16} /> : <Play size={16} />} {lecture ? "Pause" : "Lire"}
              </button>
            </div>
            <div className="flex justify-center rounded-2xl bg-nuit-900 p-4">
              <CroixLed trames={trames} taille={200} lecture={lecture} trameFixe={lecture ? undefined : k} />
            </div>
            <p className="mt-3 text-[13px] text-secondaire">
              {trames.length} image{trames.length > 1 ? "s" : ""} × 256 ms = {duree} s, en boucle · max. {maxTrames}
            </p>
          </section>

          <section className="carte space-y-3 p-5">
            <h2 className="flex items-center gap-2 font-semibold"><Type size={18} /> Message défilant</h2>
            <input className="champ" value={texte} maxLength={80} onChange={(e) => setTexte(e.target.value)} placeholder="Ex. : PHARMACIE DE GARDE" />
            <button onClick={genererTexte} className="btn-secondaire w-full">Générer les images</button>
            <p className="text-[12px] text-secondaire">Remplace les images actuelles. Lettres sans accents, chiffres et ponctuation simple.</p>
          </section>
        </aside>
      </div>

      {/* ------------------------------------------------------------- pellicule */}
      <section className="carte p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Images de l&apos;animation</h2>
          <div className="flex flex-wrap gap-2">
            <button className={btnIcone} title="Déplacer vers la gauche" disabled={k === 0} onClick={() => deplacer(-1)}><ArrowLeft size={18} /></button>
            <button className={btnIcone} title="Déplacer vers la droite" disabled={k === trames.length - 1} onClick={() => deplacer(1)}><ArrowRight size={18} /></button>
            <button className="btn-secondaire h-11 text-[14px]" onClick={() => ajouter(false)}><Plus size={16} /> Nouvelle</button>
            <button className="btn-secondaire h-11 text-[14px]" onClick={() => ajouter(true)}><Copy size={16} /> Dupliquer</button>
            <button className="btn-secondaire h-11 text-[14px] text-erreur" onClick={supprimer}><Trash2 size={16} /> Supprimer</button>
          </div>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {trames.map((t, i) => (
            <button
              key={i}
              onClick={() => {
                setK(i);
                setLecture(false);
              }}
              className={`shrink-0 rounded-xl border-2 p-1.5 ${i === k ? "border-emeraude-600" : "border-transparent hover:border-bordure"}`}
              aria-label={`Image ${i + 1}`}
            >
              <div className="rounded-lg bg-nuit-900 p-1.5">
                <CroixLed trames={[t]} taille={64} lecture={false} trameFixe={0} />
              </div>
              <span className="mt-1 block text-center font-mono text-[11px] text-secondaire">{i + 1}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
