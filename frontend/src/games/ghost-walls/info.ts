import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "ghost-walls",
  name: "Ghost Walls",
  kind: "death",
  tagline: "Thirty-two walls you can't see. Remember where the sirens went off.",
  blurb:
    "A race across a seven-by-seven maze whose walls are invisible. Bump into one and the siren sends you back to the start. The wall flashes for a moment, and then it's up to your memory, and to how closely you watched your opponent stumble.",
  minutes: "5–10 min",
  skills: ["Memory", "Spatial reasoning"],
  rules: [
    {
      title: "The maze",
      body: [
        "The board is seven squares by seven, with 32 hidden walls between squares. You start on a bottom corner and race to the top corner diagonally opposite.",
        "There is always a way through, and both players' shortest routes are the same length.",
      ],
    },
    {
      title: "Your turn",
      body: [
        "Take up to three steps, one square at a time: up, down, left or right. Use the arrows, your keyboard or the board itself.",
        "Walk into a hidden wall and the siren sounds: the wall flashes, you go back to your start, and your turn is over.",
        "Once per game, before your first step, you can take a double turn of up to six steps.",
      ],
    },
    {
      title: "Winning",
      body: [
        "First to reach their goal wins. Every step is shown to both players, so remember the walls your opponent finds too.",
        "If neither has arrived after 80 turns in total, the player closer to their goal wins.",
      ],
    },
  ],
  tips: ["The squares your opponent walked through safely are as useful as the walls they hit."],
  options: {
    turn: { label: "Time per turn", format: seconds },
    memory: { label: "Walls after a siren", format: (v) => (v === "stay" ? "Stay on the board" : "Flash, then vanish") },
  },
};

export default info;
