"use client";
/**
 * Studio : dessin LED par LED sur la grille 16x16, images successives, vitesse, message défilant.
 * Les images sont des tableaux de 16 chaînes de 16 caractères ('#' allumée, '.' éteinte),
 * exactement le format que lib/croix.ts transforme en .BIN.
 */
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Contrast, Copy, Eraser, FlipHorizontal2, Layers, Pause, Pencil, Play,
  Plus, Save, SquareDashed, Trash2, Type,
} from "lucide-react";
import { CroixLed } from "./CroixLed";
import { messageDefilant } from "@/lib/police";
import { enregistrerCreation, supprimerCreation } from "@/app/actions/studio";

type Trame = string[];
const VIDE: Trame = Array(16).fill(".".repeat(16));
const VITESSES: Record<number, string> = { 256: "4 img/s", 128: "8 img/s", 64: "16 img/s", 32: "31 img/s" };

const allumee = (t: Trame, x: number, y: number) => t[y][x] === "#";
const avecLed = (t: Trame, x: number, y: number, on: boolean): Trame =>
  t.map((l, j) => (j === y ? l.slice(0, x) + (on ? "#" : ".") + l.slice(x + 1) : l));
const decaler = (t: Trame, dx: number, dy: number): Trame =>
  t.map((_, y) => Array.from({ length: 16 }, (_, x) => t[(y - dy + 16) % 16][(x - dx + 16) % 16]).join(""));

export type InitialStudio = {
  slug?: string; // absent : nouvelle animation (éventuellement copiée d'une autre)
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
  capaciteMs: number | null; // null : pas de limite de montage (administration)
  maxStudio: number;
  durees: number[]; // vitesses que le montage sait afficher
  categories: { id: string; nom: string }[];
  formules: { id: string; nom: string }[];
  initial?: InitialStudio;
  supprimable: boolean;
};

export function Studio({ admin, nomMontage, capaciteMs, maxStudio, durees, categories, formules, initial, supprimable }: Props) {
  const router = useRouter();
  const [titre, setTitre] = useState(initial?.titre ?? "");
  const [trames, setTrames] = useState<Trame[]>(initial?.trames ?? [VIDE]);
  const [dureeMs, setDureeMs] = useState(initial && durees.includes(initial.dureeMs) ? initial.dureeMs : durees[0]);
  const [categorie, setCategorie] = useState(initial?.categorie ?? "effets");
  const [formule, setFormule] = useState(initial?.formule ?? "gratuite");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [k, setK] = useState(0);
  const [outil, setOutil] = useState<"crayon" | "gomme">("crayon");
  const [calque, setCalque] = useState(true);
  const [lecture, setLecture] = useState(false);
  const [texte, setTexte] = useState("");
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();
  const peinture = useRef<boolean | null>(null); // valeur posée pendant le glisser
  const pellicule = useRef<HTMLDivElement>(null);

  const maxTrames = Math.min(maxStudio, capaciteMs === null ? maxStudio : Math.floor(capaciteMs / dureeMs));
  const courante = trames[k] ?? VIDE;
  const precedente = k > 0 ? trames[k - 1] : null;

  useEffect(() => {
    const fin = () => (peinture.current = null);
    window.addEventListener("pointerup", fin);
    return () => window.removeEventListener("pointerup", fin);
  }, []);

  // garde l'image courante visible dans la pellicule
  useEffect(() => {
    pellicule.current?.querySelector(`[data-image="${k}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [k]);

  const modifier = (f: (t: Trame) => Trame) => setTrames((ts) => ts.map((t, i) => (i === k ? f(t) : t)));
  const poser = (x: number, y: number, debut: boolean) => {
    if (debut) peinture.current = outil === "gomme" ? false : !allumee(courante, x, y);
    if (peinture.current === null) return;
    const v = peinture.current;
    modifier((t) => (allumee(t, x, y) === v ? t : avecLed(t, x, y, v)));
  };

  const ajouter = (copie: boolean) => {
    if (trames.length >= maxTrames)
      return setMessage({ type: "erreur", texte: `À cette vitesse, votre montage accepte au plus ${maxTrames} images.` });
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
    if (t.length > maxTrames)
      return setMessage({ type: "erreur", texte: `Texte trop long pour ${maxTrames} images : raccourcissez-le ou ralentissez.` });
    setTrames(t);
    setK(0);
    setLecture(true);
    if (!titre) setTitre(texte.slice(0, 60));
    setMessage({ type: "ok", texte: `${t.length} images générées, ${pas} colonne${pas > 1 ? "s" : ""} de décalage par image.` });
  };

  const enregistrer = () =>
    demarrer(async () => {
      if (trames.length > maxTrames)
        return setMessage({ type: "erreur", texte: `${trames.length} images : c'est trop pour cette vitesse (${maxTrames} au plus).` });
      const r = await enregistrerCreation({ slug: initial?.slug, titre, trames, dureeImageMs: dureeMs, categorie, formule, description });
      if (!r.ok) return setMessage({ type: "erreur", texte: r.erreur });
      router.push(`/catalogue/${r.slug}`);
    });
  const effacer = () => {
    if (!initial?.slug || !confirm(`Supprimer « ${initial.titre} » ? Cette action est définitive.`)) return;
    demarrer(async () => {
      const r = await supprimerCreation(initial.slug!);
      if (!r.ok) return setMessage({ type: "erreur", texte: r.erreur });
      router.push(admin ? "/admin" : "/catalogue?categorie=creations");
    });
  };

  const allumees = courante.join("").split("#").length - 1;
  const duree = ((trames.length * dureeMs) / 1000).toFixed(1).replace(".", ",");
  const btnOutil = (actif: boolean) =>
    `flex h-10 items-center gap-2 rounded-lg px-3 text-[14px] font-medium transition ${
      actif ? "bg-led text-nuit-900" : "text-white/80 hover:bg-white/10"
    }`;
  const btnIcone = "flex h-10 w-10 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 disabled:opacity-30";
  const btnPellicule = "flex h-10 items-center gap-1.5 rounded-lg border border-bordure px-3 text-[14px] font-medium hover:bg-surface-2 disabled:opacity-40";

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="surtitre">{admin ? "Catalogue · toutes les pharmacies" : `Studio · ${nomMontage}`}</p>
          <h1 className="titre-page mt-2">
            {initial?.slug ? (admin ? "Modifier l'animation" : "Modifier ma création") : admin ? "Ajouter au catalogue" : "Créer une animation"}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {initial?.slug && supprimable && (
            <button onClick={effacer} disabled={enCours} className="btn-secondaire text-erreur">
              <Trash2 size={18} /> Supprimer
            </button>
          )}
          <button onClick={enregistrer} disabled={enCours} className="btn-principal">
            <Save size={18} /> {enCours ? "Enregistrement…" : admin && !initial?.slug ? "Publier dans le catalogue" : "Enregistrer"}
          </button>
        </div>
      </header>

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

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* ------------------------------------------------------------ éditeur */}
        <section className="boitier p-3 sm:p-5" aria-label="Éditeur LED">
          <div className="mb-4 flex flex-wrap items-center gap-1">
            <button className={btnOutil(outil === "crayon")} onClick={() => setOutil("crayon")}><Pencil size={17} /> Crayon</button>
            <button className={btnOutil(outil === "gomme")} onClick={() => setOutil("gomme")}><Eraser size={17} /> Gomme</button>
            <span className="mx-2 h-6 w-px bg-white/15" />
            <button className={btnIcone} title="Décaler à gauche" aria-label="Décaler à gauche" onClick={() => modifier((t) => decaler(t, -1, 0))}><ArrowLeft size={18} /></button>
            <button className={btnIcone} title="Décaler à droite" aria-label="Décaler à droite" onClick={() => modifier((t) => decaler(t, 1, 0))}><ArrowRight size={18} /></button>
            <button className={btnIcone} title="Décaler vers le haut" aria-label="Décaler vers le haut" onClick={() => modifier((t) => decaler(t, 0, -1))}><ArrowUp size={18} /></button>
            <button className={btnIcone} title="Décaler vers le bas" aria-label="Décaler vers le bas" onClick={() => modifier((t) => decaler(t, 0, 1))}><ArrowDown size={18} /></button>
            <button className={btnIcone} title="Miroir gauche-droite" aria-label="Miroir gauche-droite" onClick={() => modifier((t) => t.map((l) => [...l].reverse().join("")))}><FlipHorizontal2 size={18} /></button>
            <button className={btnIcone} title="Négatif" aria-label="Négatif" onClick={() => modifier((t) => t.map((l) => [...l].map((c) => (c === "#" ? "." : "#")).join("")))}><Contrast size={18} /></button>
            <button className={btnIcone} title="Effacer l'image" aria-label="Effacer l'image" onClick={() => modifier(() => VIDE)}><SquareDashed size={18} /></button>
            <button className={`${btnOutil(calque)} ml-auto`} title="Voir l'image précédente en transparence" onClick={() => setCalque(!calque)}>
              <Layers size={17} /> Calque
            </button>
          </div>

          <div className="mx-auto w-full max-w-[640px]">
            <div
              className="grid aspect-square w-full touch-none select-none gap-[3px] sm:gap-1"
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
                        boxShadow: on ? "0 0 10px #3DF59A" : undefined,
                        // repère des 4 matrices 8×8
                        marginRight: x === 7 ? 2 : undefined,
                        marginBottom: y === 7 ? 2 : undefined,
                      }}
                    />
                  );
                }),
              )}
            </div>
          </div>
          <p className="plaque mt-4 text-center">
            Image {k + 1} / {trames.length} · {allumees} LED · cliquez ou glissez pour dessiner
          </p>
        </section>

        {/* ------------------------------------------------------------ réglages */}
        <aside className="space-y-8">
          <section>
            <div className="entete-section"><h2>Animation</h2></div>
            <div className="space-y-4">
              <div>
                <label className="etiquette" htmlFor="titre">Titre</label>
                <input id="titre" className="champ" value={titre} maxLength={60} onChange={(e) => setTitre(e.target.value)} placeholder="Ex. : Croix de garde" />
              </div>
              {admin && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="etiquette" htmlFor="categorie">Catégorie</label>
                      <select id="categorie" className="champ" value={categorie} onChange={(e) => setCategorie(e.target.value)}>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="etiquette" htmlFor="formule">Formule minimale</label>
                      <select id="formule" className="champ" value={formule} onChange={(e) => setFormule(e.target.value)}>
                        {formules.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="etiquette" htmlFor="description">Description</label>
                    <textarea id="description" className="champ h-24 py-3" maxLength={240} value={description} onChange={(e) => setDescription(e.target.value)} />
                  </div>
                </>
              )}
              <fieldset>
                <legend className="etiquette">Vitesse</legend>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1">
                  {[256, 128, 64, 32].map((d) => {
                    const possible = durees.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={!possible}
                        title={possible ? `${d} ms par image` : "Impossible avec votre montage (images de 256 ms seulement)"}
                        onClick={() => setDureeMs(d)}
                        className={`h-10 rounded-lg text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${
                          dureeMs === d ? "bg-surface text-teinte-texte shadow-[var(--ombre)]" : "text-secondaire hover:text-texte"
                        }`}
                      >
                        {VITESSES[d]}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 font-mono text-[12px] text-secondaire">
                  {trames.length} × {dureeMs} ms = {duree} s, en boucle · {maxTrames} images au plus
                </p>
              </fieldset>
            </div>
          </section>

          <section>
            <div className="entete-section">
              <h2>Aperçu</h2>
              <button onClick={() => setLecture(!lecture)} className="btn-secondaire h-9 px-3 text-[14px]">
                {lecture ? <Pause size={16} /> : <Play size={16} />} {lecture ? "Pause" : "Lire"}
              </button>
            </div>
            <div className="boitier p-4">
              <CroixLed trames={trames} dureeMs={dureeMs} taille="auto" lecture={lecture} trameFixe={lecture ? undefined : k} />
            </div>
          </section>

          <section>
            <div className="entete-section"><h2 className="flex items-center gap-2"><Type size={18} /> Message défilant</h2></div>
            <div className="flex gap-2">
              <input className="champ" value={texte} maxLength={80} onChange={(e) => setTexte(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && genererTexte()} placeholder="Ex. : PHARMACIE DE GARDE" aria-label="Texte à faire défiler" />
              <button onClick={genererTexte} className="btn-secondaire shrink-0">Générer</button>
            </div>
            <p className="mt-2 text-[13px] text-secondaire">Remplace les images actuelles. Lettres sans accents, chiffres, ponctuation simple.</p>
          </section>
        </aside>
      </div>

      {/* --------------------------------------------------------------- pellicule */}
      <section>
        <div className="entete-section">
          <h2>Images <span className="font-mono text-[14px] font-normal text-secondaire">{trames.length}</span></h2>
          <div className="flex flex-wrap gap-2">
            <button className={btnPellicule} title="Déplacer vers la gauche" aria-label="Déplacer l'image vers la gauche" disabled={k === 0} onClick={() => deplacer(-1)}><ArrowLeft size={16} /></button>
            <button className={btnPellicule} title="Déplacer vers la droite" aria-label="Déplacer l'image vers la droite" disabled={k === trames.length - 1} onClick={() => deplacer(1)}><ArrowRight size={16} /></button>
            <button className={btnPellicule} onClick={() => ajouter(false)}><Plus size={16} /> Nouvelle</button>
            <button className={btnPellicule} onClick={() => ajouter(true)}><Copy size={16} /> Dupliquer</button>
            <button className={`${btnPellicule} text-erreur`} onClick={supprimer}><Trash2 size={16} /> Retirer</button>
          </div>
        </div>
        <div ref={pellicule} className="flex gap-2 overflow-x-auto pb-3">
          {trames.map((t, i) => (
            <button
              key={i}
              data-image={i}
              onClick={() => {
                setK(i);
                setLecture(false);
              }}
              className={`shrink-0 rounded-xl p-1 transition ${i === k ? "bg-emeraude-600" : "hover:bg-surface-2"}`}
              aria-label={`Image ${i + 1}`}
              aria-current={i === k}
            >
              <div className="overflow-hidden rounded-lg">
                <CroixLed trames={[t]} taille={64} lecture={false} trameFixe={0} />
              </div>
              <span className={`mt-1 block text-center font-mono text-[11px] ${i === k ? "text-white" : "text-secondaire"}`}>{i + 1}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
