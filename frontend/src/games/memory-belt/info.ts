import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "memory-belt",
  name: "Memory Belt",
  kind: "death",
  tagline: "Remember where everything is, or ride the belt off the edge.",
  blurb:
    "Sixteen hidden pictures, two conveyor belts. Flip the picture your belt asks for and stride ahead; miss, and the belt drags you back toward the drop.",
  minutes: "5–15 min",
  skills: ["Memory", "Focus"],
  rules: [
    {
      title: "The board and the belts",
      body: [
        "Sixteen different pictures lie face down on a 4×4 board, in cells A to P.",
        "Each player rides a conveyor belt of twenty tiles, each showing a picture. Your token sits on the belt; the tile directly ahead of it is the picture you need to find.",
      ],
    },
    {
      title: "Your turn",
      body: [
        "Flip one cell. Everyone sees what is underneath before it turns back over.",
        "If it matches the picture ahead of your token, step onto that tile and flip again.",
        "If it doesn't, your belt slides back one: a new tile is added ahead of you, the tile at the back falls off, and the turn passes. Running out of time counts as a miss.",
      ],
    },
    {
      title: "Winning",
      body: [
        "Reach the front of your belt to win. If your token falls off the back first, you lose.",
        "Watch your rival's flips: every picture they turn over is free information for you.",
      ],
    },
  ],
  tips: ["Say the cells out loud in your head: 'star, B'. Pairs of letter and picture stick better than images alone."],
  options: {
    start: { label: "Tiles behind you at the start" },
    peek: { label: "Look at the board first", format: (v) => (v === 0 ? "No" : `${v}s`) },
    turn: { label: "Time per flip", format: seconds },
  },
};

export default info;
