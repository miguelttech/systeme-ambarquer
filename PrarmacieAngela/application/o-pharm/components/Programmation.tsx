"use client";
/** Formulaire d'ajout de creneau et assembleur de sequence (montage 2 compteurs). */
import { useActionState, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Download, Plus, X } from "lucide-react";
import { ajouterCreneau, type Etat } from "@/app/actions/gestion";
import { CroixLed } from "@/components/CroixLed";

type Option = { slug: string; titre: string; nb: number; dureeMs: number };
const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function FormulaireCreneau({ animations }: { animations: Option[] }) {
  const [etat, action, enCours] = useActionState<Etat, FormData>(ajouterCreneau, undefined);
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <label className="etiquette" htmlFor="animation">Animation</label>
        <select className="champ" id="animation" name="animation" required defaultValue="">
          <option value="" disabled>Choisir…</option>
          {animations.map((a) => (
            <option key={a.slug} value={a.slug}>{a.titre}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="etiquette" htmlFor="debut">De</label>
        <input className="champ font-mono" id="debut" name="debut" type="time" defaultValue="08:00" required />
      </div>
      <div>
        <label className="etiquette" htmlFor="fin">À</label>
        <input className="champ font-mono" id="fin" name="fin" type="time" defaultValue="12:00" required />
      </div>
      <fieldset className="md:col-span-2">
        <legend className="etiquette">Jours</legend>
        <div className="flex flex-wrap gap-2">
          {JOURS.map((j, i) => (
            <label key={j} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-bordure px-3 has-[:checked]:border-emeraude-600 has-[:checked]:bg-emeraude-50">
              <input type="checkbox" name="jours" value={i + 1} defaultChecked className="accent-emeraude-600" />
              {j}
            </label>
          ))}
        </div>
      </fieldset>
      {etat?.erreur && <p className="text-[14px] font-medium text-erreur md:col-span-2">{etat.erreur}</p>}
      {etat?.ok && <p className="text-[14px] font-medium text-teinte-texte md:col-span-2">{etat.ok}</p>}
      <button className="btn-principal md:col-span-2 md:w-fit" disabled={enCours}>
        <Plus size={18} /> Ajouter le créneau
      </button>
    </form>
  );
}

export function Sequence({ animations, trames, actif, capaciteMs, imagesFluides }: {
  animations: Option[];
  trames: Record<string, string[][]>;
  actif: boolean;
  capaciteMs: number;
  imagesFluides: boolean; // le montage accepte les images de 32 ms (27C512)
}) {
  const [liste, setListe] = useState<string[]>([]);
  const [choix, setChoix] = useState("");
  const proposees = imagesFluides ? animations : animations.filter((a) => a.dureeMs === 256);
  const infos = (slug: string) => animations.find((a) => a.slug === slug);
  const total = liste.reduce((s, x) => s + (infos(x)?.nb ?? 0), 0);
  const totalMs = liste.reduce((s, x) => s + (infos(x)?.nb ?? 0) * (infos(x)?.dureeMs ?? 256), 0);
  // apercu : tout est ramene a la plus petite duree d'image (une image de 256 ms = 8 images de 32 ms)
  const pas = Math.min(256, ...liste.map((x) => infos(x)?.dureeMs ?? 256));
  const apercu = useMemo(
    () => liste.flatMap((s) => (trames[s] ?? []).flatMap((t) => Array(Math.max(1, (infos(s)?.dureeMs ?? 256) / pas)).fill(t))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [liste, trames, pas],
  );
  const trop = totalMs > capaciteMs;
  const deplacer = (i: number, d: number) =>
    setListe((l) => {
      const c = [...l];
      const j = i + d;
      if (j < 0 || j >= c.length) return c;
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
      <div className="space-y-4">
        <div className="flex gap-2">
          <select className="champ" value={choix} onChange={(e) => setChoix(e.target.value)} aria-label="Animation à ajouter">
            <option value="">Ajouter une animation…</option>
            {proposees.map((a) => (
              <option key={a.slug} value={a.slug}>{a.titre} ({((a.nb * a.dureeMs) / 1000).toFixed(1).replace(".", ",")} s)</option>
            ))}
          </select>
          <button type="button" className="btn-secondaire shrink-0" disabled={!choix} onClick={() => { setListe((l) => [...l, choix]); setChoix(""); }}>
            <Plus size={18} /> Ajouter
          </button>
        </div>
        {liste.length === 0 ? (
          <p className="text-secondaire">Ajoutez des animations : elles s&apos;enchaîneront dans cet ordre, puis la séquence recommencera.</p>
        ) : (
          <ol className="space-y-2">
            {liste.map((s, i) => {
              const a = animations.find((x) => x.slug === s)!;
              return (
                <li key={`${s}-${i}`} className="flex items-center gap-2 rounded-xl border border-bordure px-3 py-2">
                  <span className="w-6 font-mono text-[13px] text-secondaire">{i + 1}.</span>
                  <span className="flex-1 font-medium">{a.titre}</span>
                  <span className="font-mono text-[13px] text-secondaire">{((a.nb * a.dureeMs) / 1000).toFixed(1).replace(".", ",")} s</span>
                  <button type="button" aria-label="Monter" className="p-2" onClick={() => deplacer(i, -1)}><ArrowUp size={16} /></button>
                  <button type="button" aria-label="Descendre" className="p-2" onClick={() => deplacer(i, 1)}><ArrowDown size={16} /></button>
                  <button type="button" aria-label="Retirer" className="p-2 text-erreur" onClick={() => setListe((l) => l.filter((_, k) => k !== i))}><X size={16} /></button>
                </li>
              );
            })}
          </ol>
        )}
        <p className={`font-mono text-[14px] ${trop ? "text-erreur" : "text-secondaire"}`}>
          {total} images · {(totalMs / 1000).toFixed(1).replace(".", ",")} s / {(capaciteMs / 1000).toFixed(1).replace(".", ",")} s {trop && "— trop long pour le montage"}
        </p>
        {actif ? (
          <a
            className={`btn-principal w-fit ${!liste.length || trop ? "pointer-events-none opacity-50" : ""}`}
            href={`/api/sequence?slugs=${liste.join(",")}`}
            aria-disabled={!liste.length || trop}
          >
            <Download size={18} /> Télécharger les 4 .BIN de la séquence
          </a>
        ) : (
          <p className="rounded-xl bg-surface-2 p-3 text-[14px]">
            Les séquences demandent le montage à <b>deux compteurs</b>. Changez de montage dans « Ma croix ».
          </p>
        )}
      </div>
      <div className="rounded-3xl bg-nuit-900 p-4 self-start">
        {apercu.length ? <CroixLed key={liste.join(",")} trames={apercu} dureeMs={pas} taille={200} /> : <div className="grid h-[200px] w-[200px] place-items-center text-[13px] text-led/60">Aperçu</div>}
      </div>
    </div>
  );
}
