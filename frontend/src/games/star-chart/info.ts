import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "star-chart",
  name: "Star Chart",
  kind: "main",
  tagline: "Pick a number nobody else picks. Take that many stars. Avoid the black ones.",
  blurb:
    "Every round a handful of coloured stars and a black one hang in the sky. Everyone secretly plays a card from 1 to 5. Matching cards cancel out, and the rest take stars, lowest card first, exactly as many as their card says. Chart three constellations to win, but three black stars and you fall out of the sky.",
  minutes: "6–10 min",
  skills: ["Mind games", "Risk", "Set collecting"],
  rules: [
    {
      title: "Cards",
      body: [
        "Each round, everyone secretly picks a card from 1 to 5 (you can change your mind until the last card is in). Cards are then revealed.",
        "A number played by more than one player is void: those players take nothing this round.",
        "Everyone else takes stars in ascending order of their card, and must take exactly as many stars as their card shows, while any are left. Low cards choose first; high cards get more, but may be stuck with what's left.",
      ],
    },
    {
      title: "Stars",
      body: [
        "Three red stars chart the Ram (2 points), four yellow the Archer (3), five blue the Queen (5), six green the Harp (7). White stars are wild. Constellations are charted automatically, using as few white stars as possible.",
        "Stars nobody takes stay in the sky. Each round it's topped up with fresh coloured stars and another black star (never more than two at once).",
      ],
    },
    {
      title: "Winning and falling",
      body: [
        "Chart three different constellations and you win at once.",
        "Take your third black star and you fall: the game ends and you come last.",
        "Otherwise, after the last round the most points wins, then the most stars collected.",
      ],
    },
  ],
  tips: ["Watch what everyone else is short of. If three players need four stars, the 4 is the card to avoid."],
  options: {
    rounds: { label: "Rounds", format: (v) => `${v} rounds` },
    choose: { label: "Time to pick a card", format: seconds },
  },
};

export default info;
