import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "night-thief",
  name: "Night Thief",
  kind: "main",
  tagline: "Two villages, one thief, and an exile every night.",
  blurb:
    "Every night each village votes someone out, and the exiles swap sides. Somewhere a thief is quietly emptying pockets. The gold counts are public, just not whose gold is whose.",
  minutes: "15–25 min",
  skills: ["Deduction", "Persuasion", "Bluffing"],
  rules: [
    {
      title: "Setup",
      body: [
        "Players are split at random into two villages, East and West. One player is secretly the thief; only they know it. Everyone else starts with ten gold, the thief with none.",
      ],
    },
    {
      title: "Each night",
      body: [
        "Every player votes to exile someone from their own village (not themselves). The most votes is exiled; ties are drawn at random.",
        "If the thief's village didn't exile the thief, the thief steals one gold from every other member of that village. Then both exiles swap villages.",
        "Nobody is told whether a theft happened. After every second night, everyone's gold is shown, shuffled so you can't tell whose is whose.",
      ],
    },
    {
      title: "Winning",
      body: [
        "After the last night, the village without the thief wins, led by its richest member. The thief wins instead if they end up with more gold than anyone else.",
        "Before the end, think about where you want to be: in the village the thief isn't in.",
      ],
    },
  ],
  tips: [
    "Track who sat in which village each night. The shuffled gold counts tell you how many times each village was hit.",
    "The thief wants to be exiled late, into the village they'll leave safe.",
  ],
  options: {
    nights: { label: "Nights" },
    turn: { label: "Time per vote", format: seconds },
  },
};

export default info;
