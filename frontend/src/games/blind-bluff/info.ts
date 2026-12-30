import { TURN, type GameInfo } from "../common";

const info: GameInfo = {
  id: "blind-bluff",
  name: "Blind Bluff",
  kind: "death",
  tagline: "You can read every card at the table except your own.",
  blurb:
    "One card each, held where only your rival can see it. Bet on a card you have never seen, read their confidence, and know when to walk away.",
  minutes: "10–20 min",
  skills: ["Bluffing", "Nerve", "Probability"],
  rules: [
    {
      title: "The deck",
      body: [
        "Twenty cards: two each of 1 to 10. Every hand, each player antes one chip and is dealt one card face down.",
        "You never look at your own card. It is held facing outward, so your rival sees it and you see theirs.",
      ],
    },
    {
      title: "Betting",
      body: [
        "Players take turns to check or raise; facing a raise, you call, re-raise or fold. When both check, or one calls, the cards are compared.",
        "No one can bet more than the shorter stack can cover. The first player to act alternates every hand.",
      ],
    },
    {
      title: "The showdown",
      body: [
        "The higher card takes the pot. If the cards are equal, nobody wins: the whole pot carries over into the next hand.",
        "Folding is always allowed when facing a raise, but folding while holding a 10 costs you ten extra chips, paid to your rival.",
      ],
    },
    {
      title: "Winning",
      body: [
        "The deck is reshuffled once it runs out; the cards seen since the last shuffle are listed beside the table.",
        "Take all of your rival's chips to win. With a hand limit set, the bigger stack wins when the limit is reached.",
      ],
    },
  ],
  tips: [
    "Their card tells you a lot. If they hold a 2, your odds are excellent, and they know it too.",
    "Track the cards out: once both 10s are gone, the fold penalty can't bite.",
  ],
  options: {
    chips: { label: "Starting chips" },
    hands: { label: "Hand limit", format: (v) => (v === 0 ? "None" : `${v} hands`) },
    ...TURN,
  },
};

export default info;
