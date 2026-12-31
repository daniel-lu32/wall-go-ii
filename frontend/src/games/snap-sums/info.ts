import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "snap-sums",
  name: "Snap Sums",
  kind: "death",
  tagline: "Memorise sixteen squares. Then race to make the number.",
  blurb:
    "A grid of digits and operators is shown for a few seconds, then turned face down. Numbers are drawn one by one: buzz first, name three squares that make the number, and you score. Miss, and everyone else gets a free shot.",
  minutes: "3–6 min",
  skills: ["Memory", "Arithmetic", "Speed"],
  rules: [
    {
      title: "The grid",
      body: [
        "Sixteen squares, A to P, hide ten digits (1 to 9, some repeated) and six operators (+, −, ×, ÷). Everyone sees the grid at the start, then it's turned face down.",
      ],
    },
    {
      title: "A target",
      body: [
        "A number is drawn; there's always at least one way to make it. Buzz first, then you have 10 seconds to name three squares in order: a digit, an operator, a digit. 8 ÷ 2 works; 7 ÷ 2 doesn't.",
        "The squares you name are turned over for everyone to see. Right: you score a point. Wrong: you're locked out of that number and everyone else has 20 seconds to try. If nobody gets it, one answer is shown.",
      ],
    },
    { title: "Winning", body: ["First to the goal wins (7 by default). Keyboard: Space to buzz, letters to pick squares, Enter to answer."] },
  ],
  tips: ["Every square that gets turned over is a free look. Watch your opponent's answers as closely as your own."],
  options: { memorize: { label: "Time to memorise", format: seconds }, goal: { label: "Points to win" } },
};

export default info;
