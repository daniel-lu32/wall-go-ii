import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "hand-picked",
  name: "Hand Picked",
  kind: "death",
  tagline: "Play rock-paper-scissors against a stranger. Your rival bets on how it ends.",
  blurb:
    "Twelve spectators each hide a throw, and each of you knows a few of them. Take turns challenging a spectator in the open while the other calls the result. Count what's been shown, guess what your rival knows, and keep your own secrets for the big stakes.",
  minutes: "5–8 min",
  skills: ["Counting", "Bluffing", "Reading people"],
  rules: [
    {
      title: "The gallery",
      body: [
        "Twelve spectators each hide a throw: four rocks, four papers and four scissors. At the start, each duelist is privately shown three of them (never the same ones).",
      ],
    },
    {
      title: "A round",
      body: [
        "The challenger picks a spectator who hasn't played yet and a throw, and both are shown to the table. The bettor then calls the result for the challenger: win, lose or draw.",
        "The spectator reveals their throw, and it stays face up. A right call takes the stake from the challenger; a wrong call pays it to them.",
      ],
    },
    { title: "Winning", body: ["Roles swap every round. Stakes are 1 for rounds 1–4, 2 for rounds 5–8 and 3 for rounds 9–10. Most chips after ten rounds wins; run out of chips and you lose on the spot."] },
  ],
  tips: ["Challenging a spectator only you know lets you choose the result. But your rival knows three spectators too, and you don't know which."],
  options: { tips: { label: "Spectators each of you knows" }, chips: { label: "Starting chips" }, turn: { label: "Time per move", format: seconds } },
};

export default info;
