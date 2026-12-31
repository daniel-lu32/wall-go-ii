import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "seed-money",
  name: "Seed Money",
  kind: "main",
  tagline: "One secret card each, and public seeds that rescue the weakest hand.",
  blurb:
    "Everyone holds a single card from 1 to 15. On your turn, draw to improve it or sow a new seed onto the table. At the showdown the seeds are added to the LOWEST cards, so a 2 with a big seed can beat a 15. Bet, bluff and fold your way to the most chips.",
  minutes: "8–15 min",
  skills: ["Bluffing", "Risk", "Reading the table"],
  rules: [
    {
      title: "Each round",
      body: [
        "Cards are numbered 1 to 15. Everyone is dealt one card in secret, and one card is turned face up as the first seed.",
        "Going round from the lead, each player either draws (looks at the next card and keeps whichever of the two they like) or sows (turns the next card face up as another seed). Only the three highest seeds stay on the table.",
      ],
    },
    {
      title: "Fighting",
      body: [
        "Then a betting pass from the lead. The first player to fight names a stake of 1 to 5 chips; anyone else who wants in must pay the same stake. Everyone else folds.",
        "At the showdown the seeds go to the fighters with the lowest cards: the lowest card gets the highest seed added, the next lowest the next seed, and so on. The highest total takes all the stakes plus 2 chips from the bank. A tie goes to the fighter closest to the lead.",
      ],
    },
    { title: "Winning", body: ["Everyone starts with 15 chips, and every player leads once (twice with three or four players). Most chips at the end wins."] },
  ],
  tips: ["Drawing a better card can push you off the seeds. Sometimes the best card to hold is the worst one."],
  options: { turn: { label: "Time per move", format: seconds } },
};

export default info;
