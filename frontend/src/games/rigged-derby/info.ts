import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "rigged-derby",
  name: "Rigged Derby",
  kind: "main",
  tagline: "The race is fixed. Everyone holds a piece of the truth.",
  blurb:
    "Eight horses, one predetermined race. Each player gets a single true clue about the result; together, the clues tell the story. Share, trade, or mislead, and bet your chips on the horses that will finish first and second.",
  minutes: "10–15 min",
  skills: ["Logic", "Negotiation", "Bluffing"],
  rules: [
    {
      title: "The race",
      body: [
        "Eight horses run a 20-space track over 12 rounds, moving 0 to 3 spaces each round. The whole race was decided before it started; it's revealed one round at a time.",
        "Every player privately holds one true clue about the final result, such as “Horse 4 finishes directly ahead of horse 6”. Three more sealed clues can be bought for 2 chips each, and only the buyer gets to read each one.",
      ],
    },
    {
      title: "Betting",
      body: [
        "You start with 20 chips. Before each round, you may bet up to three of them, spread however you like. You can't bet on a horse within three spaces of the finish.",
        "Chips you never bet are lost at the end, so don't sit on them.",
        "The tote board shows how many chips are on each horse, but not who placed them.",
      ],
    },
    {
      title: "The payout",
      body: [
        "Bets on the horses that finish first and second are winners: you get those chips back, plus a share of every losing chip, in proportion to your winning bets. Most chips at the end wins.",
      ],
    },
  ],
  tips: [
    "Clues are true, but people may not be. Say what yours is, or isn't.",
    "Big bets on a horse tell everyone something. So do the bets nobody makes.",
  ],
  options: {
    window: { label: "Betting time per round", format: seconds },
    chips: { label: "Starting chips" },
  },
};

export default info;
