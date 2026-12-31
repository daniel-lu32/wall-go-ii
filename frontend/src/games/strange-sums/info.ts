import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "strange-sums",
  name: "Strange Sums",
  kind: "main",
  tagline: "A mystery sign turns two numbers into one. Crack it first.",
  blurb:
    "Every round a new sign ✦ hides a rule: a ✦ b might be a² + b², or b written after a, or something stranger. Players take turns feeding it numbers, and everyone sees what comes out. The first to answer the table's question correctly scores; a wrong answer costs a point and sits you out for the round.",
  minutes: "8–15 min",
  skills: ["Pattern hunting", "Nerve", "Timing"],
  rules: [
    {
      title: "Each sign",
      body: [
        "A question goes up, such as 7 ✦ 12 = ?, along with one worked example.",
        "Players take turns testing any two numbers from 1 to 20. The result is shown to everyone.",
      ],
    },
    {
      title: "Answering",
      body: [
        "Anyone may answer the question at any moment, even on someone else's turn. Right: +1 point, and the sign is revealed. Wrong: −1 point, and you sit out the rest of that round.",
        "When the tests run out (10 by default), everyone gets a last call to answer or pass.",
      ],
    },
    {
      title: "Once per game",
      body: [
        "Secret test: only you see the result. Everyone else just sees that you tested.",
        "Double or nothing: your answer is worth 2 points, or costs 2. The highest score after the last sign wins.",
      ],
    },
  ],
  tips: [
    "Test small numbers first: 1 ✦ 1 and 2 ✦ 1 say a lot. Then test the question's own numbers if nobody else has.",
    "Rules get harder as the game goes on.",
  ],
  options: { rounds: { label: "Signs" }, tests: { label: "Tests per sign" }, turn: { label: "Time per test", format: seconds } },
};

export default info;
