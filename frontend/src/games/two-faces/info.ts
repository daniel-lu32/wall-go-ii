import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "two-faces",
  name: "Two Faces",
  kind: "death",
  tagline: "Every card has two numbers. Your rival can see one of yours.",
  blurb:
    "Heads-up poker with two-sided cards. You see both faces of your card; your rival sees only the front. Before the betting, both of you secretly pick which face to play, or gamble on both for a bonus.",
  minutes: "8–12 min",
  skills: ["Bluffing", "Probability", "Nerve"],
  rules: [
    {
      title: "The cards",
      body: ["The deck has 20 cards with a number from 1 to 10 on each face; the two faces of a card always differ. Each hand, both players ante 1 chip and are dealt a card front side up. Your rival can see your front; only you see your back."],
    },
    {
      title: "Choosing a face",
      body: [
        "Before betting, both players secretly choose: play the front, play the back, or play both. The choices are then shown (not the numbers).",
        "Playing both is a bold claim: you win only if both of your faces beat your rival's number, and then you also take 10 bonus chips from them. If either face falls short, you lose the hand.",
      ],
    },
    {
      title: "Betting",
      body: [
        "Take turns to check, call, raise or fold. At the showdown, the higher number wins the pot; a tie hands the stakes back. Both cards are shown after every hand, so count what's gone.",
        "The match ends when someone runs out of chips, or after the hand limit (most chips wins).",
      ],
    },
  ],
  tips: ["Choosing the back tells your rival that your back is bigger than the front they can see. Unless it isn't."],
  options: { chips: { label: "Starting chips" }, turn: { label: "Time per move", format: seconds }, hands: { label: "Hand limit", format: (v) => (v ? `${v} hands` : "none") } },
};

export default info;
