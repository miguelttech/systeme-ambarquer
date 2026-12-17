"use client";
/** Formulaire d'ajout de creneau et assembleur de sequence (montage 2 compteurs). */
import { useActionState, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { ajouterCreneau, type Etat } from "@/app/actions/gestion";
import { CroixLed } from "@/components/CroixLed";
import { Deploiement } from "@/components/Deploiement";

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
        <input className="champ tabular-nums" id="debut" name="debut" type="time" defaultValue="08:00" required />
      </div>
      <div>
        <label className="etiquette" htmlFor="fin">À</label>
        <input className="champ tabular-nums" id="fin" name="fin" type="time" defaultValue="12:00" required />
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

export function Sequence({ animations, actif, capaciteMs, imagesFluides, envoi }: {
  animations: Option[];
  actif: boolean;
  capaciteMs: number;
  imagesFluides: boolean; // le montage accepte les images courtes (27C512)
  envoi: Omit<React.ComponentProps<typeof Deploiement>, "slugs" | "controles" | "retour">;
}) {
  const [liste, setListe] = useState<string[]>([]);
  const [choix, setChoix] = useState("");
  const [trames, setTrames] = useState<Record<string, string[][]>>({}); // chargées à la demande
  const ajouter = async (slug: string) => {
    setListe((l) => [...l, slug]);
    setChoix("");
    if (trames[slug]) return;
    const r = await fetch(`/api/trames/${slug}`);
    if (r.ok) {
      const j = (await r.json()) as { trames: string[][] };
      setTrames((t) => ({ ...t, [slug]: j.trames }));
    }
  };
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
  const secondes = (ms: number) => (ms / 1000).toFixed(1).replace(".", ",") + " s";
  const deplacer = (i: number, d: number) =>
    setListe((l) => {
      const c = [...l];
      const j = i + d;
      if (j < 0 || j >= c.length) return c;
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  if (!actif)
    return (
      <p className="text-secondaire">
        Les séquences demandent un montage à <b className="text-texte">deux compteurs</b>.{" "}
        <a href="/ma-croix" className="lien">Changer de montage</a>
      </p>
    );

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <div className="space-y-4">
        <div className="flex gap-2">
          <select className="champ" value={choix} onChange={(e) => setChoix(e.target.value)} aria-label="Animation à ajouter">
            <option value="">Ajouter une animation…</option>
            {proposees.map((a) => (
              <option key={a.slug} value={a.slug}>{a.titre} ({secondes(a.nb * a.dureeMs)})</option>
            ))}
          </select>
          <button type="button" className="btn-secondaire shrink-0" disabled={!choix} onClick={() => ajouter(choix)}>
            <Plus size={18} /> Ajouter
          </button>
        </div>
        {liste.length === 0 ? (
          <p className="text-secondaire">Les animations s&apos;enchaînent dans l&apos;ordre de la liste, puis la séquence recommence.</p>
        ) : (
          <ol className="divide-y divide-bordure border-y border-bordure">
            {liste.map((s, i) => {
              const a = animations.find((x) => x.slug === s)!;
              return (
                <li key={`${s}-${i}`} className="flex items-center gap-2 py-2">
                  <span className="w-6 tabular-nums text-[13px] text-secondaire">{i + 1}</span>
                  <span className="flex-1 font-medium">{a.titre}</span>
                  <span className="tabular-nums text-[13px] text-secondaire">{secondes(a.nb * a.dureeMs)}</span>
                  <button type="button" aria-label="Monter" className="rounded-lg p-2 hover:bg-surface-2" onClick={() => deplacer(i, -1)}><ArrowUp size={16} /></button>
                  <button type="button" aria-label="Descendre" className="rounded-lg p-2 hover:bg-surface-2" onClick={() => deplacer(i, 1)}><ArrowDown size={16} /></button>
                  <button type="button" aria-label="Retirer" className="rounded-lg p-2 text-erreur hover:bg-erreur/10" onClick={() => setListe((l) => l.filter((_, k) => k !== i))}><X size={16} /></button>
                </li>
              );
            })}
          </ol>
        )}
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2">
            <div className={`h-full rounded-full ${trop ? "bg-erreur" : "bg-emeraude-600"}`} style={{ width: `${Math.min(100, (totalMs / capaciteMs) * 100)}%` }} />
          </div>
          <p className={`mt-2 tabular-nums text-[13px] ${trop ? "text-erreur" : "text-secondaire"}`}>
            {total} images · {secondes(totalMs)} sur {secondes(capaciteMs)} de mémoire{trop && " : trop long pour le montage"}
          </p>
        </div>
        <div className="pt-6">
          {liste.length > 0 && !trop ? (
            <Deploiement
              key={liste.join(",")}
              slugs={liste}
              controles={[{ titre: "Séquence", detail: `${liste.length} animation${liste.length > 1 ? "s" : ""} · ${secondes(totalMs)} en boucle` }]}
              {...envoi}
            />
          ) : (
            <p className="text-[14px] text-secondaire">Composez la séquence pour pouvoir la publier dans Proteus ou la télécharger.</p>
          )}
        </div>
      </div>
      <div className="boitier p-4 lg:sticky lg:top-24">
        {apercu.length ? (
          <CroixLed key={liste.join(",")} trames={apercu} dureeMs={pas} taille="auto" />
        ) : (
          <div className="grid aspect-square place-items-center plaque">Aperçu de la séquence</div>
        )}
      </div>
    </div>
  );
}
