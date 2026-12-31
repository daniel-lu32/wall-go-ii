import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "order-up",
  name: "Order Up",
  kind: "main",
  tagline: "Three dishes on the menu. How many people ordered the same as you?",
  blurb:
    "Everyone orders one of three dishes in secret, then calls how many people at the table ordered the same thing. Being the only one pays best, everyone at once pays well, and the crowded middle pays least. Show your order to win trust. Once per game, show a fake one.",
  minutes: "6–10 min",
  skills: ["Coordination", "Bluffing", "Reading the room"],
  rules: [
    {
      title: "Ordering",
      body: ["Each round, everyone secretly orders noodles, dumplings or curry."],
    },
    {
      title: "Calling",
      body: [
        "Then the table opens. Call how many players (you included) ordered the same dish as you: just you (5 points), two or three (3), four to six (2), seven or more but not everyone (1), or the whole table (4). The ranges shrink to fit smaller tables.",
        "Calls are public and you can change yours until the table closes or everyone is ready.",
      ],
    },
    {
      title: "Showing",
      body: [
        "During the table you may show your order to any player, privately. Once per game you may show them a fake order instead, and they can't tell the difference.",
      ],
    },
    {
      title: "Scoring",
      body: ["When the kitchen reveals the orders, everyone whose call was right scores its points. Most points after the last round wins."],
    },
  ],
  tips: ["A table that agrees to split evenly scores steadily. One player who quietly orders alone scores five."],
  options: {
    rounds: { label: "Rounds", format: (v) => `${v} rounds` },
    table: { label: "Time at the table", format: seconds },
  },
};

export default info;
