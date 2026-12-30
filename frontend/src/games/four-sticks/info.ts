import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "four-sticks",
  name: "Four Sticks",
  kind: "death",
  tagline: "A race around a cross-shaped track where every throw is chosen.",
  blurb:
    "A traditional race game with a twist: the four throwing sticks aren't random. Every player secretly chooses how their stick lands, so each move is a battle of wills between the mover's side and the other.",
  minutes: "10–20 min",
  skills: ["Mind games", "Tactics", "Teamwork"],
  rules: [
    {
      title: "Sides",
      body: [
        "The first two seats are the competitors. With four players, the third seat partners the first and the fourth partners the second. Everyone has two pieces, but only a competitor's pieces can win.",
        "Turns go competitor, competitor, partner, partner.",
      ],
    },
    {
      title: "Throwing",
      body: [
        "Every throw uses four sticks, two from each side; with four players, one each. Everyone secretly chooses whether their stick lands marked or blank, then all are revealed.",
        "Count the blanks. Four blanks: move 4 and throw again. Three: move 3. Two: move 2. One: move back 1. None: move 5 and throw again.",
      ],
    },
    {
      title: "Moving",
      body: [
        "The mover moves one piece: a new one onto the track, or one already on it. Two of your pieces on the same spot stack and move as one.",
        "A move that ends on a corner or in the centre takes the diagonal shortcut on the piece's next move. Landing on anyone else's piece, even your partner's, sends it back to the start.",
        "A piece is home when it reaches the starting corner again. Moving back one from the first square also counts as home.",
      ],
    },
    {
      title: "Winning",
      body: ["The first competitor to bring both pieces home wins, with their partner. If the turn limit runs out, the competitor closer to home wins."],
    },
  ],
  tips: [
    "The other side always wants you to have exactly one blank. Think about what they think you'll throw.",
    "Partners are blockers and hunters. Park on a corner your rival needs.",
  ],
  options: {
    turn: { label: "Time per decision", format: seconds },
    limit: { label: "Turn limit", format: (v) => `${v} turns` },
  },
};

export default info;
