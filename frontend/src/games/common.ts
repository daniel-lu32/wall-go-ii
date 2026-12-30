// Shared types and helpers for game descriptions (each game's info.ts).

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

export const seconds = (v: number | string | boolean) => (v === 0 ? "No timer" : `${v}s`);
export const TURN: Record<string, OptionInfo> = { turn: { label: "Time per move", format: seconds } };

