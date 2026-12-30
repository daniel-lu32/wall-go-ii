import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "seat-shuffle",
  name: "Seat Shuffle",
  kind: "main",
  tagline: "Five numbers in a row, round the table. Nobody knows anyone's number.",
  blurb:
    "Everyone sits in a circle with a secret number, and one unlucky player holds X. Swap seats, share your number (or lie about it), and line up five consecutive numbers in order. Every round, everyone's number moves up one.",
  minutes: "10–20 min",
  skills: ["Cooperation", "Trust", "Deduction"],
  rules: [
    {
      title: "Numbers",
      body: [
        "Players sit in a circle. Each secretly holds a number from 1 up to one less than the number of players, or X. Only you know yours.",
        "You can announce a number at any time. Nobody checks whether it's true.",
      ],
    },
    {
      title: "Swapping",
      body: ["During a round, ask anyone to swap seats. Both must agree, and each player can swap only once per round."],
    },
    {
      title: "End of a round",
      body: [
        "When everyone is ready or the timer runs out, the table learns the length of the longest run of neighbours holding consecutive numbers, ascending clockwise (like 4-5-6). X breaks a run.",
        "Then every number moves up one: the top number becomes X, and X becomes 1.",
      ],
    },
    {
      title: "Winning",
      body: [
        "The moment a round ends with a run of five or more, everyone in it wins, and the player in the middle of the run wins biggest. Whoever holds X at that moment comes last.",
        "If the round limit passes without a run of five, nobody wins.",
      ],
    },
  ],
  tips: [
    "Numbers rotate, so a run that ends on the top number breaks when that number becomes X. Plan a round ahead.",
    "X holders have every reason to lie.",
  ],
  options: {
    round: { label: "Round length", format: seconds },
    rounds: { label: "Round limit" },
  },
};

export default info;
