import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "make-ten",
  name: "Make Ten",
  kind: "death",
  tagline: "Hidden numbers clash. Over ten the high wins, under ten the low, and ten takes both.",
  blurb:
    "Two armies of hidden numbers face each other across the field. Pieces are revealed only when they fight, and the sum decides it: over ten the higher number wins, under ten the lower number wins, and a pair that makes exactly ten destroys each other. Somewhere behind the mines sits the enemy king.",
  minutes: "8–15 min",
  skills: ["Deduction", "Bluffing", "Tactics"],
  rules: [
    {
      title: "Setting up",
      body: [
        "Each player arranges twelve pieces on their two home rows: the numbers 1 to 9, two mines and a king. You see your own numbers; your opponent sees only the backs of your pieces.",
      ],
    },
    {
      title: "Moving",
      body: [
        "On your turn move one piece: one step sideways, one step diagonally forward, or one or two steps straight forward (two only over an empty square). Pieces never move backward.",
        "Mines never move. The king never attacks and never leaves its home rows.",
      ],
    },
    {
      title: "Battles",
      body: [
        "Moving onto an enemy piece starts a battle, and both pieces are revealed for the rest of the game.",
        "If the two numbers add up to exactly ten, or are equal, both are destroyed. Over ten, the higher number wins. Under ten, the lower number wins. So 1 and 9 are the strongest pieces and 5 the weakest.",
        "A mine destroys anything that attacks it. Any piece that attacks the king captures it.",
      ],
    },
    {
      title: "Breaking through",
      body: [
        "A piece that reaches the enemy's back row leaves the field, and you bring one of your fallen pieces back (revealed) onto an empty square of your own back row.",
        "Capture the king, or leave your opponent with no legal move, to win. After 200 moves the player with more pieces left wins.",
      ],
    },
  ],
  tips: [
    "A piece that has moved can't be a mine. A piece that has never left the back row might be the king.",
    "Every number has a partner that cancels it: 1 and 9, 2 and 8, 3 and 7, 4 and 6.",
  ],
  options: { turn: { label: "Time per move", format: seconds } },
};

export default info;
