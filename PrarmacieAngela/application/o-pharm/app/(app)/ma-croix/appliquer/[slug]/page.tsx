import { redirect } from "next/navigation";

/** Ancienne page d'envoi : l'envoi vers Proteus se fait maintenant sur la fiche de l'animation. */
export default async function Appliquer({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/catalogue/${slug}#proteus`);
}
