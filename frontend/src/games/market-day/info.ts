import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "market-day",
  name: "Market Day",
  kind: "main",
  tagline: "Several stalls sell every fruit. Only the cheapest makes the sale.",
  blurb:
    "Everyone runs a stall with two kinds of fruit. Price them in secret from $1 to $5. For each fruit, only the cheapest stall sells, and it sells to every customer at once. Agree to keep prices high, then decide whether to keep your word.",
  minutes: "5–8 min",
  skills: ["Negotiation", "Trust", "Timing"],
  rules: [
    {
      title: "Stalls",
      body: [
        "You sell two kinds of fruit, and so do several other stalls. Everyone can see who sells what.",
        "Each round, set a price from $1 to $5 for each of your fruits, then lock in. You can unlock and change your mind until the round ends.",
      ],
    },
    {
      title: "The sale",
      body: [
        "For each fruit, only the cheapest stall sells, and it earns its price times the number of stalls selling that fruit. Stalls tied for cheapest split the money.",
        "After each round every price is announced, along with who sold. Your money total stays private until the end.",
      ],
    },
    {
      title: "Once per game",
      body: [
        "Keep one price secret: for one round, one of your prices (and whether you sold) is hidden from the announcement.",
        "Swap one of your fruits for a kind you don't sell. Everyone is told about it.",
      ],
    },
    {
      title: "Winning",
      body: ["After four rounds, the stall with the most money wins and the one with the least comes last."],
    },
  ],
  tips: ["A cartel at $5 pays everyone in it well. Undercutting it to $4 pays far better, once."],
  options: { round: { label: "Time per round", format: seconds } },
};

export default info;
