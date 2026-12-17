/**
 * GET /api/sequence?slugs=a,b,c : assemble plusieurs animations a la suite (montages a DEUX compteurs,
 * dans la limite de la memoire : 512 images de 256 ms en 27C64, 65,5 s en 27C512) et renvoie le zip des 4 .BIN + la notice. Memes controles que /api/binaires :
 * connexion, droits sur CHAQUE animation (RG1), compatibilite materielle (RG2).
 */
import { utilisateurCourant } from "@/lib/auth";
import { aLeDroit, trouverAnimation } from "@/lib/catalogue";
import { estMontage, genererSequence, notice, validerSequence, type Segment } from "@/lib/croix";
import { creerZip } from "@/lib/zip";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const u = await utilisateurCourant();
  if (!u) return Response.json({ erreur: "Veuillez vous connecter." }, { status: 401 });
  if (!u.pharmacie_id) return Response.json({ erreur: "Ce compte n'est rattaché à aucune pharmacie." }, { status: 403 });
  const montage = estMontage(u.montage) ? u.montage : "un-compteur";
  if (montage === "un-compteur")
    return Response.json({ erreur: "Les séquences demandent un montage à deux compteurs (page Ma croix)." }, { status: 422 });

  const slugs = (new URL(req.url).searchParams.get("slugs") ?? "").split(",").filter((s) => /^[a-z0-9-]{1,80}$/.test(s));
  if (slugs.length < 1 || slugs.length > 32) return Response.json({ erreur: "Choisissez de 1 à 32 animations." }, { status: 400 });

  const segments: Segment[] = [];
  const titres: string[] = [];
  for (const slug of slugs) {
    const a = trouverAnimation(slug, u.pharmacie_id);
    if (!a) return Response.json({ erreur: `Animation introuvable : ${slug}` }, { status: 404 });
    const d = aLeDroit(u, a);
    if (!d.ok) return Response.json({ erreur: `« ${a.titre} » : ${d.raison}` }, { status: 403 });
    segments.push({ trames: a.trames, dureeImageMs: a.duree_image_ms });
    titres.push(a.titre);
  }
  const erreurs = validerSequence(segments, montage);
  if (erreurs.length) return Response.json({ erreur: erreurs.join(" ") }, { status: 422 });

  const bins = genererSequence(segments, montage);
  const nb = segments.reduce((s, x) => s + x.trames.length, 0);
  const pas = Math.min(...segments.map((x) => x.dureeImageMs));
  const titre = `Sequence : ${titres.join(" > ")}`;
  const zip = creerZip([
    ...Object.entries(bins).map(([nom, contenu]) => ({ nom, contenu })),
    { nom: "LISEZMOI.txt", contenu: new TextEncoder().encode(notice(titre, nb, montage, pas)) },
  ]);
  // historique : une generation par animation de la sequence
  const ins = db.prepare(
    "INSERT INTO generations (pharmacie_id, utilisateur_id, animation_id, montage, nb_trames) VALUES (?, ?, ?, ?, ?)",
  );
  for (const slug of slugs) {
    const a = trouverAnimation(slug, u.pharmacie_id)!;
    ins.run(u.pharmacie_id, u.id, a.id, montage, a.trames.length);
  }
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="o-pharm_sequence_${slugs.length}_animations.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
