/**
 * GET /api/sequence?slugs=a,b,c : plusieurs animations a la suite dans un seul jeu de 4 .BIN (montages a deux
 * compteurs, dans la limite de la memoire), renvoyees dans un zip avec la notice.
 */
import { utilisateurCourant } from "@/lib/auth";
import { notice } from "@/lib/croix";
import { creerZip } from "@/lib/zip";
import { enregistrerGenerations, preparer } from "@/lib/preparation";

export async function GET(req: Request) {
  const u = await utilisateurCourant();
  const slugs = (new URL(req.url).searchParams.get("slugs") ?? "").split(",");
  const p = await preparer(u, slugs);
  if (!p.ok) return Response.json({ erreur: p.erreur }, { status: p.statut });
  const titre = `Sequence : ${p.animations.map((a) => a.titre).join(" > ")}`;
  const zip = creerZip([
    ...Object.entries(p.bins).map(([nom, contenu]) => ({ nom, contenu })),
    { nom: "LISEZMOI.txt", contenu: new TextEncoder().encode(notice(titre, p.nbImages, p.montage, p.dureeMin)) },
  ]);
  await enregistrerGenerations(u!, p, "zip");
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="o-pharm_sequence_${p.animations.length}_animations.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
