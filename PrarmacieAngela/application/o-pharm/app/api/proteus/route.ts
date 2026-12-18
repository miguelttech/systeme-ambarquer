/**
 * POST /api/proteus { slugs: [...], mode? } : publication d'une animation (ou d'une séquence) dans Proteus.
 * Mêmes contrôles que le téléchargement du zip (droits, montage, taille des EPROM).
 *
 * - mode absent : le serveur tourne sur le PC du projet (npm run dev) ; il écrit les 4 .BIN à côté du
 *   .pdsprj et relance la simulation.
 * - mode "agent" : version en ligne ; le serveur renvoie les 4 .BIN (base64), la page les remet à l'agent
 *   local (outils/agent_proteus.py) qui les écrit sur le PC de l'utilisateur.
 * - mode "confirmer" : l'agent a bien écrit les fichiers ; la publication est inscrite dans l'historique.
 */
import { revalidatePath } from "next/cache";
import { utilisateurCourant } from "@/lib/auth";
import { enregistrerGenerations, preparer } from "@/lib/preparation";
import { ecrireBinaires, relancerSimulation } from "@/lib/proteus";

export async function POST(req: Request) {
  const u = await utilisateurCourant();
  const corps = (await req.json().catch(() => ({}))) as { slugs?: unknown; mode?: unknown };
  const slugs = Array.isArray(corps.slugs) ? corps.slugs.map(String) : [];
  const p = await preparer(u, slugs);
  if (!p.ok) return Response.json({ erreur: p.erreur }, { status: p.statut });
  const tailleKo = Object.values(p.bins)[0].length / 1024;

  if (corps.mode === "agent") {
    const fichiers = Object.fromEntries(Object.entries(p.bins).map(([nom, b]) => [nom, Buffer.from(b).toString("base64")]));
    return Response.json({ ok: true, fichiers, tailleKo }, { headers: { "Cache-Control": "no-store" } });
  }
  if (corps.mode === "confirmer") {
    await enregistrerGenerations(u!, p, "proteus");
    revalidatePath("/", "layout");
    return Response.json({ ok: true });
  }

  const ecrit = ecrireBinaires(p.bins);
  if (!ecrit.ok) return Response.json({ erreur: ecrit.erreur }, { status: 409 });
  await enregistrerGenerations(u!, p, "proteus");
  const relance = await relancerSimulation();
  revalidatePath("/", "layout");
  return Response.json({ ok: true, fichiers: Object.keys(p.bins), tailleKo, ...relance });
}
