import { TURN, type GameInfo } from "../common";

const info: GameInfo = {
  id: "blind-holdem",
  name: "Blind Hold'em",
  kind: "death",
  tagline: "Two cards on the table, one on your forehead. Make a hand you can't see.",
  blurb:
    "The sequel to Blind Bluff. Two shared cards turn every hand into a puzzle: their card plus the table tells you what they have, and your nerve tells you what you might.",
  minutes: "10–20 min",
  skills: ["Bluffing", "Probability", "Nerve"],
  rules: [
    {
      title: "The deal",
      body: [
        "Forty cards: four each of 1 to 10. Every hand, each player antes one chip and gets one private card, held so only the rival can see it. Then two shared cards are dealt face up.",
        "Your hand is your private card plus the two shared cards.",
      ],
    },
    {
      title: "Hands, best first",
      body: [
        "Three of a kind (7-7-7), then a straight of three in a row (4-5-6, no wrapping from 10 to 1), then a pair, then high card.",
        "Within the same kind of hand, the higher cards win: the higher triple, straight or pair, then the odd card. Identical hands tie, and the whole pot carries over to the next hand.",
      ],
    },
    {
      title: "Betting and folding",
      body: [
        "Players take turns to check or raise; facing a raise you call, re-raise or fold. No bet can exceed what the shorter stack can cover.",
        "Folding costs extra if your hidden hand was good: five chips for folding a pair, ten for folding a straight or three of a kind.",
      ],
    },
    {
      title: "Winning",
      body: ["Take all your rival's chips. With a hand limit set, the bigger stack wins when the limit is reached."],
    },
  ],
  tips: [
    "If the shared cards are 5 and 6, a 4 or a 7 in your hand makes a straight. Count how many of those are left.",
    "When the shared cards pair, three of a kind is in play for both of you.",
  ],
  options: {
    chips: { label: "Starting chips" },
    hands: { label: "Hand limit", format: (v) => (v === 0 ? "None" : `${v} hands`) },
    ...TURN,
  },
};

export default info;
