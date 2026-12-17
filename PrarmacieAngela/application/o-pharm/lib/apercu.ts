/**
 * Apercu allege pour les vignettes (cartes du catalogue, tableau d'administration) : une animation fluide de
 * 2 048 images (spectacle de 65 s) serait trop lourde a envoyer au navigateur pour chaque carte. On garde une
 * image sur k, affichee k fois plus longtemps : meme duree, mouvement un peu moins fluide.
 */
export function apercuLeger(trames: string[][], dureeMs: number, maxImages = 160): { trames: string[][]; dureeMs: number } {
  if (trames.length <= maxImages) return { trames, dureeMs };
  const k = Math.ceil(trames.length / maxImages);
  return { trames: trames.filter((_, i) => i % k === 0), dureeMs: dureeMs * k };
}
