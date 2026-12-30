import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "hot-hand",
  name: "Hot Hand",
  kind: "death",
  tagline: "Rock, paper, scissors. Only your longest winning run counts.",
  blurb:
    "Two duelists face a fixed line of opponents at rock-paper-scissors. Total wins don't matter: only your longest unbroken streak does. The opponents have picked a side, and they're open to offers.",
  minutes: "5–10 min",
  skills: ["Mind games", "Negotiation"],
  rules: [
    {
      title: "The line-up",
      body: [
        "The first two seats are the duelists. Each faces a sequence of ten opponents, drawn from the other players in turn and announced before play. With only two players, the duelists face each other every hand.",
        "Opponents secretly back one duelist, and win if that duelist wins.",
      ],
    },
    {
      title: "A hand",
      body: [
        "Each pairing throws rock, paper or scissors at the same time. Rock blunts scissors, scissors cut paper, paper wraps rock.",
        "A draw is thrown again, up to twice more; a third draw counts as no win and breaks your streak.",
      ],
    },
    {
      title: "Winning",
      body: [
        "After the last hand, the duelist with the longer run of consecutive wins takes the match. Equal runs go to more wins in total; after that, it's a draw.",
      ],
    },
  ],
  tips: [
    "As an opponent, your throws are a currency. A duelist on a streak may pay well for a friendly paper.",
    "In a head-to-head game, people rarely throw the same thing three times running.",
  ],
  options: {
    hands: { label: "Hands each" },
    turn: { label: "Time per throw", format: seconds },
  },
};

export default info;
