// A Triad tile: shape × shape colour × background, each one of three.

export const SHAPE_NAMES = ["circle", "triangle", "square"];
export const COLOUR_NAMES = ["red", "blue", "yellow"];
export const BG_NAMES = ["light", "grey", "dark"];
const COLOURS = ["#c0392b", "#1f5fa8", "#e0a91b"];
const BGS = ["#f8f2e4", "#8d8a86", "#1c1512"];

export function Glyph({ tile, size = 96 }: { tile: number[]; size?: number }) {
  const [shape, colour, bg] = tile;
  const fill = COLOURS[colour];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="block" aria-label={`${COLOUR_NAMES[colour]} ${SHAPE_NAMES[shape]} on ${BG_NAMES[bg]}`}>
      <rect x="2" y="2" width="96" height="96" rx="14" fill={BGS[bg]} />
      <rect x="2" y="2" width="96" height="96" rx="14" fill="none" stroke="#000" strokeOpacity=".12" />
      {shape === 0 && <circle cx="50" cy="50" r="27" fill={fill} />}
      {shape === 1 && <path d="M50 20 L80 74 L20 74 Z" fill={fill} strokeLinejoin="round" stroke={fill} strokeWidth="4" />}
      {shape === 2 && <rect x="25" y="25" width="50" height="50" rx="4" fill={fill} />}
    </svg>
  );
}
