import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "color-brokers",
  name: "Color Brokers",
  kind: "main",
  tagline: "Buy the colours you're missing. Keep the change. Look after your secret partner.",
  blurb:
    "Everyone holds two coloured blocks and a secret partner. Take turns as broker, buying access to other players' colours to complete a combination, and pocket whatever's left of the budget. Only you know who your partner is.",
  minutes: "8–15 min",
  skills: ["Negotiation", "Trust", "Hidden teams"],
  rules: [
    {
      title: "Set-up",
      body: [
        "Players are paired at random, in secret: you know only your own partner. With an odd number of players, one team of three is scored by its average.",
        "Everyone holds two blocks of different colours (red, blue, green, yellow, white), on show to everyone.",
      ],
    },
    {
      title: "Brokering",
      body: [
        "Each round, everyone takes one turn as broker, in random order. A combination of three to five colours is drawn, and the broker gets a budget of 5 points per colour, or 10 in the final round.",
        "Colours you hold are free. For each one you're missing, offer some of your budget to a player who holds it, and they accept or decline. When every missing colour is agreed, the deal goes through: providers get what you agreed and you keep the rest.",
        "If you can't or won't finish before time runs out, you walk away with one colour's worth (5, or 10 in the final round) and nobody else gets anything.",
      ],
    },
    {
      title: "Winning",
      body: ["After the last round the pairs are revealed. The pair with the highest combined score wins, and the lowest pair comes last."],
    },
  ],
  tips: ["Overpaying your partner costs your team nothing. Just don't make it obvious."],
  options: {
    rounds: { label: "Rounds" },
    turn: { label: "Seconds per turn", format: seconds },
  },
};

export default info;
