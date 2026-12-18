/**
 * GET /api/binaires/<slug> : genere les 4 .BIN de l'animation pour le montage de la pharmacie,
 * les renvoie dans un zip (avec la notice de chargement) et enregistre la generation (historique).
 */
import { utilisateurCourant } from "@/lib/auth";
import { notice } from "@/lib/croix";
import { creerZip } from "@/lib/zip";
import { enregistrerGenerations, preparer } from "@/lib/preparation";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const u = await utilisateurCourant();
  const { slug } = await params;
  const p = await preparer(u, [slug]);
  if (!p.ok) return Response.json({ erreur: p.erreur }, { status: p.statut });
  const a = p.animations[0];
  const zip = creerZip([
    ...Object.entries(p.bins).map(([nom, contenu]) => ({ nom, contenu })),
    { nom: "LISEZMOI.txt", contenu: new TextEncoder().encode(notice(a.titre, p.nbImages, p.montage, p.dureeMin)) },
  ]);
  const id = await enregistrerGenerations(u!, p, "zip");
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="o-pharm_${a.slug}_${p.montage}.zip"`,
      "X-Generation-Id": String(id),
      "Cache-Control": "no-store",
    },
  });
}
