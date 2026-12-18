/** GET /api/trames/<slug> : images d'une animation (aperçu de séquence), chargées à la demande. */
import { utilisateurCourant } from "@/lib/auth";
import { trouverAnimation } from "@/lib/catalogue";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const u = await utilisateurCourant();
  if (!u) return Response.json({ erreur: "Veuillez vous connecter." }, { status: 401 });
  const a = (await trouverAnimation((await params).slug, u.pharmacie_id));
  if (!a) return Response.json({ erreur: "Animation introuvable." }, { status: 404 });
  return Response.json({ trames: a.trames, dureeMs: a.duree_image_ms }, { headers: { "Cache-Control": "private, max-age=60" } });
}
