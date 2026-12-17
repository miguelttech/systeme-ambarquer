import { notFound } from "next/navigation";
import { exigerUtilisateur } from "@/lib/auth";
import { trouverAnimation } from "@/lib/catalogue";
import { maxImages, MONTAGES, type Montage } from "@/lib/croix";
import { Studio } from "@/components/Studio";

/** Studio : nouvelle creation, ou modification d'une creation de la pharmacie (?creation=<slug>). */
export default async function PageStudio({ searchParams }: { searchParams: Promise<{ creation?: string }> }) {
  const u = await exigerUtilisateur(["gerant", "employe"]);
  const montage = (u.montage ?? "un-compteur") as Montage;
  const { creation } = await searchParams;
  let initial;
  if (creation) {
    const a = trouverAnimation(creation, u.pharmacie_id);
    if (!a || a.origine !== "creation") notFound();
    initial = { slug: a.slug, titre: a.titre, trames: a.trames };
  }
  return <Studio maxTrames={maxImages(montage)} nomMontage={MONTAGES[montage].nom} initial={initial} />;
}
