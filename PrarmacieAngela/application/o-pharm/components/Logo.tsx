/** Logo Pharmacie Angela : un anneau qui encadre une croix de 9 points LED. */
const PAS = 4.2;
// 9 points : centre, 4 voisins directs, 4 extremites des bras
const POINTS = [
  [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0],
  [0, -2], [0, 2], [-2, 0], [2, 0],
];

export function Logo({ taille = 32, texte = true, clair = false }: { taille?: number; texte?: boolean; clair?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={taille} height={taille} viewBox="0 0 32 32" aria-hidden>
        <circle cx="16" cy="16" r="14" fill="none" stroke="#0B8A5F" strokeWidth="2.6" />
        {POINTS.map(([dx, dy]) => (
          <circle key={`${dx},${dy}`} cx={16 + dx * PAS} cy={16 + dy * PAS} r="1.8" fill="#0B8A5F" />
        ))}
      </svg>
      {texte && (
        <span className={`font-titre text-[20px] font-semibold tracking-tight ${clair ? "text-white" : "text-texte"}`}>
          Pharmacie Angela
        </span>
      )}
    </span>
  );
}
