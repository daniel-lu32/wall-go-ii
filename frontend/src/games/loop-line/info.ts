import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "loop-line",
  name: "Loop Line",
  kind: "death",
  tagline: "Sixteen rail tiles. Take turns laying track. Whoever closes the loop wins.",
  blurb:
    "Two station tiles, two open ends, and sixteen tiles of track between you. Lay one to three tiles a turn and steer the line so that you, and not your opponent, lay the tile that closes the loop. If the loop can no longer be closed, say so, but be sure.",
  minutes: "5–10 min",
  skills: ["Counting", "Spatial reasoning", "Foresight"],
  rules: [
    {
      title: "Laying track",
      body: [
        "The line starts as two station tiles in the middle of the board, open at both ends.",
        "On your turn, lay one, two or three tiles from one open end. Each tile runs straight or makes a quarter turn, and all the tiles you lay in one turn must sit in a single row or column. Tiles can't go off the board or onto another tile.",
        "There are sixteen tiles in total, shared between you.",
      ],
    },
    {
      title: "Closing the loop",
      body: ["When a tile joins the two open ends together, the loop is closed and whoever laid it wins."],
    },
    {
      title: "Declaring it impossible",
      body: [
        "Instead of laying track, you may declare that the loop can no longer be closed: the ends are blocked, or there aren't enough tiles left to join them.",
        "If you're right, you win. If the remaining tiles could still close it, however the turns fell, you lose.",
      ],
    },
  ],
  tips: ["Count the gap. If it's four tiles or fewer and they could lay it in a line, think again."],
  options: { turn: { label: "Time per turn", format: seconds } },
};

export default info;
