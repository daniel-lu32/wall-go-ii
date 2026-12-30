import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "formula-draw",
  name: "Formula Draw",
  kind: "main",
  tagline: "Build a deck, then open or pass blind to write the biggest formula.",
  blurb:
    "Everyone gets the same house deck of numbers and signs, plus a few coins for richer decks. Build twenty cards, shuffle, and turn them into a ten-card formula one blind decision at a time. The card backs tell more than you'd think.",
  minutes: "4–8 min",
  skills: ["Planning", "Probability", "Arithmetic"],
  rules: [
    {
      title: "Build",
      body: [
        "Your house deck has the numbers 0–9 and ten signs (three −, three ÷, two +, two ×). Spend coins on extra decks: Bronze (1) is mostly low numbers, Silver (2) has 4s, 5s and 6s, Gold (3) has 7s to 10 and plenty of × and +.",
        "Pick exactly twenty cards from the decks you own. Each deck has its own back pattern, and the pattern only looks right one way up. You choose which way up (▲ or ▼) each card goes in.",
      ],
    },
    {
      title: "Draw",
      body: [
        "Your deck is shuffled and laid out face down, so you can see every back. Before your first decision you may reshuffle up to twice.",
        "Then, one card at a time from the left, choose Open (it's turned face up into the next of ten slots) or Pass (it's discarded unseen). Once you've passed ten cards, you must open the rest.",
      ],
    },
    {
      title: "Scoring",
      body: [
        "When the ten slots are full, any card that repeats the type of the card before it (two numbers or two signs in a row) is struck out. A leading sign gets a 0 in front, and a trailing sign is dropped. × and ÷ go first, and dividing by zero makes the formula worth 0.",
        "Biggest result wins. Ties go to whoever spent fewer coins.",
      ],
    },
  ],
  tips: ["Put numbers in one way up and signs the other, and the backs tell you what's coming."],
  options: {
    budget: { label: "Coins to spend" },
    build: { label: "Build time", format: seconds },
    draw: { label: "Draw time", format: seconds },
  },
};

export default info;
