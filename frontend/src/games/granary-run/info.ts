import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "granary-run",
  name: "Granary Run",
  kind: "main",
  tagline: "Six loaves in the Valley, three on the Ridge. Where will everyone else go?",
  blurb:
    "Each round you secretly send tickets to a rich land or a poor one, and the bread is split among every ticket that shows up. Only the crowd sizes are announced. Outguess the crowd.",
  minutes: "10–15 min",
  skills: ["Second-guessing", "Timing", "Deduction"],
  rules: [
    {
      title: "Tickets",
      body: [
        "Everyone starts with five tickets for the whole game. Each round, secretly send as many as you like (or none) to the Valley, the Ridge, or both.",
        "If allowed, you can send more tickets than you have: each extra ticket costs a loaf off your final total.",
      ],
    },
    {
      title: "The split",
      body: [
        "The Valley has six loaves each round, the Ridge three. Each land's loaves are split evenly per ticket and any remainder is lost: four tickets to the Valley get one loaf each.",
        "After each round, only the number of tickets at each land is announced. Nobody learns who sent them.",
      ],
    },
    {
      title: "Winning",
      body: ["After five rounds, the most bread wins. Unused tickets are worth nothing."],
    },
  ],
  tips: [
    "A lone ticket on the Ridge is worth three loaves: more than a crowded Valley ever pays.",
    "Watch the totals. Players who emptied their tickets early can't come back later.",
  ],
  options: {
    rounds: { label: "Rounds" },
    tickets: { label: "Tickets each" },
    extra: { label: "Extra tickets", format: (v) => (v ? "Allowed (a loaf each)" : "Not allowed") },
    turn: { label: "Time per round", format: seconds },
  },
};

export default info;
