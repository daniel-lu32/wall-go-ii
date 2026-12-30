import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "odd-one-out",
  name: "Odd One Out",
  kind: "main",
  tagline: "The King draws the lines. Be the minority on your side of them.",
  blurb:
    "Everyone secretly shows gold or silver. Each round a new King splits the table in two, and in each half the players showing the rarer coin score. Court the King, or defy the crown once.",
  minutes: "15–30 min",
  skills: ["Politics", "Negotiation", "Second-guessing"],
  rules: [
    {
      title: "Signals",
      body: [
        "Every player secretly picks gold or silver. You may change it only every second round (rounds 1, 3, 5…); in between, it stays put.",
        "After each round every signal is revealed, so the next King knows what you showed. Whether you'll keep it is another matter.",
      ],
    },
    {
      title: "The King's split",
      body: [
        "The table votes for the first King. The King divides every player, themselves included, into two groups of at least two.",
        "In each group, players showing the less common coin score a point. If a group is evenly split, or everyone in it shows the same coin, nobody there scores.",
        "Once per game, any player may defy the King: after the split is announced, switch to the other group.",
      ],
    },
    {
      title: "Succession and winning",
      body: [
        "After scoring, the King crowns a successor from those who haven't reigned yet. When everyone has been King once, the most points wins.",
      ],
    },
  ],
  tips: [
    "A King can make or break you. Promises made in whispers before the split are worth exactly as much as the King says.",
    "Your defy is the only move the King can't plan around. Save it.",
  ],
  options: {
    change: { label: "Signal can change every", format: (v) => (v === 1 ? "round" : `${v} rounds`) },
    turn: { label: "Time per decision", format: seconds },
  },
};

export default info;
