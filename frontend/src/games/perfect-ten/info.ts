import { type GameInfo } from "../common";

const info: GameInfo = {
  id: "perfect-ten",
  name: "Perfect Ten",
  kind: "main",
  tagline: "Bid for numbers and signs. Write an equation worth exactly ten.",
  blurb:
    "An auction of arithmetic. Spend numbered cubes to win tiles, string them into an equation, and be the first to land exactly on ten. Every cube you bid is gone, even when you lose.",
  minutes: "15–25 min",
  skills: ["Arithmetic", "Bidding", "Planning"],
  rules: [
    {
      title: "Cubes and lots",
      body: [
        "Everyone has ten cubes numbered 1 to 10, each usable once. They are your only money.",
        "24 lots come up in a fixed order that everyone can see: single numbers, signs (+ − × ÷), and pairs like “3 +”. One lot is a mystery until it is offered.",
      ],
    },
    {
      title: "Bidding",
      body: [
        "Bid by playing a cube higher than the current top bid. If nobody beats it before the timer runs out, the top bidder wins the lot.",
        "Playing a cube equal to the top bid voids the lot: nobody gets it. Every cube played on a lot is spent, whoever wins.",
      ],
    },
    {
      title: "Your equation",
      body: [
        "Tiles you win go on the end of your equation in the order you win them. It must alternate number, sign, number, sign…, so you can only bid on lots that fit what comes next.",
        "Equations are worked out normally: × and ÷ before + and −.",
      ],
    },
    {
      title: "Winning",
      body: [
        "The moment your equation equals exactly 10, you win. If nobody gets there by the last lot, the equation closest to 10 wins; an equation ending in a sign doesn't count.",
      ],
    },
  ],
  tips: [
    "Cheap lots win games. A 1 bid on a sign nobody else can use is a bargain.",
    "Watch what your rivals need next: matching their bid voids the lot they're counting on.",
  ],
  options: {
    window: { label: "Seconds to answer a bid", format: (v) => `${v}s` },
  },
};

export default info;
