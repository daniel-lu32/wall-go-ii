import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "express-lift",
  name: "Express Lift",
  kind: "main",
  tagline: "Two lift cars, thirty floors, one secret button each.",
  blurb:
    "Two crews race their lift cars up a tower. Every round, each rider secretly pushes Go or Hold, and only the crew's total is announced. Everyone has tips waiting on floors of their choosing, so not every rider wants the same stop.",
  minutes: "8–15 min",
  skills: ["Cooperation", "Bluffing", "Timing"],
  rules: [
    {
      title: "Tips",
      body: [
        "Players are split into two crews, Gold and Garnet. Before the ride, everyone secretly leaves ten tips on floors 1–29: eight worth 1 point and two worth 2. Shaft floors are off-limits. Tips are revealed when the ride starts.",
      ],
    },
    {
      title: "The ride",
      body: [
        "Each round, every rider secretly pushes Go (+1) or Hold (0). A crew's car climbs by its crew's total, and only that total is announced.",
        "A car that stops at the foot of an express shaft shoots up it. A car that stops on a snapped cable drops down.",
        "Whenever a car moves and stops on a floor, every tip on that floor is paid to whoever left it, whichever crew's car it was.",
      ],
    },
    {
      title: "The end",
      body: [
        "The ride ends when a car reaches the top floor (every rider in that crew gets +2) or the round limit passes. Most points wins.",
      ],
    },
  ],
  tips: ["Your crewmates can't see your button. Neither can you see theirs."],
  options: {
    turn: { label: "Seconds per push", format: seconds },
    rounds: { label: "Round limit" },
  },
};

export default info;
