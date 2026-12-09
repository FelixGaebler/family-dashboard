// A house sparrow sitting on the shelf. Static SVG, three poses, no animation (software rendering).
export type Pose = "idle" | "talk" | "sleep";

export function Sparrow({ pose, className }: { pose: Pose; className?: string }) {
  // xMidYMax: drawing anchored to the bottom edge, so the feet stand on whatever is below (the shelf)
  return (
    <svg viewBox="0 0 130 100" preserveAspectRatio="xMidYMax meet" className={className} role="img" aria-label="Spatz">
      {/* tail */}
      <path d="M30 58 L4 50 L8 62 L30 68 Z" fill="#6E5236" />
      {/* legs */}
      <path d="M58 82 L56 99 M70 82 L72 99 M51 99 H60 M68 99 H77" stroke="#6B5A48" strokeWidth="3" strokeLinecap="round" />
      {/* body + belly */}
      <ellipse cx="60" cy="60" rx="35" ry="27" fill="#8B6B4A" />
      <ellipse cx="68" cy="68" rx="23" ry="17" fill="#E6D9C2" />
      {/* wing with light bar */}
      <path d="M32 52 C44 40 66 42 74 56 C64 66 44 68 32 52 Z" fill="#6E5236" />
      <path d="M40 54 C50 50 60 51 67 56" stroke="#D8BE92" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* head: chestnut nape, grey crown, white cheek, black bib */}
      <circle cx="88" cy="38" r="19" fill="#8B5A3C" />
      <path d="M72 32 C76 18 98 16 105 30 C96 26 82 26 72 32 Z" fill="#8E918C" />
      <ellipse cx="92" cy="43" rx="10" ry="8" fill="#F1EBDF" />
      <path d="M92 52 C97 52 101 55 100 60 C96 62 90 60 88 56 Z" fill="#2B2826" />
      {/* eye */}
      {pose === "sleep" ? (
        <path d="M89 35 Q93 38 97 35" stroke="#1E1C1A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="93" cy="35" r="3.2" fill="#1E1C1A" />
          <circle cx="94.2" cy="33.8" r="1" fill="#fff" />
        </>
      )}
      {/* beak */}
      {pose === "talk" ? (
        <>
          <path d="M104 36 L118 33 L105 40 Z" fill="#C99A2E" />
          <path d="M104 41 L116 45 L104 44 Z" fill="#A87F22" />
        </>
      ) : (
        <path d="M104 37 L117 40 L104 43 Z" fill="#C99A2E" />
      )}
    </svg>
  );
}
