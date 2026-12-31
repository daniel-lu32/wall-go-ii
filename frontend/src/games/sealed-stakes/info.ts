import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "sealed-stakes",
  name: "Sealed Stakes",
  kind: "death",
  tagline: "Every bet is fixed before the first tile is shown.",
  blurb:
    "Ten tiles, thirty chips, and a plan you can't change. Both players secretly decide the order of their tiles and the stake on each round. Then the rounds play out: when the stakes differ, the lower staker must pay up to see the tiles, or fold and lose what they put in.",
  minutes: "5–10 min",
  skills: ["Planning", "Nerve", "Bluffing"],
  rules: [
    {
      title: "The plan",
      body: [
        "Each player has tiles 0 to 9: even numbers are black, odd numbers are white. Before play, both secretly set the order they'll play their tiles in, and how many chips they'll stake on each of the ten rounds: at least 1 a round, all 30 chips used.",
      ],
    },
    {
      title: "A round",
      body: [
        "Both tiles' colours and both stakes are shown. If the stakes are equal, the tiles are turned over at once: the higher tile takes both stakes (a tie hands them back).",
        "If not, the lower staker decides. Call: pay the difference, then turn the tiles over. The chips come out of your winnings first, then out of your biggest later stakes (each stays at least 1). Fold: the other player takes both stakes, and neither tile is shown.",
      ],
    },
    { title: "Winning", body: ["After ten rounds, whoever has won more chips wins. Every tile is revealed at the end."] },
  ],
  tips: ["A big stake on a black tile says 8. Or it says you want them to think so."],
  options: { plan: { label: "Time to plan", format: seconds }, turn: { label: "Time to call", format: seconds } },
};

export default info;
