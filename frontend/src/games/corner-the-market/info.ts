import { type GameInfo } from "../common";

const info: GameInfo = {
  id: "corner-the-market",
  name: "Corner the Market",
  kind: "main",
  tagline: "Own every card of one commodity. Don't get caught holding the bombs.",
  blurb:
    "A secret-hand trading floor. Everyone holds eight cards of coal, oil, gold and more, with a few bombs mixed in. Deal with anyone, in private, at any time, but every trade must move an even number of cards.",
  minutes: "5–15 min",
  skills: ["Negotiation", "Bluffing", "Timing"],
  rules: [
    {
      title: "The market",
      body: [
        "There's one commodity per player, each with seven or eight cards, plus a few bombs. Everyone is dealt eight cards. Only you see your hand.",
        "Propose deals to anyone: some cards (and optionally coins) for some of theirs. Each deal must move an even number of cards in total, so one-for-one, two-for-nothing and three-for-one are fine, but one-for-nothing isn't. Only the two of you see what was traded.",
      ],
    },
    {
      title: "Cornering",
      body: [
        "The moment someone holds every card of a commodity, they win (+10). Whoever then holds the most bombs comes last.",
        "Holding every bomb still in play also wins (+20). Then whoever holds the widest variety of commodities comes last.",
      ],
    },
    {
      title: "Bombs and coins",
      body: [
        "Everyone starts with 10 coins, and coins are your score. You can pay 5 coins to defuse a bomb in your hand and take it out of play. Careful: fewer bombs in play makes it easier for someone to hold them all.",
        "If time runs out or everyone agrees to close, nobody corners anything, and the most bombs still comes last.",
      ],
    },
  ],
  tips: [
    "Nobody can see your hand. Ask for what you need without revealing how close you are.",
    "A bomb is a liability until somebody tries to collect them all.",
  ],
  options: {
    minutes: { label: "Market hours", format: (v) => `${v} min` },
  },
};

export default info;
