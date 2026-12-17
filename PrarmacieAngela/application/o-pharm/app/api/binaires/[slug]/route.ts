/**
 * GET /api/binaires/<slug> : genere les 4 .BIN de l'animation pour le montage de la pharmacie,
 * les renvoie dans un zip (avec la notice de chargement) et enregistre la generation (historique).
 * Controles : connexion, droits (RG1), compatibilite materielle (RG2 / BF16).
 */
import { utilisateurCourant } from "@/lib/auth";
import { aLeDroit, trouverAnimation } from "@/lib/catalogue";
import { estMontage, genererBinaires, notice, validerAnimation } from "@/lib/croix";
import { creerZip } from "@/lib/zip";
import { db } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const u = await utilisateurCourant();
  if (!u) return Response.json({ erreur: "Veuillez vous connecter." }, { status: 401 });
  if (!u.pharmacie_id) return Response.json({ erreur: "Ce compte n'est rattaché à aucune pharmacie." }, { status: 403 });

  const { slug } = await params;
  const a = trouverAnimation(slug, u.pharmacie_id);
  if (!a) return Response.json({ erreur: "Animation introuvable." }, { status: 404 });

  const droit = aLeDroit(u, a);
  if (!droit.ok) return Response.json({ erreur: droit.raison }, { status: 403 });

  const montage = estMontage(u.montage) ? u.montage : "un-compteur";
  const erreurs = validerAnimation(a.trames, montage, a.duree_image_ms);
  if (erreurs.length) return Response.json({ erreur: erreurs.join(" ") }, { status: 422 });

  const bins = genererBinaires(a.trames, montage, a.duree_image_ms);
  const zip = creerZip([
    ...Object.entries(bins).map(([nom, contenu]) => ({ nom, contenu })),
    { nom: "LISEZMOI.txt", contenu: new TextEncoder().encode(notice(a.titre, a.trames.length, montage, a.duree_image_ms)) },
  ]);

  const gen = db
    .prepare(
      "INSERT INTO generations (pharmacie_id, utilisateur_id, animation_id, montage, nb_trames) VALUES (?, ?, ?, ?, ?)",
    )
    .run(u.pharmacie_id, u.id, a.id, montage, a.trames.length);
  db.prepare("UPDATE animations SET popularite = popularite + 1 WHERE id = ?").run(a.id);

  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="o-pharm_${a.slug}_${montage}.zip"`,
      "X-Generation-Id": String(gen.lastInsertRowid),
      "Cache-Control": "no-store",
    },
  });
}
