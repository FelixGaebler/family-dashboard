// Seasonal props on the shelf. Only tiny stepped animations (globals.css .flicker/.twinkle): software rendering.
import type { Season } from "@/lib/season";

// out-of-phase starts for neighbouring flames/bursts (classes in globals.css)
const PHASE = ["", "phase-1", "phase-2", "phase-3"];
const GREEN = [47, 107, 69], BROWN = [122, 90, 50];
const mix = (t: number) => `rgb(${GREEN.map((g, i) => Math.round(g + (BROWN[i] - g) * t)).join(",")})`;

function AdventWreath({ candles }: { candles: number }) {
  const xs = [40, 66, 94, 120];
  return (
    <svg viewBox="0 0 160 110" className="h-32 w-auto" role="img" aria-label={`Adventskranz mit ${candles} brennenden Kerzen`}>
      {xs.map((x, i) => (
        <g key={x}>
          <rect x={x - 6} y={i % 3 === 0 ? 42 : 36} width="12" height="46" rx="2" fill="#B23A3A" />
          {i < candles && (
            <g className={`flicker ${PHASE[i % 4]}`}>
              <path d={`M${x} ${i % 3 === 0 ? 22 : 16} C${x + 6} ${i % 3 === 0 ? 32 : 26} ${x + 4} ${i % 3 === 0 ? 40 : 34} ${x} ${i % 3 === 0 ? 40 : 34} C${x - 4} ${i % 3 === 0 ? 40 : 34} ${x - 6} ${i % 3 === 0 ? 32 : 26} ${x} ${i % 3 === 0 ? 22 : 16} Z`} fill="#F2B544" />
              <circle cx={x} cy={i % 3 === 0 ? 35 : 29} r="2.5" fill="#FFF3C4" />
            </g>
          )}
        </g>
      ))}
      <ellipse cx="80" cy="90" rx="72" ry="16" fill="#2F6B45" />
      <ellipse cx="80" cy="86" rx="60" ry="9" fill="#3E7D52" />
      {[22, 48, 80, 112, 138, 64, 98].map((x, i) => <circle key={x} cx={x} cy={i < 5 ? 94 : 84} r="4" fill="#C0392B" />)}
    </svg>
  );
}

function XmasTree({ brown }: { brown: number }) {
  const c = mix(brown);
  const lit = brown < 0.5; // fresh tree: baubles and star; withered: they are gone
  return (
    <svg viewBox="0 0 110 150" className="h-40 w-auto" role="img" aria-label={brown === 0 ? "Weihnachtsbaum" : "Nadelnder Weihnachtsbaum"}>
      <rect x="48" y="122" width="14" height="22" fill="#6B4A2E" />
      <path d="M55 40 L95 92 H15 Z" fill={c} />
      <path d="M55 62 L104 126 H6 Z" fill={c} />
      <path d="M55 16 L86 64 H24 Z" fill={c} />
      {lit && (
        <>
          <path d="M55 2 l4 9 10 1 -8 6 3 10 -9 -5 -9 5 3 -10 -8 -6 10 -1z" fill="#E0B04A" />
          {[[45, 55, "#C0392B"], [66, 78, "#E0B04A"], [38, 98, "#3B6FA8"], [72, 108, "#C0392B"], [56, 90, "#F1EBDF"]].map(([x, y, f]) => (
            <circle key={`${x}-${y}`} cx={x as number} cy={y as number} r="5" fill={f as string} />
          ))}
        </>
      )}
      {brown >= 0.5 && /* needles on the floor */ [12, 22, 34, 78, 88, 98, 28, 84].map((x, i) => (
        <path key={x} d={`M${x} ${146 - (i % 2) * 2} l${i % 2 ? 6 : -6} -2`} stroke={c} strokeWidth="2" strokeLinecap="round" />
      ))}
    </svg>
  );
}

function DiscoBall() {
  return (
    <svg viewBox="0 0 90 150" className="h-44 w-auto" role="img" aria-label="Diskokugel">
      <path d="M45 0 V48" stroke="#9AA79F" strokeWidth="2" />
      <clipPath id="ball"><circle cx="45" cy="80" r="32" /></clipPath>
      <circle cx="45" cy="80" r="32" fill="#8E9A94" />
      <g clipPath="url(#ball)" stroke="#5E716A" strokeWidth="1.5">
        {[56, 64, 72, 80, 88, 96, 104].map((y) => <path key={y} d={`M10 ${y} H80`} />)}
        {[19, 27, 35, 43, 51, 59, 67].map((x) => <path key={x} d={`M${x} 46 Q${45 + (x - 45) * 1.6} 80 ${x} 114`} fill="none" />)}
        {[[30, 64], [38, 56], [52, 72], [62, 88], [34, 96]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="7" height="7" fill="#F1EBDF" />)}
      </g>
      {[[10, 60], [80, 66], [14, 112], [78, 116]].map(([x, y], i) => (
        <path key={`${x}${y}`} className={`twinkle ${PHASE[i % 4]}`} d={`M${x} ${y - 6} V${y + 6} M${x - 6} ${y} H${x + 6}`} stroke="#E0B04A" strokeWidth="2" strokeLinecap="round" />
      ))}
    </svg>
  );
}

export function Fireworks({ className }: { className?: string }) {
  const bursts: [number, number, number, string][] = [[60, 60, 38, "#E0B04A"], [150, 40, 30, "#D9775F"], [215, 85, 26, "#6FB6A8"]];
  return (
    <svg viewBox="0 0 260 140" className={className} role="img" aria-label="Feuerwerk">
      {bursts.map(([cx, cy, r, col], b) => (
        <g key={cx} stroke={col} strokeWidth="2.5" strokeLinecap="round" className={`twinkle ${PHASE[b % 4]}`}>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * 2 * Math.PI;
            return <path key={i} d={`M${cx + Math.cos(a) * r * 0.35} ${cy + Math.sin(a) * r * 0.35} L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}`} />;
          })}
          {Array.from({ length: 12 }, (_, i) => {
            const a = ((i + 0.5) / 12) * 2 * Math.PI;
            return <circle key={`d${i}`} cx={cx + Math.cos(a) * r * 1.15} cy={cy + Math.sin(a) * r * 1.15} r="2" fill={col} stroke="none" />;
          })}
        </g>
      ))}
    </svg>
  );
}

function EasterNest() {
  const eggs: [number, number, string, string][] = [[42, 44, "#E8A0A8", "#F1EBDF"], [62, 40, "#9CC7E4", "#3B6FA8"], [82, 44, "#F2D06B", "#C0392B"], [102, 46, "#A8D5A2", "#2F6B45"]];
  return (
    <svg viewBox="0 0 145 80" className="h-28 w-auto" role="img" aria-label="Osternest mit bunten Eiern">
      {eggs.map(([x, y, fill, deco]) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx="11" ry="15" fill={fill} />
          <path d={`M${x - 10} ${y} Q${x - 5} ${y - 4} ${x} ${y} T${x + 10} ${y}`} stroke={deco} strokeWidth="2.5" fill="none" />
          <circle cx={x - 3} cy={y - 8} r="1.8" fill={deco} />
          <circle cx={x + 4} cy={y + 8} r="1.8" fill={deco} />
        </g>
      ))}
      <path d="M8 50 Q72 92 137 50 Q130 76 72 78 Q14 76 8 50 Z" fill="#9A7448" />
      {[20, 38, 56, 74, 92, 110, 126].map((x, i) => (
        <path key={x} d={`M${x} ${56 + (i % 2) * 6} q14 ${i % 2 ? -8 : 8} 26 0`} stroke="#C9A36C" strokeWidth="2" fill="none" />
      ))}
    </svg>
  );
}

/** The prop standing on the shelf (fireworks are placed separately, in the open space). */
export function Decor({ season }: { season: Season }) {
  switch (season?.kind) {
    case "advent":
      return <AdventWreath candles={season.candles} />;
    case "xmas":
      return <XmasTree brown={season.brown} />;
    case "silvester":
      return <DiscoBall />;
    case "easter":
      return <EasterNest />;
  }
  return null;
}
