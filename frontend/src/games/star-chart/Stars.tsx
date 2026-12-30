export const STAR: Record<string, string> = { red: "#e0483f", yellow: "#f0c22e", blue: "#4a7fe6", green: "#36ad63", white: "#f6f2e6", black: "#2a1015" };
export const ORDER = ["red", "yellow", "blue", "green", "white", "black"];

export const STAR_PATH = "M0 -1 L.235 -.324 L.951 -.309 L.38 .124 L.588 .809 L0 .4 L-.588 .809 L-.38 .124 L-.951 -.309 L-.235 -.324 Z";

export function StarShape({ colour, x = 0, y = 0, r = 1, glow }: { colour: string; x?: number; y?: number; r?: number; glow?: boolean }) {
  const black = colour === "black";
  return (
    <g transform={`translate(${x} ${y}) scale(${r})`}>
      {glow && <circle r="1.25" fill={black ? "#c41e3a" : STAR[colour]} opacity=".28" />}
      <path d={STAR_PATH} fill={STAR[colour]} stroke={black ? "#ff4d64" : "rgba(0,0,0,.35)"} strokeWidth={black ? 0.16 : 0.06} strokeLinejoin="round" />
    </g>
  );
}

export function Mini({ colour, size = 14, dim }: { colour: string; size?: number; dim?: boolean }) {
  return (
    <svg viewBox="-1.2 -1.2 2.4 2.4" width={size} height={size} className={`inline-block shrink-0 ${dim ? "opacity-25" : ""}`} aria-label={`${colour} star`}>
      <StarShape colour={colour} />
    </svg>
  );
}
