import { type GameInfo } from "../common";

const info: GameInfo = {
  id: "outbreak",
  name: "Outbreak",
  kind: "main",
  tagline: "Shake hands to score. Some of the hands are cold.",
  blurb:
    "A few players are secretly zombies. Every handshake between humans scores, and every handshake with a zombie spreads the infection. Shake enough hands to win, but choose them carefully.",
  minutes: "10–20 min",
  skills: ["Trust", "Deduction", "Bluffing"],
  rules: [
    {
      title: "Humans and zombies",
      body: [
        "One to three players (depending on the table) start as zombies. Only they know it. Everyone else is human.",
        "You always know your own status, your points, and what each of your handshakes did. Nobody else does.",
      ],
    },
    {
      title: "Handshakes",
      body: [
        "During each period, offer handshakes to other players and accept or decline theirs. You can shake each person's hand only once in the whole game. Everyone sees who shook whose hand, but not what happened.",
        "Two humans: both score a point. A human and a zombie: the human becomes a zombie. Two zombies: nothing.",
        "Shake at least one hand each period, or lose a point.",
      ],
    },
    {
      title: "The cure",
      body: [
        "Every human has one cure. If you're bitten, you can use it before the period ends to become human again. Original zombies can't be cured.",
        "After each period, everyone is told how many humans and zombies there are.",
      ],
    },
    {
      title: "Winning",
      body: ["If everyone ends as a zombie, the original zombies win. Otherwise the human with the most points wins."],
    },
  ],
  tips: [
    "A zombie scores nothing for handshakes, so a zombie happily offers to everyone. Popularity is suspicious.",
    "Compare the head count with the handshakes everyone saw to narrow down who bit whom.",
  ],
  options: {
    periods: { label: "Periods" },
    length: { label: "Period length", format: (v) => `${Math.round(Number(v) / 60 * 10) / 10} min` },
  },
};

export default info;
