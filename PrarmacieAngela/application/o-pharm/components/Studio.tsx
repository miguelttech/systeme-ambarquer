"use client";
/**
 * Studio plein écran, organisé comme un logiciel de design :
 * barre d'outils en haut, images à gauche, plan de travail au centre, propriétés à droite, ligne de temps en bas.
 * Raccourcis : B crayon, E gomme, L ligne, R rectangle, O ellipse, G remplissage, T texte, S tampon,
 * ← → image précédente / suivante, Espace lecture, N nouvelle image, Ctrl+D dupliquer, Suppr retirer,
 * Ctrl+Z annuler, Ctrl+Y ou Ctrl+Maj+Z rétablir, Ctrl+S enregistrer.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Circle, Contrast, Copy, Eraser, FlipHorizontal2, FlipVertical2, Layers,
  Minus, PaintBucket, Pause, Pencil, Play, Plus, Redo2, RotateCcw, RotateCw, Save, Square, SquareDashed, Stamp,
  Trash2, Type, Undo2, Wand2,
} from "lucide-react";
import { CroixLed } from "./CroixLed";
import { messageDefilant } from "@/lib/police";
import {
  allumee, decaler, EFFETS, ellipse, epaissir, genererEffet, ligne, miroirH, miroirV, negatif, poser, pointsTampon,
  pointsTexte, rectangle, remplir, symetriser, TAMPONS, tourner90, VIDE, type Point, type Symetrie,
} from "@/lib/studio";
import { enregistrerCreation, supprimerCreation } from "@/app/actions/studio";

type Trame = string[];
type Outil = "crayon" | "gomme" | "ligne" | "rectangle" | "ellipse" | "remplir" | "texte" | "tampon";
const VITESSES: Record<number, string> = { 256: "4 img/s", 128: "8 img/s", 64: "16 img/s", 32: "31 img/s" };

const OUTILS: { id: Outil; nom: string; touche: string; icone: typeof Pencil }[] = [
  { id: "crayon", nom: "Crayon", touche: "B", icone: Pencil },
  { id: "gomme", nom: "Gomme", touche: "E", icone: Eraser },
  { id: "ligne", nom: "Ligne", touche: "L", icone: Minus },
  { id: "rectangle", nom: "Rectangle", touche: "R", icone: Square },
  { id: "ellipse", nom: "Ellipse", touche: "O", icone: Circle },
  { id: "remplir", nom: "Remplissage", touche: "G", icone: PaintBucket },
  { id: "texte", nom: "Texte", touche: "T", icone: Type },
  { id: "tampon", nom: "Tampon", touche: "S", icone: Stamp },
];

export type InitialStudio = {
  slug?: string;
  titre: string;
  trames: Trame[];
  dureeMs: number;
  categorie?: string;
  formule?: string;
  description?: string;
};

type Props = {
  admin: boolean;
  nomMontage: string;
  capaciteMs: number | null;
  maxStudio: number;
  durees: number[];
  categories: { id: string; nom: string }[];
  formules: { id: string; nom: string }[];
  initial?: InitialStudio;
  supprimable: boolean;
  retour: string;
};

/** Vignette d'une image : ne se redessine que si son image change. */
const Vignette = memo(function Vignette({ t, taille }: { t: Trame; taille: number }) {
  const trames = useMemo(() => [t], [t]);
  return <CroixLed trames={trames} taille={taille} lecture={false} trameFixe={0} />;
});

export function Studio(p: Props) {
  const { admin, capaciteMs, maxStudio, durees, initial } = p;
  const router = useRouter();
  // ---------------------------------------------------------------- état du document et historique
  const [trames, setTrames] = useState<Trame[]>(initial?.trames ?? [VIDE]);
  const [passe, setPasse] = useState<Trame[][]>([]);
  const [futur, setFutur] = useState<Trame[][]>([]);
  const [k, setK] = useState(0);
  const [modifie, setModifie] = useState(false);
  const [titre, setTitre] = useState(initial?.titre ?? "Sans titre");
  const [dureeMs, setDureeMs] = useState(initial && durees.includes(initial.dureeMs) ? initial.dureeMs : durees[durees.length - 1]);
  const [categorie, setCategorie] = useState(initial?.categorie ?? "effets");
  const [formule, setFormule] = useState(initial?.formule ?? "gratuite");
  const [description, setDescription] = useState(initial?.description ?? "");

  const changer = useCallback((f: (ts: Trame[]) => Trame[]) => {
    setTrames((ts) => {
      const n = f(ts);
      if (n === ts) return ts;
      setPasse((h) => [...h.slice(-99), ts]);
      setFutur([]);
      setModifie(true);
      return n;
    });
  }, []);
  const annuler = () => {
    if (!passe.length) return;
    setFutur((f) => [trames, ...f]);
    setTrames(passe[passe.length - 1]);
    setPasse((h) => h.slice(0, -1));
    setK((i) => Math.min(i, passe[passe.length - 1].length - 1));
  };
  const retablir = () => {
    if (!futur.length) return;
    setPasse((h) => [...h, trames]);
    setTrames(futur[0]);
    setFutur((f) => f.slice(1));
  };
  const modifierImage = (f: (t: Trame) => Trame) => changer((ts) => ts.map((t, i) => (i === k ? f(t) : t)));

  // ---------------------------------------------------------------- outils
  const [outil, setOutil] = useState<Outil>("crayon");
  const [epaisseur, setEpaisseur] = useState(1);
  const [plein, setPlein] = useState(false);
  const [symetrie, setSymetrie] = useState<Symetrie>("aucune");
  const [pelure, setPelure] = useState(true);
  const [texteOutil, setTexteOutil] = useState("24H");
  const [tampon, setTampon] = useState("croix");
  const [onglet, setOnglet] = useState<"dessin" | "effets" | "animation">("dessin");
  const [effet, setEffet] = useState("apparition");
  const [nbEffet, setNbEffet] = useState(12);
  const [message, setMessage] = useState("");
  const [survol, setSurvol] = useState<Point | null>(null);
  const [apercuForme, setApercuForme] = useState<Trame | null>(null);
  const [lecture, setLecture] = useState(false);
  const [note, setNote] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  const maxTrames = Math.min(maxStudio, capaciteMs === null ? maxStudio : Math.floor(capaciteMs / dureeMs));
  const courante = trames[k] ?? VIDE;
  const plan = useRef<HTMLDivElement>(null);
  const geste = useRef<{ depart: Point; base: Trame; valeur: boolean; dernier: Point } | null>(null);

  const cellule = (e: React.PointerEvent): Point | null => {
    const r = plan.current?.getBoundingClientRect();
    if (!r) return null;
    const x = Math.floor(((e.clientX - r.left) / r.width) * 16);
    const y = Math.floor(((e.clientY - r.top) / r.height) * 16);
    return x >= 0 && x < 16 && y >= 0 && y < 16 ? [x, y] : null;
  };
  const points = (pts: Point[]) => symetriser(epaissir(pts, epaisseur), symetrie);
  const forme = (a: Point, b: Point): Point[] =>
    outil === "ligne" ? ligne(a[0], a[1], b[0], b[1])
      : outil === "rectangle" ? rectangle(a[0], a[1], b[0], b[1], plein)
        : ellipse(a[0], a[1], b[0], b[1], plein);

  const appui = (e: React.PointerEvent) => {
    const c = cellule(e);
    if (!c) return;
    setLecture(false);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (outil === "remplir") return modifierImage((t) => remplir(t, c[0], c[1]));
    if (outil === "texte") return modifierImage((t) => poser(t, symetriser(pointsTexte(texteOutil, c[0], c[1]), symetrie), true));
    if (outil === "tampon") return modifierImage((t) => poser(t, symetriser(pointsTampon(tampon, c[0], c[1]), symetrie), true));
    const valeur = outil === "gomme" ? false : outil === "crayon" ? !allumee(courante, c[0], c[1]) : true;
    geste.current = { depart: c, base: courante, valeur, dernier: c };
    if (outil === "crayon" || outil === "gomme") modifierImage((t) => poser(t, points([c]), valeur));
    else setApercuForme(poser(courante, points(forme(c, c)), true));
  };
  const deplacement = (e: React.PointerEvent) => {
    const c = cellule(e);
    setSurvol(c);
    const g = geste.current;
    if (!g || !c) return;
    if (outil === "crayon" || outil === "gomme") {
      if (c[0] === g.dernier[0] && c[1] === g.dernier[1]) return;
      const trait = ligne(g.dernier[0], g.dernier[1], c[0], c[1]); // pas de trous si la souris va vite
      g.dernier = c;
      setTrames((ts) => ts.map((t, i) => (i === k ? poser(t, points(trait), g.valeur) : t))); // même geste : pas d'historique
    } else {
      g.dernier = c;
      setApercuForme(poser(g.base, points(forme(g.depart, c)), true));
    }
  };
  const relache = () => {
    const g = geste.current;
    geste.current = null;
    if (!g) return;
    if (apercuForme) {
      const f = apercuForme;
      setApercuForme(null);
      modifierImage(() => f);
    }
  };

  // ---------------------------------------------------------------- images
  const inserer = (nouvelles: Trame[], apres = true) => {
    if (trames.length + nouvelles.length > maxTrames)
      return setNote({ type: "erreur", texte: `À ${VITESSES[dureeMs]}, le montage accepte ${maxTrames} images au plus.` });
    changer((ts) => [...ts.slice(0, k + (apres ? 1 : 0)), ...nouvelles, ...ts.slice(k + (apres ? 1 : 0))]);
    setK(k + (apres ? 1 : 0));
    return true;
  };
  const retirer = () => {
    if (trames.length === 1) return modifierImage(() => VIDE);
    changer((ts) => ts.filter((_, i) => i !== k));
    setK(Math.max(0, k - 1));
  };
  const deplacer = (d: number) => {
    const j = k + d;
    if (j < 0 || j >= trames.length) return;
    changer((ts) => {
      const c = [...ts];
      [c[k], c[j]] = [c[j], c[k]];
      return c;
    });
    setK(j);
  };
  const appliquerEffet = () => {
    const def = EFFETS.find((x) => x.id === effet)!;
    const suite = genererEffet(effet, courante, nbEffet, trames[k + 1]);
    if (inserer(suite)) setNote({ type: "ok", texte: `${def.nom} : ${suite.length} images ajoutées après l'image ${k + 1}.` });
  };
  const genererMessage = () => {
    if (!message.trim()) return;
    let pas = 1;
    let t = messageDefilant(message, pas);
    while (t.length > maxTrames && pas < 8) t = messageDefilant(message, ++pas);
    if (t.length > maxTrames) return setNote({ type: "erreur", texte: "Texte trop long : raccourcissez-le ou ralentissez." });
    changer(() => t);
    setK(0);
    setLecture(true);
    if (titre === "Sans titre") setTitre(message.slice(0, 60));
  };

  // ---------------------------------------------------------------- enregistrement
  const enregistrer = () =>
    demarrer(async () => {
      if (trames.length > maxTrames) return setNote({ type: "erreur", texte: `${trames.length} images : trop pour cette vitesse (${maxTrames} au plus).` });
      const r = await enregistrerCreation({ slug: initial?.slug, titre, trames, dureeImageMs: dureeMs, categorie, formule, description });
      if (!r.ok) return setNote({ type: "erreur", texte: r.erreur });
      setModifie(false);
      router.push(`/catalogue/${r.slug}`);
    });
  const effacer = () => {
    if (!initial?.slug || !confirm(`Supprimer « ${initial.titre} » ? Cette action est définitive.`)) return;
    demarrer(async () => {
      const r = await supprimerCreation(initial.slug!);
      if (!r.ok) return setNote({ type: "erreur", texte: r.erreur });
      setModifie(false);
      router.push(admin ? "/admin" : "/catalogue?categorie=creations");
    });
  };

  // ---------------------------------------------------------------- lecture et raccourcis
  useEffect(() => {
    if (!lecture) return;
    const id = setInterval(() => setK((i) => (i + 1) % trames.length), dureeMs);
    return () => clearInterval(id);
  }, [lecture, dureeMs, trames.length]);

  useEffect(() => {
    const avant = (e: BeforeUnloadEvent) => { if (modifie) e.preventDefault(); };
    window.addEventListener("beforeunload", avant);
    return () => window.removeEventListener("beforeunload", avant);
  }, [modifie]);

  const raccourcis = useRef<(e: KeyboardEvent) => void>(() => {});
  raccourcis.current = (e: KeyboardEvent) => {
    const cible = e.target as HTMLElement;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(cible.tagName)) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const touche = e.key.toLowerCase();
    if (ctrl && touche === "z") { e.preventDefault(); return e.shiftKey ? retablir() : annuler(); }
    if (ctrl && touche === "y") { e.preventDefault(); return retablir(); }
    if (ctrl && touche === "s") { e.preventDefault(); return enregistrer(); }
    if (ctrl && touche === "d") { e.preventDefault(); return void inserer([courante]); }
    if (ctrl) return;
    const o = OUTILS.find((x) => x.touche.toLowerCase() === touche);
    if (o) return setOutil(o.id);
    if (e.key === "ArrowRight") { setLecture(false); return setK((i) => Math.min(trames.length - 1, i + 1)); }
    if (e.key === "ArrowLeft") { setLecture(false); return setK((i) => Math.max(0, i - 1)); }
    if (e.key === " ") { e.preventDefault(); return setLecture((l) => !l); }
    if (touche === "n") return void inserer([VIDE]);
    if (e.key === "Delete" || e.key === "Backspace") return retirer();
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => raccourcis.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  // garde l'image courante visible dans la liste
  const liste = useRef<HTMLDivElement>(null);
  useEffect(() => {
    liste.current?.querySelector(`[data-image="${k}"]`)?.scrollIntoView({ block: "nearest" });
  }, [k]);

  // ---------------------------------------------------------------- rendu
  const affichee = apercuForme ?? courante;
  const precedente = pelure && k > 0 ? trames[k - 1] : null;
  const suivante = pelure && k < trames.length - 1 ? trames[k + 1] : null;
  const allumees = affichee.join("").split("#").length - 1;
  const duree = ((trames.length * dureeMs) / 1000).toFixed(1).replace(".", ",");
  const btnBarre = (actif: boolean) =>
    `flex h-9 w-9 items-center justify-center rounded-lg transition ${actif ? "bg-led text-nuit-900" : "text-white/75 hover:bg-white/10 hover:text-white"}`;
  const btnPanneau = "flex h-9 items-center justify-center gap-1.5 rounded-lg border border-bordure px-2.5 text-[13px] font-medium hover:bg-surface-2 disabled:opacity-40";
  const titreBloc = "mb-2 text-[12px] font-semibold text-secondaire";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ivoire text-texte">
      {/* ============================================================ barre du haut */}
      <header className="flex h-12 shrink-0 items-center gap-2 bg-nuit-900 px-2 text-white">
        <Link href={p.retour} className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-[13px] text-white/75 hover:bg-white/10 hover:text-white"
          onClick={(e) => { if (modifie && !confirm("Quitter sans enregistrer ?")) e.preventDefault(); }}>
          <ArrowLeft size={16} /> O-Pharm
        </Link>
        <span className="h-5 w-px bg-white/15" />
        <div className="flex items-center gap-0.5" role="toolbar" aria-label="Outils de dessin">
          {OUTILS.map(({ id, nom, touche, icone: I }) => (
            <button key={id} className={btnBarre(outil === id)} onClick={() => setOutil(id)} title={`${nom} (${touche})`} aria-label={nom} aria-pressed={outil === id}>
              <I size={17} />
            </button>
          ))}
        </div>
        <span className="h-5 w-px bg-white/15" />
        <button className={btnBarre(false)} onClick={annuler} disabled={!passe.length} title="Annuler (Ctrl+Z)" aria-label="Annuler"><Undo2 size={17} /></button>
        <button className={btnBarre(false)} onClick={retablir} disabled={!futur.length} title="Rétablir (Ctrl+Y)" aria-label="Rétablir"><Redo2 size={17} /></button>

        <div className="mx-auto flex min-w-0 items-center gap-2">
          <input value={titre} onChange={(e) => { setTitre(e.target.value); setModifie(true); }} maxLength={60} aria-label="Titre de l'animation"
            className="w-56 min-w-0 truncate rounded-md bg-transparent px-2 py-1 text-center text-[14px] font-semibold outline-none hover:bg-white/10 focus:bg-white/10" />
          <span className="hidden tabular-nums text-[12px] text-white/45 md:inline">{modifie ? "modifié" : "enregistré"}</span>
        </div>

        <span className="hidden tabular-nums text-[12px] text-white/45 lg:inline">{p.nomMontage}</span>
        {initial?.slug && p.supprimable && (
          <button onClick={effacer} disabled={enCours} className={`${btnBarre(false)} text-red-300`} title="Supprimer l'animation" aria-label="Supprimer l'animation"><Trash2 size={17} /></button>
        )}
        <button onClick={enregistrer} disabled={enCours} className="flex h-9 items-center gap-2 rounded-lg bg-emeraude-600 px-3 text-[13px] font-semibold hover:bg-emeraude-700 disabled:opacity-50">
          <Save size={16} /> {enCours ? "Enregistrement…" : admin && !initial?.slug ? "Publier au catalogue" : "Enregistrer"}
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* ========================================================== images (gauche) */}
        <aside className="hidden w-[184px] shrink-0 flex-col border-r border-bordure bg-surface md:flex">
          <div className="flex items-center justify-between px-3 pb-2 pt-3">
            <p className="text-[12px] font-semibold">Images <span className="tabular-nums font-normal text-secondaire">{trames.length}</span></p>
            <div className="flex gap-0.5">
              <button className="rounded-md p-1.5 hover:bg-surface-2" title="Nouvelle image (N)" aria-label="Nouvelle image" onClick={() => inserer([VIDE])}><Plus size={15} /></button>
              <button className="rounded-md p-1.5 hover:bg-surface-2" title="Dupliquer (Ctrl+D)" aria-label="Dupliquer l'image" onClick={() => inserer([courante])}><Copy size={15} /></button>
              <button className="rounded-md p-1.5 text-erreur hover:bg-erreur/10" title="Retirer (Suppr)" aria-label="Retirer l'image" onClick={retirer}><Trash2 size={15} /></button>
            </div>
          </div>
          <div ref={liste} className="flex-1 space-y-1 overflow-y-auto px-2 pb-3">
            {trames.map((t, i) => (
              <button key={i} data-image={i} onClick={() => { setK(i); setLecture(false); }} aria-label={`Image ${i + 1}`} aria-current={i === k}
                className={`flex w-full items-center gap-2 rounded-lg p-1.5 text-left transition ${i === k ? "bg-emeraude-50 ring-1 ring-emeraude-600" : "hover:bg-surface-2"}`}>
                <span className="w-7 text-right tabular-nums text-[12px] text-secondaire">{i + 1}</span>
                <span className="overflow-hidden rounded-md"><Vignette t={t} taille={56} /></span>
              </button>
            ))}
          </div>
          <div className="flex gap-1 border-t border-bordure p-2">
            <button className={`${btnPanneau} flex-1`} disabled={k === 0} onClick={() => deplacer(-1)} title="Monter l'image" aria-label="Monter l'image"><ArrowUp size={14} /></button>
            <button className={`${btnPanneau} flex-1`} disabled={k === trames.length - 1} onClick={() => deplacer(1)} title="Descendre l'image" aria-label="Descendre l'image"><ArrowDown size={14} /></button>
          </div>
        </aside>

        {/* ========================================================== plan de travail */}
        <main className="relative flex min-w-0 flex-1 flex-col bg-[radial-gradient(var(--bordure)_1px,transparent_1px)] [background-size:18px_18px]">
          <div className="flex min-h-0 flex-1 items-center justify-center p-4 sm:p-8">
            <div className="boitier aspect-square h-full max-h-full max-w-full p-[2.2%] shadow-[0_30px_80px_-30px_rgba(11,27,43,.6)]">
              <div
                ref={plan}
                className="relative grid h-full w-full touch-none select-none"
                style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))", cursor: outil === "remplir" ? "cell" : "crosshair" }}
                onPointerDown={appui}
                onPointerMove={deplacement}
                onPointerUp={relache}
                onPointerCancel={relache}
                onPointerLeave={() => setSurvol(null)}
                role="application"
                aria-label="Plan de travail 16 × 16 LED"
              >
                {affichee.map((l, y) =>
                  [...l].map((c, x) => {
                    const on = c === "#";
                    const avant = !on && precedente && allumee(precedente, x, y);
                    const apres = !on && !avant && suivante && allumee(suivante, x, y);
                    const vise = survol && survol[0] === x && survol[1] === y;
                    return (
                      <span key={`${x}-${y}`} className="relative flex items-center justify-center"
                        style={{ borderRight: x === 7 ? "1px solid rgba(255,255,255,.08)" : undefined, borderBottom: y === 7 ? "1px solid rgba(255,255,255,.08)" : undefined }}>
                        <span className="block h-[78%] w-[78%] rounded-full"
                          style={{
                            background: on ? "#3DF59A" : avant ? "#1f6b4a" : apres ? "#1b4a64" : "#123426",
                            boxShadow: on ? "0 0 12px rgba(61,245,154,.75)" : vise ? "0 0 0 2px rgba(255,255,255,.55)" : undefined,
                          }} />
                      </span>
                    );
                  }),
                )}
              </div>
            </div>
          </div>
          {note && (
            <button onClick={() => setNote(null)} role="status"
              className={`absolute left-1/2 top-4 -translate-x-1/2 rounded-lg px-4 py-2 text-[13px] font-medium shadow-[var(--ombre)] ${note.type === "ok" ? "bg-nuit-900 text-led" : "bg-erreur text-white"}`}>
              {note.texte}
            </button>
          )}
          {/* ligne de temps */}
          <div className="flex h-12 shrink-0 items-center gap-3 border-t border-bordure bg-surface px-3">
            <button onClick={() => setLecture((l) => !l)} className="flex h-8 w-8 items-center justify-center rounded-full bg-emeraude-600 text-white" aria-label={lecture ? "Pause" : "Lire"} title="Lecture (Espace)">
              {lecture ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <input type="range" min={0} max={Math.max(0, trames.length - 1)} value={k} onChange={(e) => { setLecture(false); setK(Number(e.target.value)); }}
              className="flex-1 accent-emeraude-600" aria-label="Image affichée" />
            <span className="w-24 text-right tabular-nums text-[12px] text-secondaire">{k + 1} / {trames.length}</span>
            <span className="hidden w-40 text-right tabular-nums text-[12px] text-secondaire sm:inline">
              {survol ? `x ${survol[0] + 1} · y ${survol[1] + 1}` : `${allumees} LED`} · {duree} s
            </span>
          </div>
        </main>

        {/* ========================================================== propriétés (droite) */}
        <aside className="hidden w-[300px] shrink-0 flex-col border-l border-bordure bg-surface lg:flex">
          <div className="flex border-b border-bordure px-2" role="tablist">
            {([["dessin", "Dessin"], ["effets", "Effets"], ["animation", "Animation"]] as const).map(([id, nom]) => (
              <button key={id} role="tab" aria-selected={onglet === id} onClick={() => setOnglet(id)}
                className={`-mb-px border-b-2 px-3 py-3 text-[13px] font-semibold ${onglet === id ? "border-emeraude-600 text-texte" : "border-transparent text-secondaire hover:text-texte"}`}>
                {nom}
              </button>
            ))}
          </div>
          <div className="flex-1 space-y-6 overflow-y-auto p-4 text-[13px]">
            {onglet === "dessin" && (
              <>
                <section>
                  <p className={titreBloc}>{OUTILS.find((o) => o.id === outil)?.nom}</p>
                  {(outil === "crayon" || outil === "gomme" || outil === "ligne" || outil === "rectangle" || outil === "ellipse") && (
                    <div className="space-y-3">
                      <div>
                        <p className="mb-1 text-secondaire">Épaisseur</p>
                        <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-2 p-1">
                          {[1, 2, 3].map((v) => (
                            <button key={v} onClick={() => setEpaisseur(v)} className={`h-8 rounded-md font-semibold ${epaisseur === v ? "bg-surface shadow-[var(--ombre)]" : "text-secondaire"}`}>{v} LED</button>
                          ))}
                        </div>
                      </div>
                      {(outil === "rectangle" || outil === "ellipse") && (
                        <label className="flex items-center gap-2"><input type="checkbox" checked={plein} onChange={(e) => setPlein(e.target.checked)} className="accent-emeraude-600" /> Forme pleine</label>
                      )}
                    </div>
                  )}
                  {outil === "remplir" && <p className="text-secondaire">Cliquez dans une zone : elle prend l&apos;état inverse (allumée ↔ éteinte).</p>}
                  {outil === "texte" && (
                    <div>
                      <input className="champ h-10 tabular-nums uppercase" value={texteOutil} maxLength={12} onChange={(e) => setTexteOutil(e.target.value)} aria-label="Texte à poser" />
                      <p className="mt-1 text-secondaire">Cliquez sur le plan : le coin haut-gauche du texte se pose là. Police 5 × 7.</p>
                    </div>
                  )}
                  {outil === "tampon" && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {Object.entries(TAMPONS).map(([id, tp]) => (
                        <button key={id} onClick={() => setTampon(id)} title={tp.nom} aria-label={tp.nom} aria-pressed={tampon === id}
                          className={`rounded-lg p-1 ${tampon === id ? "ring-2 ring-emeraude-600" : "hover:bg-surface-2"}`}>
                          <span className="boitier block rounded-md p-1">
                            <Vignette t={vignetteTampon(id)} taille={44} />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section>
                  <p className={titreBloc}>Symétrie</p>
                  <div className="grid grid-cols-4 gap-1 rounded-lg bg-surface-2 p-1">
                    {([["aucune", "Aucune"], ["verticale", "↔"], ["horizontale", "↕"], ["quatre", "✚"]] as const).map(([id, nom]) => (
                      <button key={id} onClick={() => setSymetrie(id)} title={id === "quatre" ? "Quatre quarts" : id === "aucune" ? "Aucune" : `Miroir ${id}`}
                        className={`h-8 rounded-md font-semibold ${symetrie === id ? "bg-surface shadow-[var(--ombre)]" : "text-secondaire"}`}>{nom}</button>
                    ))}
                  </div>
                  <label className="mt-3 flex items-center gap-2">
                    <input type="checkbox" checked={pelure} onChange={(e) => setPelure(e.target.checked)} className="accent-emeraude-600" />
                    <Layers size={14} /> Pelure d&apos;oignon
                    <span className="ml-auto flex gap-1.5 text-[12px] text-secondaire">
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1f6b4a]" />avant
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1b4a64]" />après
                    </span>
                  </label>
                </section>

                <section>
                  <p className={titreBloc}>Transformer l&apos;image</p>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { nom: "Décaler à gauche", i: ArrowLeft, f: (t: Trame) => decaler(t, -1, 0) },
                      { nom: "Décaler à droite", i: ArrowRight, f: (t: Trame) => decaler(t, 1, 0) },
                      { nom: "Décaler en haut", i: ArrowUp, f: (t: Trame) => decaler(t, 0, -1) },
                      { nom: "Décaler en bas", i: ArrowDown, f: (t: Trame) => decaler(t, 0, 1) },
                      { nom: "Miroir gauche-droite", i: FlipHorizontal2, f: miroirH },
                      { nom: "Miroir haut-bas", i: FlipVertical2, f: miroirV },
                      { nom: "Tourner à gauche", i: RotateCcw, f: (t: Trame) => tourner90(t, false) },
                      { nom: "Tourner à droite", i: RotateCw, f: (t: Trame) => tourner90(t, true) },
                      { nom: "Négatif", i: Contrast, f: negatif },
                      { nom: "Effacer", i: SquareDashed, f: () => VIDE },
                    ].map(({ nom, i: I, f }) => (
                      <button key={nom} className={btnPanneau} title={nom} aria-label={nom} onClick={() => modifierImage(f)}><I size={15} /></button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {onglet === "effets" && (
              <>
                <section>
                  <p className={titreBloc}>Générer à partir de l&apos;image {k + 1}</p>
                  <div className="space-y-1">
                    {EFFETS.map((ef) => (
                      <button key={ef.id} onClick={() => setEffet(ef.id)}
                        className={`w-full rounded-lg px-3 py-2 text-left transition ${effet === ef.id ? "bg-emeraude-50 ring-1 ring-emeraude-600" : "hover:bg-surface-2"}`}>
                        <span className="block font-semibold">{ef.nom}</span>
                        <span className="text-[12px] text-secondaire">{ef.description}</span>
                      </button>
                    ))}
                  </div>
                  {EFFETS.find((x) => x.id === effet)?.images && (
                    <label className="mt-4 block">
                      <span className="flex justify-between text-secondaire"><span>Nombre d&apos;images</span><span className="tabular-nums">{nbEffet}</span></span>
                      <input type="range" min={4} max={48} value={nbEffet} onChange={(e) => setNbEffet(Number(e.target.value))} className="w-full accent-emeraude-600" />
                    </label>
                  )}
                  <button onClick={appliquerEffet} className="btn-principal mt-3 h-10 w-full text-[14px]"><Wand2 size={16} /> Ajouter les images</button>
                </section>
                <section>
                  <p className={titreBloc}>Message défilant</p>
                  <input className="champ h-10" value={message} maxLength={80} onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && genererMessage()} placeholder="PHARMACIE DE GARDE" aria-label="Texte à faire défiler" />
                  <button onClick={genererMessage} className="btn-secondaire mt-2 h-10 w-full text-[14px]">Remplacer par le message</button>
                </section>
              </>
            )}

            {onglet === "animation" && (
              <>
                <section>
                  <p className={titreBloc}>Aperçu</p>
                  <div className="boitier p-3"><CroixLed trames={trames} dureeMs={dureeMs} taille="auto" /></div>
                  <p className="mt-2 tabular-nums text-[12px] text-secondaire">{trames.length} × {dureeMs} ms = {duree} s, en boucle</p>
                </section>
                <section>
                  <p className={titreBloc}>Vitesse</p>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
                    {[256, 128, 64, 32].map((d) => (
                      <button key={d} disabled={!durees.includes(d)} onClick={() => { setDureeMs(d); setModifie(true); }}
                        title={durees.includes(d) ? `${d} ms par image` : "Impossible avec votre montage (images de 256 ms seulement)"}
                        className={`h-9 rounded-md font-semibold disabled:cursor-not-allowed disabled:opacity-35 ${dureeMs === d ? "bg-surface text-teinte-texte shadow-[var(--ombre)]" : "text-secondaire"}`}>
                        {VITESSES[d]}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-secondaire">{maxTrames} images au plus à cette vitesse.</p>
                </section>
                {admin && (
                  <section className="space-y-3">
                    <p className={titreBloc}>Catalogue</p>
                    <label className="block"><span className="etiquette">Catégorie</span>
                      <select className="champ h-10" value={categorie} onChange={(e) => setCategorie(e.target.value)}>
                        {p.categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                      </select>
                    </label>
                    <label className="block"><span className="etiquette">Formule minimale</span>
                      <select className="champ h-10" value={formule} onChange={(e) => setFormule(e.target.value)}>
                        {p.formules.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
                      </select>
                    </label>
                    <label className="block"><span className="etiquette">Description</span>
                      <textarea className="champ h-24 py-2" maxLength={240} value={description} onChange={(e) => setDescription(e.target.value)} />
                    </label>
                  </section>
                )}
                <section>
                  <p className={titreBloc}>Raccourcis</p>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
                    {[["B E L R O G T S", "outils"], ["← →", "image précédente / suivante"], ["Espace", "lecture"], ["N", "nouvelle image"],
                      ["Ctrl D", "dupliquer"], ["Suppr", "retirer l'image"], ["Ctrl Z / Y", "annuler / rétablir"], ["Ctrl S", "enregistrer"]].map(([a, b]) => (
                      <div key={a} className="contents"><dt className="tabular-nums text-secondaire">{a}</dt><dd>{b}</dd></div>
                    ))}
                  </dl>
                </section>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

// vignettes des tampons : calculées une fois
const cacheTampons = new Map<string, Trame>();
function vignetteTampon(id: string): Trame {
  if (!cacheTampons.has(id)) cacheTampons.set(id, poser(VIDE, pointsTampon(id, 8, 8), true));
  return cacheTampons.get(id)!;
}
