// Couronne de l'Avent : quatre bougies (la troisième rose, Gaudete), allumées au fil
// des dimanches.
const SUNDAYS = ["2026-11-29", "2026-12-06", "2026-12-13", "2026-12-20"];

export const litCandles = (today: string) => SUNDAYS.filter((s) => s <= today).length;

export default function AdventWreath({ lit }: { lit: number }) {
  return (
    <svg viewBox="0 0 220 120" className="h-24 w-auto wide:h-32" role="img" aria-label={`Couronne de l’Avent, ${lit} bougie${lit > 1 ? "s" : ""} allumée${lit > 1 ? "s" : ""}`}>
      <ellipse cx="110" cy="104" rx="100" ry="13" fill="#2f6b4f" />
      <ellipse cx="110" cy="101" rx="88" ry="8" fill="#3f8a64" />
      {[38, 84, 136, 182].map((x, i) => {
        const on = i < lit;
        const wax = i === 2 ? "var(--color-advent-rose)" : "var(--color-advent-soft)";
        return (
          <g key={x}>
            <rect x={x - 9} y={46} width={18} height={54} rx={3} fill={wax} />
            <rect x={x - 9} y={46} width={6} height={54} rx={3} fill="#ffffff" opacity={0.12} />
            <line x1={x} y1={46} x2={x} y2={39} stroke="#2a1a3d" strokeWidth={2} strokeLinecap="round" />
            {on && (
              <g>
                <ellipse cx={x} cy={26} rx={13} ry={16} fill="var(--color-advent-gold)" opacity={0.25} />
                <path d={`M${x} 14 C ${x + 8} 24, ${x + 7} 36, ${x} 38 C ${x - 7} 36, ${x - 8} 24, ${x} 14 Z`} fill="var(--color-advent-gold)" />
                <path d={`M${x} 24 C ${x + 3} 29, ${x + 3} 35, ${x} 36 C ${x - 3} 35, ${x - 3} 29, ${x} 24 Z`} fill="#fff6dc" />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
