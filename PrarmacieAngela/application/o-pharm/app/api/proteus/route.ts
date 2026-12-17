/**
 * POST /api/proteus { slugs: [...] } : genere les 4 .BIN (une animation, ou une sequence), les ecrit dans le
 * dossier du projet Proteus et relance la simulation. Memes controles que le telechargement du zip.
 */
import { revalidatePath } from "next/cache";
import { utilisateurCourant } from "@/lib/auth";
import { enregistrerGenerations, preparer } from "@/lib/preparation";
import { ecrireBinaires, relancerSimulation } from "@/lib/proteus";

export async function POST(req: Request) {
  const u = await utilisateurCourant();
  const corps = (await req.json().catch(() => ({}))) as { slugs?: unknown };
  const slugs = Array.isArray(corps.slugs) ? corps.slugs.map(String) : [];
  const p = preparer(u, slugs);
  if (!p.ok) return Response.json({ erreur: p.erreur }, { status: p.statut });
  const ecrit = ecrireBinaires(p.bins);
  if (!ecrit.ok) return Response.json({ erreur: ecrit.erreur }, { status: 409 });
  enregistrerGenerations(u!, p, "proteus");
  const relance = await relancerSimulation();
  revalidatePath("/", "layout");
  return Response.json({
    ok: true,
    fichiers: Object.keys(p.bins),
    tailleKo: Object.values(p.bins)[0].length / 1024,
    ...relance,
  });
}
