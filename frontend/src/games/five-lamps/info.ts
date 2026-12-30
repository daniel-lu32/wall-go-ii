import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "five-lamps",
  name: "Five Lamps",
  kind: "death",
  tagline: "Ninety-nine points, nine secret bids, and five lamps that give you away.",
  blurb:
    "Both players start with 99 points to bid over nine rounds. You never see your opponent's bids, only whether each was white (10 or more) or black (9 or less), who won, and the five lamps that dim as their points run down.",
  minutes: "5–10 min",
  skills: ["Bluffing", "Budgeting", "Reading people"],
  rules: [
    {
      title: "Bidding",
      body: [
        "Each round the leader bids first, in secret, any amount from their remaining points. The follower sees only its colour: white for 10 or more, black for 9 or less. Then the follower bids.",
        "The higher bid wins the round, and the winner leads the next one. Both bids are spent, win or lose. Equal bids make the round a draw.",
      ],
    },
    {
      title: "What you can see",
      body: [
        "Bids are never shown until the match ends. You only learn the colours and who won.",
        "Each player has five lamps showing their remaining points in bands of twenty: five lamps for 80–99, four for 60–79, and so on down to one for 1–19. The lamps change only after a round resolves.",
      ],
    },
    {
      title: "Winning",
      body: ["Most rounds won after nine rounds wins. If the match is tied, it's replayed from 99 points (twice at most, then it's a draw)."],
    },
  ],
  tips: ["Ten beats any black lead, but it costs ten. Answering black with a cheap black is a gamble."],
  options: { turn: { label: "Time per bid", format: seconds } },
};

export default info;
