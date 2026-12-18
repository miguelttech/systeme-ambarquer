"use client";
/**
 * Studio de création, plein écran, organisé comme un logiciel de design :
 * outils en haut (avec leur nom), images à gauche, plan de travail au centre, propriétés à droite, lecture en bas.
 *
 * Principe : ce qui va changer se voit avant de cliquer. Au survol du plan, l'empreinte exacte de l'outil
 * (épaisseur, symétrie, texte, tampon) est dessinée en transparence ; un effet se prévisualise avant d'être ajouté.
 *
 * Raccourcis : B dessiner, E gomme, L ligne, R rectangle, O ellipse, G remplir, T texte, S tampon,
 * ← → image précédente / suivante, Espace lecture, N nouvelle image, Ctrl+D dupliquer, Suppr retirer,
 * Ctrl+Z annuler, Ctrl+Y ou Ctrl+Maj+Z rétablir, Ctrl+S enregistrer.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Circle, Contrast, Copy, Eraser, FlipHorizontal2, FlipVertical2, ImageUp,
  Layers, Minus, PaintBucket, Pause, Pencil, Play, Plus, Redo2, RotateCcw, RotateCw, Save, Square, SquareDashed,
  Stamp, Trash2, Type, Undo2, Wand2, X, GalleryVertical, SlidersHorizontal, Sparkles, Clapperboard,
} from "lucide-react";
import { CroixLed } from "./CroixLed";
import { ChoixCouleur } from "./ChoixCouleur";
import { messageDefilant } from "@/lib/police";
import {
  allumee, composerTexte, decaler, depuisFonction, EFFETS, ellipse, epaissir, genererEffet, ligne, miroirH, miroirV,
  negatif, poser, pointsTampon, rectangle, remplir, symetriser, TAMPONS, tourner90, VIDE, type Point, type Symetrie,
  versNoirEtBlanc,
} from "@/lib/studio";
import { enregistrerCreation, supprimerCreation } from "@/app/actions/studio";

type Trame = string[];
type Outil = "crayon" | "gomme" | "ligne" | "rectangle" | "ellipse" | "remplir" | "texte" | "tampon";
const VITESSES: Record<number, string> = { 256: "4 img/s", 128: "8 img/s", 64: "16 img/s", 32: "31 img/s" };

const OUTILS: { id: Outil; nom: string; touche: string; aide: string; icone: typeof Pencil }[] = [
  { id: "crayon", nom: "Dessiner", touche: "B", aide: "Allume les LED sous la souris", icone: Pencil },
  { id: "gomme", nom: "Gomme", touche: "E", aide: "Éteint les LED sous la souris", icone: Eraser },
  { id: "ligne", nom: "Ligne", touche: "L", aide: "Glissez d'un point à un autre", icone: Minus },
  { id: "rectangle", nom: "Rectangle", touche: "R", aide: "Glissez d'un coin à l'autre", icone: Square },
  { id: "ellipse", nom: "Ellipse", touche: "O", aide: "Glissez d'un coin à l'autre", icone: Circle },
  { id: "remplir", nom: "Remplir", touche: "G", aide: "Inverse toute une zone d'un clic", icone: PaintBucket },
  { id: "texte", nom: "Texte", touche: "T", aide: "Écrivez, puis posez le texte", icone: Type },
  { id: "tampon", nom: "Tampon", touche: "S", aide: "Pose un motif tout prêt", icone: Stamp },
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

const estVide = (t: Trame) => !t.some((l) => l.includes("#"));
const nbEffetPour = (dureeMs: number) => Math.max(4, Math.min(48, Math.round(800 / dureeMs))); // ~0,8 s d'effet

/** Vignette d'une image : ne se redessine que si son image change. */
const Vignette = memo(function Vignette({ t, taille }: { t: Trame; taille: number }) {
  const trames = useMemo(() => [t], [t]);
  return <CroixLed trames={trames} taille={taille} lecture={false} trameFixe={0} />;
});

export function Studio(p: Props) {
  const { admin, capaciteMs, maxStudio, durees, initial } = p;
  const router = useRouter();
  // ---------------------------------------------------------------- document et historique
  const [trames, setTrames] = useState<Trame[]>(initial?.trames.map(versNoirEtBlanc) ?? [VIDE]);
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

  // ---------------------------------------------------------------- outils et panneaux
  const [outil, setOutil] = useState<Outil>("crayon");
  const [epaisseur, setEpaisseur] = useState(1);
  const [plein, setPlein] = useState(false);
  const [symetrie, setSymetrie] = useState<Symetrie>("aucune");
  const [pelure, setPelure] = useState(true);
  const [texteOutil, setTexteOutil] = useState("24H");
  const [tampon, setTampon] = useState("croix");
  const [onglet, setOnglet] = useState<"dessin" | "effets" | "animation">("dessin");
  // telephone et tablette : les panneaux lateraux s'ouvrent en volet par-dessus le plan de travail
  const [panneau, setPanneau] = useState<"images" | "proprietes" | null>(null);
  const [effet, setEffet] = useState("apparition");
  const [nbEffet, setNbEffet] = useState(() => nbEffetPour(dureeMs));
  const [survol, setSurvol] = useState<Point | null>(null);
  const [apercuForme, setApercuForme] = useState<Trame | null>(null);
  const [lecture, setLecture] = useState(false);
  const [note, setNote] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [photo, setPhoto] = useState<{ lum: number[]; seuil: number; inverse: boolean; nom: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  const maxTrames = Math.min(maxStudio, capaciteMs === null ? maxStudio : Math.floor(capaciteMs / dureeMs));
  const courante = trames[k] ?? VIDE;
  const plan = useRef<HTMLDivElement>(null);
  const geste = useRef<{ depart: Point; base: Trame; valeur: boolean; dernier: Point } | null>(null);
  const texte = useMemo(() => composerTexte(texteOutil), [texteOutil]);

  useEffect(() => setNbEffet(nbEffetPour(dureeMs)), [dureeMs]);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 4500);
    return () => clearTimeout(id);
  }, [note]);

  const cellule = (e: React.PointerEvent): Point | null => {
    const r = plan.current?.getBoundingClientRect();
    if (!r) return null;
    const x = Math.floor(((e.clientX - r.left) / r.width) * 16);
    const y = Math.floor(((e.clientY - r.top) / r.height) * 16);
    return x >= 0 && x < 16 && y >= 0 && y < 16 ? [x, y] : null;
  };
  const pinceau = (pts: Point[]) => symetriser(epaissir(pts, epaisseur), symetrie);
  const forme = (a: Point, b: Point): Point[] =>
    outil === "ligne" ? ligne(a[0], a[1], b[0], b[1])
      : outil === "rectangle" ? rectangle(a[0], a[1], b[0], b[1], plein)
        : ellipse(a[0], a[1], b[0], b[1], plein);
  /** Ce que l'outil va toucher s'il est utilisé en c (affiché au survol). */
  const empreinte = (c: Point): Point[] => {
    if (outil === "texte") return symetriser(composerTexte(texteOutil, c[0], c[1]).pts, symetrie);
    if (outil === "tampon") return symetriser(pointsTampon(tampon, c[0], c[1]), symetrie);
    if (outil === "remplir") return [c];
    return pinceau([c]);
  };

  const appui = (e: React.PointerEvent) => {
    const c = cellule(e);
    if (!c) return;
    setLecture(false);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (outil === "remplir") return modifierImage((t) => remplir(t, c[0], c[1]));
    if (outil === "texte") {
      if (texte.police === "trop-long") return setNote({ type: "erreur", texte: "Texte trop long pour une image : utilisez « Faire défiler »." });
      return modifierImage((t) => poser(t, empreinte(c), true));
    }
    if (outil === "tampon") return modifierImage((t) => poser(t, empreinte(c), true));
    const valeur = outil !== "gomme"; // dessiner allume toujours, la gomme éteint toujours
    geste.current = { depart: c, base: courante, valeur, dernier: c };
    if (outil === "crayon" || outil === "gomme") modifierImage((t) => poser(t, pinceau([c]), valeur));
    else setApercuForme(poser(courante, pinceau(forme(c, c)), true));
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
      setTrames((ts) => ts.map((t, i) => (i === k ? poser(t, pinceau(trait), g.valeur) : t))); // même geste : pas d'historique
    } else {
      g.dernier = c;
      setApercuForme(poser(g.base, pinceau(forme(g.depart, c)), true));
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
    if (trames.length + nouvelles.length > maxTrames) {
      setNote({ type: "erreur", texte: `À ${VITESSES[dureeMs]}, votre croix accepte ${maxTrames} images au plus.` });
      return false;
    }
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
  /** Ajoute une suite d'images ; si le document n'est qu'une image vide, la remplace. */
  const ajouterSuite = (suite: Trame[], message: string) => {
    const seuleVide = trames.length === 1 && estVide(trames[0]);
    if (seuleVide) {
      if (suite.length > maxTrames) return setNote({ type: "erreur", texte: `Trop d'images : ${maxTrames} au plus à cette vitesse.` });
      changer(() => suite);
      setK(0);
    } else if (!inserer(suite)) return;
    setLecture(true);
    setNote({ type: "ok", texte: message });
  };

  // effets : aperçu calculé à partir de l'image choisie (figée pendant la lecture)
  const kFige = useRef(0);
  if (!lecture) kFige.current = k;
  const kEffet = lecture ? Math.min(kFige.current, trames.length - 1) : k;
  const baseEffet = trames[kEffet] ?? VIDE;
  const defEffet = EFFETS.find((x) => x.id === effet)!;
  const suiteEffet = useMemo(
    () => (estVide(baseEffet) ? [] : genererEffet(effet, baseEffet, nbEffet, trames[kEffet + 1])),
    [effet, baseEffet, nbEffet, trames, kEffet],
  );
  const appliquerEffet = () => {
    if (!suiteEffet.length) return;
    if (trames.length + suiteEffet.length > maxTrames)
      return setNote({ type: "erreur", texte: `À ${VITESSES[dureeMs]}, votre croix accepte ${maxTrames} images au plus.` });
    changer((ts) => [...ts.slice(0, kEffet + 1), ...suiteEffet, ...ts.slice(kEffet + 1)]);
    setK(kEffet + 1);
    setLecture(true);
    setNote({ type: "ok", texte: `${defEffet.nom} : ${suiteEffet.length} images ajoutées. Lecture en cours.` });
  };
  const faireDefiler = () => {
    if (!texteOutil.trim()) return;
    let pas = 1;
    let t = messageDefilant(texteOutil, pas);
    while (t.length > maxTrames && pas < 8) t = messageDefilant(texteOutil, ++pas);
    if (t.length > maxTrames) return setNote({ type: "erreur", texte: "Texte trop long : raccourcissez-le." });
    ajouterSuite(t, `« ${texteOutil} » défile : ${t.length} images ajoutées.`);
    if (titre === "Sans titre") setTitre(texteOutil.slice(0, 60));
  };

  // image importée : réduite à 16 x 16, puis seuil de luminosité
  const chargerPhoto = (f: File) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 16;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 16, 16);
      const s = Math.min(16 / img.width, 16 / img.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, (16 - img.width * s) / 2, (16 - img.height * s) / 2, img.width * s, img.height * s);
      const d = ctx.getImageData(0, 0, 16, 16).data;
      const lum = Array.from({ length: 256 }, (_, i) => 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]);
      const moyenne = lum.reduce((a, b) => a + b, 0) / 256;
      setPhoto({ lum, seuil: Math.round(moyenne), inverse: moyenne > 140, nom: f.name });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => setNote({ type: "erreur", texte: "Image illisible : choisissez un fichier PNG ou JPEG." });
    img.src = url;
  };
  const tramePhoto = useMemo(
    () => (photo ? depuisFonction((x, y) => (photo.lum[y * 16 + x] > photo.seuil) !== photo.inverse) : null),
    [photo],
  );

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
  const basculerLecture = () => {
    if (!lecture && trames.length < 2)
      return setNote({ type: "erreur", texte: "Une seule image : ajoutez des images (+, Dupliquer) ou un effet pour animer." });
    setLecture((l) => !l);
  };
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
    if (o) { setOutil(o.id); return setOnglet("dessin"); }
    if (e.key === "ArrowRight") { setLecture(false); return setK((i) => Math.min(trames.length - 1, i + 1)); }
    if (e.key === "ArrowLeft") { setLecture(false); return setK((i) => Math.max(0, i - 1)); }
    if (e.key === " ") { e.preventDefault(); return basculerLecture(); }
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
  const precedente = pelure && !lecture && k > 0 ? trames[k - 1] : null;
  const suivante = pelure && !lecture && k < trames.length - 1 ? trames[k + 1] : null;
  const fantome = useMemo(() => {
    const s = new Set<number>();
    if (survol && !geste.current && !lecture) for (const [x, y] of empreinte(survol)) if (x >= 0 && x < 16 && y >= 0 && y < 16) s.add(y * 16 + x);
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [survol, outil, epaisseur, symetrie, texteOutil, tampon, lecture]);
  const allumees = affichee.join("").split("#").length - 1;
  const duree = ((trames.length * dureeMs) / 1000).toFixed(1).replace(".", ",");
  const outilActif = OUTILS.find((o) => o.id === outil)!;
  const debutant = trames.length === 1 && estVide(trames[0]) && !modifie;

  const btnBarre = (actif: boolean) =>
    `flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-medium transition ${actif ? "bg-led text-nuit-900" : "text-white/80 hover:bg-white/10 hover:text-white"}`;
  const btnPanneau = "flex h-9 items-center justify-center gap-1.5 rounded-lg border border-bordure px-2.5 text-[13px] font-medium hover:bg-surface-2 disabled:opacity-40";
  const titreBloc = "mb-2 text-[13px] font-semibold";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ivoire text-texte">
      {/* ============================================================ barre du haut */}
      <header className="flex h-14 shrink-0 items-center gap-2 bg-nuit-900 px-2 text-white">
        <Link href={p.retour} className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-[14px] text-white/80 hover:bg-white/10 hover:text-white"
          onClick={(e) => { if (modifie && !confirm("Quitter sans enregistrer ?")) e.preventDefault(); }}>
          <ArrowLeft size={16} /> <span className="hidden sm:inline">Pharmacie Angela</span>
        </Link>
        <span className="hidden h-6 w-px bg-white/15 lg:block" />
        <div className="hidden items-center gap-0.5 lg:flex" role="toolbar" aria-label="Outils de dessin">
          {OUTILS.map(({ id, nom, touche, aide, icone: I }) => (
            <button key={id} className={btnBarre(outil === id)} onClick={() => { setOutil(id); setOnglet("dessin"); }}
              title={`${nom} (${touche}) : ${aide}`} aria-label={nom} aria-pressed={outil === id}>
              <I size={17} /> <span className="hidden xl:inline">{nom}</span>
            </button>
          ))}
        </div>
        <span className="hidden h-6 w-px bg-white/15 lg:block" />
        <button className={btnBarre(false)} onClick={annuler} disabled={!passe.length} title="Annuler (Ctrl+Z)" aria-label="Annuler"><Undo2 size={17} /></button>
        <button className={btnBarre(false)} onClick={retablir} disabled={!futur.length} title="Rétablir (Ctrl+Y)" aria-label="Rétablir"><Redo2 size={17} /></button>

        <div className="mx-auto flex min-w-0 flex-1 items-center justify-center gap-2 sm:flex-none">
          <input value={titre} onChange={(e) => { setTitre(e.target.value); setModifie(true); }} maxLength={60} aria-label="Titre de l'animation"
            className="w-full min-w-0 truncate sm:w-44 xl:w-56 rounded-md bg-transparent px-2 py-1 text-center text-[15px] font-semibold outline-none hover:bg-white/10 focus:bg-white/10" />
          <span className={`hidden text-[12px] md:inline ${modifie ? "text-ambre" : "text-white/50"}`}>{modifie ? "● non enregistré" : "enregistré"}</span>
        </div>

        <span className="hidden text-[12px] text-white/50 2xl:inline">{p.nomMontage}</span>
        {initial?.slug && p.supprimable && (
          <button onClick={effacer} disabled={enCours} className={`${btnBarre(false)} text-red-300`} title="Supprimer l'animation" aria-label="Supprimer l'animation"><Trash2 size={17} /></button>
        )}
        <button onClick={enregistrer} disabled={enCours} className="flex h-9 shrink-0 items-center gap-2 rounded-lg bg-emeraude-600 px-3 text-[14px] font-semibold hover:bg-emeraude-700 disabled:opacity-50 sm:px-3.5"
          aria-label={admin && !initial?.slug ? "Publier au catalogue" : "Enregistrer"}>
          <Save size={16} /> <span className="hidden sm:inline">{enCours ? "Enregistrement…" : admin && !initial?.slug ? "Publier au catalogue" : "Enregistrer"}</span>
        </button>
      </header>

      {/* outils sur telephone et tablette : une rangee qui defile */}
      <div className="flex shrink-0 gap-1 overflow-x-auto bg-nuit-900 px-2 pb-2 text-white lg:hidden" role="toolbar" aria-label="Outils de dessin">
        {OUTILS.map(({ id, nom, icone: I }) => (
          <button key={id} className={`${btnBarre(outil === id)} shrink-0 flex-col gap-0.5 !h-auto min-w-[56px] py-1.5 text-[11px]`}
            onClick={() => { setOutil(id); setOnglet("dessin"); }} aria-label={nom} aria-pressed={outil === id}>
            <I size={18} /> {nom}
          </button>
        ))}
      </div>

      <div className="relative flex min-h-0 flex-1">
        {panneau && (
          <button className="absolute inset-0 z-30 bg-nuit-900/40 lg:hidden" aria-label="Fermer le panneau" onClick={() => setPanneau(null)} />
        )}
        {/* ========================================================== images (gauche) */}
        <aside className={`${panneau === "images" ? "absolute inset-x-0 bottom-0 z-40 flex max-h-[70%] rounded-t-2xl border-t shadow-[0_-12px_40px_rgba(0,0,0,.35)]" : "hidden"} flex-col border-bordure bg-surface md:static md:z-auto md:flex md:max-h-none md:w-[216px] md:shrink-0 md:rounded-none md:border-r md:border-t-0 md:shadow-none`}>
          <div className="flex items-center justify-between px-3 pb-2 pt-3">
            <p className="text-[14px] font-semibold">Images <span className="tabular-nums font-normal text-secondaire">{trames.length}</span></p>
            <div className="flex gap-0.5">
              <button className="rounded-md p-1.5 hover:bg-surface-2 md:hidden" aria-label="Fermer" onClick={() => setPanneau(null)}><X size={17} /></button>
              <button className="rounded-md p-1.5 hover:bg-surface-2" title="Nouvelle image vide (N)" aria-label="Nouvelle image" onClick={() => inserer([VIDE])}><Plus size={17} /></button>
              <button className="rounded-md p-1.5 hover:bg-surface-2" title="Dupliquer l'image (Ctrl+D)" aria-label="Dupliquer l'image" onClick={() => inserer([courante])}><Copy size={16} /></button>
              <button className="rounded-md p-1.5 text-erreur hover:bg-erreur/10" title="Retirer l'image (Suppr)" aria-label="Retirer l'image" onClick={retirer}><Trash2 size={16} /></button>
            </div>
          </div>
          <div ref={liste} className="grid flex-1 grid-cols-3 gap-1 overflow-y-auto px-2 pb-3 sm:grid-cols-4 md:block md:space-y-1">
            {trames.map((t, i) => (
              <button key={i} data-image={i} onClick={() => { setK(i); setLecture(false); }} aria-label={`Image ${i + 1}`} aria-current={i === k}
                className={`flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition ${i === k ? "bg-emeraude-50 ring-1 ring-emeraude-600" : "hover:bg-surface-2"}`}>
                <span className="w-7 text-right tabular-nums text-[13px] font-medium text-secondaire">{i + 1}</span>
                <span className="overflow-hidden rounded-md"><Vignette t={t} taille={68} /></span>
                {estVide(t) && <span className="text-[12px] text-secondaire">vide</span>}
              </button>
            ))}
          </div>
          <div className="flex gap-1 border-t border-bordure p-2">
            <button className={`${btnPanneau} flex-1`} disabled={k === 0} onClick={() => deplacer(-1)} title="Monter l'image"><ArrowUp size={15} /> Monter</button>
            <button className={`${btnPanneau} flex-1`} disabled={k === trames.length - 1} onClick={() => deplacer(1)} title="Descendre l'image"><ArrowDown size={15} /> Descendre</button>
          </div>
        </aside>

        {/* ========================================================== plan de travail */}
        <main className="relative flex min-w-0 flex-1 flex-col bg-[radial-gradient(var(--bordure)_1px,transparent_1px)] [background-size:18px_18px]">
          <div className="flex h-10 shrink-0 items-center gap-2 whitespace-nowrap border-b border-bordure bg-surface/80 px-4 text-[13px] text-secondaire">
            <outilActif.icone size={15} className="text-teinte-texte" />
            <span className="font-semibold text-texte">{outilActif.nom}</span>
            <span className="hidden truncate sm:inline">· {outilActif.aide}{symetrie !== "aucune" && " · symétrie active"}</span>
            <span className="ml-auto tabular-nums">Image {k + 1} sur {trames.length}</span>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center p-3 [container-type:size] sm:p-6">
            <div className="boitier relative aspect-square w-[min(100cqw,100cqh)] p-[2.2%] shadow-[0_30px_80px_-30px_rgba(11,27,43,.6)]">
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
                    const vise = fantome.has(y * 16 + x);
                    const efface = vise && outil === "gomme";
                    const avant = !on && precedente && allumee(precedente, x, y);
                    const apres = !on && !avant && suivante && allumee(suivante, x, y);
                    return (
                      <span key={`${x}-${y}`} className="relative flex items-center justify-center"
                        style={{ borderRight: x === 7 ? "1px solid rgba(255,255,255,.08)" : undefined, borderBottom: y === 7 ? "1px solid rgba(255,255,255,.08)" : undefined }}>
                        <span className="block h-[78%] w-[78%] rounded-full"
                          style={{
                            background: on ? (efface ? "#7a5050" : "#3DF59A") : vise ? "rgba(61,245,154,.45)" : avant ? "#1f6b4a" : apres ? "#1b4a64" : "#123426",
                            boxShadow: efface ? "0 0 0 2px #ff7a7a" : on ? "0 0 12px rgba(61,245,154,.75)" : vise ? "0 0 0 1px rgba(255,255,255,.6)" : undefined,
                          }} />
                      </span>
                    );
                  }),
                )}
              </div>
              {debutant && !survol && (
                <p className="pointer-events-none absolute inset-x-0 bottom-[8%] text-center text-[14px] text-white/70">
                  Choisissez un outil en haut, puis dessinez sur la grille.
                </p>
              )}
            </div>
          </div>
          {note && (
            <button onClick={() => setNote(null)} role="status"
              className={`absolute left-1/2 top-14 z-10 max-w-[90%] -translate-x-1/2 rounded-lg px-4 py-2 text-[14px] font-medium shadow-[var(--ombre)] ${note.type === "ok" ? "bg-nuit-900 text-led" : "bg-erreur text-white"}`}>
              {note.texte}
            </button>
          )}
          {/* lecture */}
          <div className="flex h-14 shrink-0 items-center gap-3 border-t border-bordure bg-surface px-3 sm:px-4">
            <button onClick={basculerLecture} className="flex h-9 items-center gap-2 rounded-full bg-emeraude-600 px-4 text-[14px] font-semibold text-white hover:bg-emeraude-700"
              aria-label={lecture ? "Pause" : "Lire l'animation"} title="Lecture (Espace)">
              {lecture ? <Pause size={16} /> : <Play size={16} />} {lecture ? "Pause" : "Lire"}
            </button>
            <input type="range" min={0} max={Math.max(0, trames.length - 1)} value={k} onChange={(e) => { setLecture(false); setK(Number(e.target.value)); }}
              className="flex-1 accent-emeraude-600" aria-label="Image affichée" disabled={trames.length < 2} />
            <span className="w-14 shrink-0 text-right tabular-nums text-[13px] text-secondaire sm:w-20">{k + 1} / {trames.length}</span>
            <span className="hidden w-44 text-right tabular-nums text-[13px] text-secondaire sm:inline">
              {survol ? `x ${survol[0] + 1} · y ${survol[1] + 1}` : `${allumees} LED`} · {duree} s
            </span>
          </div>
        </main>

        {/* ========================================================== propriétés (droite) */}
        <aside className={`${panneau === "proprietes" ? "absolute inset-x-0 bottom-0 z-40 flex max-h-[75%] rounded-t-2xl border-t shadow-[0_-12px_40px_rgba(0,0,0,.35)] md:inset-x-auto md:right-0 md:top-0 md:max-h-none md:w-[340px] md:rounded-none md:border-l md:border-t-0" : "hidden"} flex-col border-bordure bg-surface lg:static lg:z-auto lg:flex lg:max-h-none lg:w-[320px] lg:shrink-0 lg:rounded-none lg:border-l lg:border-t-0 lg:shadow-none`}>
          <div className="flex items-center border-b border-bordure px-2" role="tablist">
            {([["dessin", "Dessin"], ["effets", "Effets"], ["animation", "Animation"]] as const).map(([id, nom]) => (
              <button key={id} role="tab" aria-selected={onglet === id} onClick={() => setOnglet(id)}
                className={`-mb-px border-b-2 px-3 py-3 text-[14px] font-semibold ${onglet === id ? "border-emeraude-600 text-texte" : "border-transparent text-secondaire hover:text-texte"}`}>
                {nom}
              </button>
            ))}
            <button className="ml-auto rounded-md p-2 hover:bg-surface-2 lg:hidden" aria-label="Fermer" onClick={() => setPanneau(null)}><X size={18} /></button>
          </div>
          <div className="flex-1 space-y-7 overflow-y-auto p-4 text-[14px]">
            {onglet === "dessin" && (
              <>
                <section>
                  <p className={titreBloc}>{outilActif.nom}</p>
                  {(outil === "crayon" || outil === "gomme" || outil === "ligne" || outil === "rectangle" || outil === "ellipse") && (
                    <div className="space-y-3">
                      <div>
                        <p className="mb-1 text-[13px] text-secondaire">Taille {outil === "gomme" ? "de la gomme" : "du trait"}</p>
                        <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-2 p-1">
                          {[1, 2, 3].map((v) => (
                            <button key={v} onClick={() => setEpaisseur(v)} className={`h-8 rounded-md font-semibold ${epaisseur === v ? "bg-surface shadow-[var(--ombre)]" : "text-secondaire"}`}>{v} LED</button>
                          ))}
                        </div>
                      </div>
                      {(outil === "rectangle" || outil === "ellipse") && (
                        <label className="flex items-center gap-2"><input type="checkbox" checked={plein} onChange={(e) => setPlein(e.target.checked)} className="accent-emeraude-600" /> Forme pleine</label>
                      )}
                      <p className="text-[13px] text-secondaire">Au survol, les LED concernées sont entourées{outil === "gomme" ? " en rouge" : ""}.</p>
                    </div>
                  )}
                  {outil === "remplir" && <p className="text-secondaire">Cliquez dans une zone : toute la zone prend l&apos;état inverse (allumée ↔ éteinte).</p>}
                  {outil === "texte" && (
                    <div className="space-y-2">
                      <input className="champ h-10" value={texteOutil} maxLength={40} onChange={(e) => setTexteOutil(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter") return;
                          if (texte.police === "trop-long") faireDefiler();
                          else modifierImage((t) => poser(t, symetriser(texte.pts, symetrie), true));
                        }}
                        placeholder="Votre texte" aria-label="Texte" />
                      <p className="text-[13px] text-secondaire">
                        {texte.police === "grande" && "Grandes lettres (5 × 7). "}
                        {texte.police === "petite" && "Petites lettres (3 × 5), sur deux lignes au plus. "}
                        {texte.police === "trop-long" ? "Trop long pour une seule image : faites-le défiler." : "Cliquez sur la grille pour le placer, ou posez-le au centre."}
                      </p>
                      {texte.police !== "trop-long" && texte.pts.length > 0 && (
                        <div className="flex items-center gap-3">
                          <span className="boitier block rounded-md p-1"><Vignette t={poser(VIDE, texte.pts, true)} taille={64} /></span>
                          <button className="btn-principal h-10 flex-1 text-[14px]" onClick={() => modifierImage((t) => poser(t, symetriser(texte.pts, symetrie), true))}>
                            Poser au centre
                          </button>
                        </div>
                      )}
                      <button className="btn-secondaire h-10 w-full text-[14px]" onClick={faireDefiler} disabled={!texteOutil.trim()}>Faire défiler ce texte</button>
                    </div>
                  )}
                  {outil === "tampon" && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-4 gap-1.5">
                        {Object.entries(TAMPONS).map(([id, tp]) => (
                          <button key={id} onClick={() => setTampon(id)} title={tp.nom} aria-label={tp.nom} aria-pressed={tampon === id}
                            className={`rounded-lg p-1 ${tampon === id ? "ring-2 ring-emeraude-600" : "hover:bg-surface-2"}`}>
                            <span className="boitier block rounded-md p-1"><Vignette t={vignetteTampon(id)} taille={48} /></span>
                          </button>
                        ))}
                      </div>
                      <button className="btn-principal h-10 w-full text-[14px]" onClick={() => modifierImage((t) => poser(t, symetriser(pointsTampon(tampon, 8, 8), symetrie), true))}>
                        Poser « {TAMPONS[tampon].nom} » au centre
                      </button>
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
                  <p className="mt-1.5 text-[13px] text-secondaire">Ce que vous dessinez est reproduit en miroir.</p>
                  {symetrie !== "aucune" && (
                    <button className={`${btnPanneau} mt-2 w-full`}
                      onClick={() => modifierImage((t) => poser(t, symetriser(t.flatMap((l, y) => [...l].flatMap((c, x) => (c === "#" ? [[x, y] as Point] : []))), symetrie), true))}>
                      Rendre l&apos;image symétrique maintenant
                    </button>
                  )}
                  <label className="mt-3 flex items-center gap-2">
                    <input type="checkbox" checked={pelure} onChange={(e) => setPelure(e.target.checked)} className="accent-emeraude-600" />
                    <Layers size={15} /> Voir les images voisines
                    <span className="ml-auto flex items-center gap-1.5 text-[12px] text-secondaire">
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1f6b4a]" />avant
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1b4a64]" />après
                    </span>
                  </label>
                </section>

                <section>
                  <p className={titreBloc}>Transformer l&apos;image {k + 1}</p>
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
                      { nom: "Tout effacer", i: SquareDashed, f: () => VIDE },
                    ].map(({ nom, i: I, f }) => (
                      <button key={nom} className={btnPanneau} title={nom} aria-label={nom} onClick={() => modifierImage(f)}><I size={16} /></button>
                    ))}
                  </div>
                </section>

                <section>
                  <p className={titreBloc}>Image depuis un fichier</p>
                  <label className={`${btnPanneau} w-full cursor-pointer`}>
                    <ImageUp size={16} /> {photo ? photo.nom.slice(0, 28) : "Choisir une image (PNG, JPEG…)"}
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) chargerPhoto(f); e.target.value = ""; }} />
                  </label>
                  {photo && tramePhoto && (
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center gap-3">
                        <span className="boitier block rounded-md p-1"><Vignette t={tramePhoto} taille={72} /></span>
                        <div className="flex-1 space-y-2 text-[13px]">
                          <label className="block">
                            <span className="text-secondaire">Seuil de lumière</span>
                            <input type="range" min={10} max={245} value={photo.seuil} onChange={(e) => setPhoto({ ...photo, seuil: Number(e.target.value) })} className="w-full accent-emeraude-600" />
                          </label>
                          <label className="flex items-center gap-2"><input type="checkbox" checked={photo.inverse} onChange={(e) => setPhoto({ ...photo, inverse: e.target.checked })} className="accent-emeraude-600" /> Inverser</label>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button className="btn-principal h-9 text-[13px]" onClick={() => modifierImage(() => tramePhoto)}>Remplacer l&apos;image</button>
                        <button className="btn-secondaire h-9 text-[13px]" onClick={() => inserer([tramePhoto])}>Nouvelle image</button>
                      </div>
                    </div>
                  )}
                </section>
              </>
            )}

            {onglet === "effets" && (
              <>
                <section>
                  <p className={titreBloc}>Aperçu à partir de l&apos;image {kEffet + 1}</p>
                  <div className="boitier p-3">
                    {suiteEffet.length ? (
                      <CroixLed key={effet + nbEffet} trames={suiteEffet} dureeMs={dureeMs} taille="auto" />
                    ) : (
                      <div className="flex aspect-square items-center justify-center p-6 text-center text-[14px] text-white/70">
                        L&apos;image {kEffet + 1} est vide. Dessinez quelque chose (ou posez un tampon), puis choisissez un effet.
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-[13px] text-secondaire">{defEffet.description}</p>
                </section>
                <section>
                  <p className={titreBloc}>Effet</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {EFFETS.map((ef) => (
                      <button key={ef.id} onClick={() => setEffet(ef.id)} title={ef.description}
                        className={`rounded-lg border px-3 py-2 text-left text-[13px] font-semibold transition ${effet === ef.id ? "border-emeraude-600 bg-emeraude-50 text-teinte-texte" : "border-bordure hover:bg-surface-2"}`}>
                        {ef.nom}
                      </button>
                    ))}
                  </div>
                  {defEffet.images && (
                    <label className="mt-4 block">
                      <span className="flex justify-between text-[13px] text-secondaire">
                        <span>Durée de l&apos;effet</span>
                        <span className="tabular-nums">{nbEffet} images · {((nbEffet * dureeMs) / 1000).toFixed(1).replace(".", ",")} s</span>
                      </span>
                      <input type="range" min={4} max={64} value={nbEffet} onChange={(e) => setNbEffet(Number(e.target.value))} className="w-full accent-emeraude-600" />
                    </label>
                  )}
                  <button onClick={appliquerEffet} disabled={!suiteEffet.length} className="btn-principal mt-3 h-11 w-full text-[14px]">
                    <Wand2 size={16} /> Ajouter à l&apos;animation et lire
                  </button>
                  <p className="mt-1.5 text-[13px] text-secondaire">Les images sont insérées après l&apos;image {kEffet + 1}.</p>
                </section>
              </>
            )}

            {onglet === "animation" && (
              <>
                <section>
                  <p className={titreBloc}>Aperçu de l&apos;animation</p>
                  <div className="boitier p-3"><CroixLed trames={trames} dureeMs={dureeMs} taille="auto" /></div>
                  <ChoixCouleur className="mt-3" />
                  <p className="mt-2 tabular-nums text-[13px] text-secondaire">{trames.length} images × {dureeMs} ms = {duree} s, en boucle</p>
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
                  <p className="mt-2 text-[13px] text-secondaire">{maxTrames} images au plus à cette vitesse.</p>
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
                  <p className={titreBloc}>Raccourcis clavier</p>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                    {[["B E L R O G T S", "outils"], ["← →", "image précédente / suivante"], ["Espace", "lecture"], ["N", "nouvelle image"],
                      ["Ctrl D", "dupliquer"], ["Suppr", "retirer l'image"], ["Ctrl Z / Y", "annuler / rétablir"], ["Ctrl S", "enregistrer"]].map(([a, b]) => (
                      <div key={a} className="contents"><dt className="font-medium text-secondaire">{a}</dt><dd>{b}</dd></div>
                    ))}
                  </dl>
                </section>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* telephone et tablette : acces aux panneaux */}
      <nav className="grid shrink-0 grid-cols-4 md:grid-cols-3 border-t border-bordure bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Panneaux du Studio">
        {([
          ["images", "Images", GalleryVertical],
          ["dessin", "Réglages", SlidersHorizontal],
          ["effets", "Effets", Sparkles],
          ["animation", "Animation", Clapperboard],
        ] as const).map(([id, nom, I]) => {
          const ouvert = id === "images" ? panneau === "images" : panneau === "proprietes" && onglet === id;
          return (
            <button key={id} aria-pressed={ouvert}
              className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[12px] font-medium ${id === "images" ? "md:hidden" : ""} ${ouvert ? "text-teinte-texte" : "text-secondaire"}`}
              onClick={() => {
                if (id === "images") setPanneau(ouvert ? null : "images");
                else if (ouvert) setPanneau(null);
                else { setOnglet(id); setPanneau("proprietes"); }
              }}>
              <I size={19} /> {nom}{id === "images" && <span className="sr-only"> ({trames.length})</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

// vignettes des tampons : calculées une fois
const cacheTampons = new Map<string, Trame>();
function vignetteTampon(id: string): Trame {
  if (!cacheTampons.has(id)) cacheTampons.set(id, poser(VIDE, pointsTampon(id, 8, 8), true));
  return cacheTampons.get(id)!;
}
