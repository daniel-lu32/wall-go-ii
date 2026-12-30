import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "pocket-court",
  name: "Pocket Court",
  kind: "death",
  tagline: "Chess on twelve squares, where prisoners change sides.",
  blurb:
    "A King, a General, a Minister and a Soldier each, on a board three squares wide. Capture a piece and it joins your hand, ready to drop back in on your side. Take the enemy King, or march yours across the board and live.",
  minutes: "5–10 min",
  skills: ["Tactics", "Foresight"],
  rules: [
    {
      title: "The pieces",
      body: [
        "Each piece steps one square at a time, in the directions marked by the dots on its tile. The King steps any way. The General steps straight (forward, back, left, right). The Minister steps diagonally. The Soldier only steps forward.",
        "A Soldier that reaches the far row becomes a Lord, which steps any way except diagonally backwards.",
      ],
    },
    {
      title: "Prisoners",
      body: [
        "Move onto an enemy piece to capture it. It joins your hand (a captured Lord goes back to being a Soldier).",
        "Instead of moving, you may drop a piece from your hand onto any empty square, except the row furthest from you.",
      ],
    },
    {
      title: "Winning",
      body: [
        "Capture the enemy King and you win.",
        "Or move your own King onto the far row. If it is still standing after your opponent's next move, you win.",
        "If the same position comes up three times, or the move limit is reached, the game is a draw.",
      ],
    },
  ],
  tips: ["Dropping a prisoner right next to the enemy King is often the fastest attack, and the fastest way to lose it."],
  options: {
    turn: { label: "Time per move", format: seconds },
  },
};

export default info;
