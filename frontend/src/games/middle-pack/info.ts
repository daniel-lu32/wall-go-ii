import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "middle-pack",
  name: "Middle of the Pack",
  kind: "main",
  tagline: "Don't win. Don't lose. Finish in the middle.",
  blurb:
    "A race where the first runner home and the last one both lose. Everyone moves with the same four cards, so it all comes down to timing, and to the strange powers handed out at the start.",
  minutes: "5–8 min",
  skills: ["Timing", "Reading the room", "Positioning"],
  rules: [
    {
      title: "Moving",
      body: [
        "Everyone holds move cards 1, 2, 3 and 4, and gets all four back only after playing every one. Each turn, all runners secretly choose a card; then the moves happen one runner at a time, in an order that rotates each turn.",
        "The line is 30 spaces away. Runners who cross it finish in the order they cross.",
      ],
    },
    {
      title: "Roles",
      body: [
        "Everyone gets a role, and everyone knows everyone's role. Some are passive: the Pusher shoves on anyone who lands on its square; the Anchor pulls back anyone who lands one ahead of it; the Sprinter's 4 moves 5; the Snail's 1 stands still; the Shield ignores other powers.",
        "Some are powers you can use once a game, alongside your card: the Swapper swaps places with a runner, the Jailer cancels a runner's next move, the Thief steals a random card, Echo moves double, and Rewind moves backward.",
      ],
    },
    {
      title: "Winning",
      body: ["The race ends when only one runner is left on the track. Places closer to the middle score better: with 9 runners, 5th is perfect, 4th and 6th next. First and last do worst."],
    },
  ],
  tips: ["Everyone's hand is public once you've watched a few turns. Count their cards."],
  options: { turn: { label: "Time per turn", format: seconds } },
};

export default info;
