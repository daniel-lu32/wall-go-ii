import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "storm-ticker",
  name: "Storm Ticker",
  kind: "main",
  tagline: "Every price move is already decided. Everyone holds different rumours.",
  blurb:
    "Four companies, a handful of trading days, and a market whose every move was fixed before the opening bell. You hold a few tips; so does everyone else. Trade on them, trade them, or lie about them.",
  minutes: "5–8 min",
  skills: ["Information", "Negotiation", "Timing"],
  rules: [
    {
      title: "The market",
      body: [
        "Four companies trade for six days (by default). Each day's price change for every company is fixed before play starts. Prices never fall below $1.",
        "You start with $10 and three private tips about future moves: some exact (\"Jade +3 on day 4\"), some only the direction, some only the size.",
      ],
    },
    {
      title: "A trading day",
      body: [
        "Everyone secretly sets how many shares of each company they want to hold (0 to 7). Sales happen first, at today's price. Then purchases are filled one player at a time, in an order that rotates each day, from the dealer's limited stock.",
        "Then the day's moves hit and the next day opens.",
      ],
    },
    { title: "Winning", body: ["After the last day, shares are cashed in at the final prices. Most money wins. Everyone's holdings and the full table of moves are revealed."] },
  ],
  tips: ["A tip is worth more if you're the only one who acts on it. Unless sharing it buys you two more."],
  options: { days: { label: "Trading days" }, turn: { label: "Time per day", format: seconds } },
};

export default info;
