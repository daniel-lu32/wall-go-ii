import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "lucky-dice",
  name: "Lucky Dice",
  kind: "main",
  tagline: "Call two totals and roll ten times. Luck has nothing to do with it.",
  blurb:
    "Everyone gets a standard die and an odd or even one, calls two totals, and rolls ten times. It looks like pure luck, until you notice the dice come apart. Rebuild them face by face, and rent another die if you're brave.",
  minutes: "4–6 min",
  skills: ["Probability", "Puzzle", "Risk"],
  rules: [
    {
      title: "Your dice",
      body: [
        "Take a pouch: a standard die (1–6) plus either an odd die (1, 3, 5, 7, 9, 11) or an even die (2, 4 … 12).",
        "You may rent one extra die from a small shared stock, first come first served. It's a low die (3, 3, 4, 4, 5, 5) or a high die (4, 4, 5, 5, 6, 6), drawn at random. Renting costs a 2-point deposit, refunded only if you win.",
      ],
    },
    {
      title: "Rebuilding",
      body: [
        "The faces come off. Tap any two faces to swap them, between your two dice or with the spare faces of a rented die. You always roll exactly two six-faced dice.",
        "Then tap two totals on the chart to call them. It shows the exact odds of every total. Lock in without calling, and you call the two likeliest.",
      ],
    },
    {
      title: "Rolling",
      body: [
        "Roll ten times. Every roll that lands on one of your totals is a hit. Most hits wins, and the winners get their deposits back.",
      ],
    },
  ],
  tips: ["Six identical faces on one die make the other die do all the work."],
  options: {
    build: { label: "Build time", format: seconds },
  },
};

export default info;
