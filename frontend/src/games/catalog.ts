// Everything the site says about each game. Mechanics live on the server
// (backend/app/games); player counts and options here must match it, which
// backend/tests/test_catalog.py checks against meta.json.

import meta from "./meta.json";

export type Kind = "main" | "death";

export type RuleSection = { title: string; body: string[] };

export type OptionInfo = {
  label: string;
  format?: (value: number | string | boolean) => string;
};

export type GameInfo = {
  id: string;
  name: string;
  kind: Kind;
  tagline: string;
  blurb: string;
  minutes: string;
  skills: string[];
  rules: RuleSection[];
  tips?: string[];
  options?: Record<string, OptionInfo>;
};

export type GameMeta = {
  id: string;
  minPlayers: number;
  maxPlayers: number;
  options: Record<string, { default: number | string | boolean; choices: (number | string | boolean)[] | null }>;
};

const seconds = (v: number | string | boolean) => (v === 0 ? "No timer" : `${v}s`);
const TURN: Record<string, OptionInfo> = { turn: { label: "Time per move", format: seconds } };

export const CATALOG: GameInfo[] = [
  {
    id: "monochrome",
    name: "Monochrome",
    kind: "death",
    tagline: "Nine hidden tiles. You only ever see the colour.",
    blurb:
      "Both players hold the tiles 0 to 8. Even tiles are black, odd tiles are white. Win more rounds than your rival, but neither of you ever sees a number, only colours and outcomes.",
    minutes: "5–10 min",
    skills: ["Deduction", "Bluffing"],
    rules: [
      {
        title: "The tiles",
        body: [
          "Each player has nine tiles numbered 0 to 8. The even tiles (0, 2, 4, 6, 8) are black; the odd tiles (1, 3, 5, 7) are white.",
          "A tile is used once. After nine rounds every tile has been played.",
        ],
      },
      {
        title: "A round",
        body: [
          "The leader plays a tile face down. The other player sees only its colour, then answers with a tile of their own.",
          "The higher tile wins the round and scores a point; equal tiles are a draw. The tiles are never revealed: you learn only the two colours and who won.",
          "The winner of a round leads the next one. After a draw, the same player leads again. A random player leads round 1.",
        ],
      },
      {
        title: "Winning",
        body: [
          "The player who wins more rounds wins the match. It ends early once one player can no longer be caught.",
          "If the score is tied after all nine rounds, the whole match is replayed from the start (up to three times; after that it is a draw).",
        ],
      },
    ],
    tips: [
      "Count colours. If your rival has played three black tiles, only two blacks remain in their hand.",
      "Losing a round with a 0 or 1 costs you almost nothing and makes your rival burn a strong tile.",
    ],
    options: TURN,
  },
];

export const META: Record<string, GameMeta> = Object.fromEntries(
  (meta as GameMeta[]).map((m) => [m.id, m]),
);

export const BY_ID: Record<string, GameInfo> = Object.fromEntries(CATALOG.map((g) => [g.id, g]));

export function playersLabel(id: string): string {
  const m = META[id];
  if (!m) return "";
  return m.minPlayers === m.maxPlayers ? `${m.minPlayers}P` : `${m.minPlayers}–${m.maxPlayers}P`;
}

export const KIND_LABEL: Record<Kind, string> = { main: "Main Match", death: "Death Match" };
