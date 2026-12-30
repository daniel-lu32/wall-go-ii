import { type GameInfo } from "../common";

const info: GameInfo = {
  id: "clean-hands",
  name: "Clean Hands",
  kind: "main",
  tagline: "Ones, twos and threes. Duel anyone, but finish with empty hands.",
  blurb:
    "Everyone holds nine cards. Challenge whoever you like to a duel, where the higher card scores, and trade cards along the way. When the clock runs out, anyone still holding a single card scores nothing.",
  minutes: "5–15 min",
  skills: ["Negotiation", "Timing", "Mind games"],
  rules: [
    {
      title: "Cards",
      body: ["Everyone starts with nine cards: three 1s, three 2s and three 3s. Your hand is secret; everyone can see how many cards you hold."],
    },
    {
      title: "Duels",
      body: [
        "Challenge any player who still has cards. If they accept, you both secretly play one card. The higher card scores a point; a tie scores nothing. Both cards are gone either way.",
        "Duel as often as you like, with whoever you like. Each duel has a short timer: dawdle and a random card is played for you.",
      ],
    },
    {
      title: "Trades",
      body: ["Offer any mix of your cards for any mix of theirs, or give cards away. Nothing changes hands unless the other player accepts."],
    },
    {
      title: "The catch",
      body: [
        "When time is up, anyone still holding even one card scores zero, however many duels they won. With an odd number of players, there is always one card too many.",
        "Most points wins. The game ends early once no more duels are possible.",
      ],
    },
  ],
  tips: [
    "A 3 always scores unless it meets another 3, so 1s are what people try to get rid of.",
    "Late in the game, nobody wants your gift. Don't be the one left holding the last card.",
  ],
  options: {
    minutes: { label: "Time limit", format: (v) => `${v} min` },
  },
};

export default info;
