import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "triad",
  name: "Triad",
  kind: "death",
  tagline: "Nine tiles. Find every set of three, then call the board empty.",
  blurb:
    "A race of the eyes. Spot three tiles that are all alike or all different in every way, take turns calling them out, and be the one to declare that none are left.",
  minutes: "10–15 min",
  skills: ["Pattern spotting", "Speed", "Memory"],
  rules: [
    {
      title: "The tiles",
      body: [
        "Each tile has three features: a shape (circle, triangle or square), a shape colour (red, blue or yellow) and a background (light, grey or dark). Nine different tiles are laid out, numbered 1 to 9.",
        "Three tiles form a triad when each feature is either the same on all three or different on all three. Two reds and a blue is never a triad.",
      ],
    },
    {
      title: "Taking turns",
      body: [
        "On your turn, choose one: name three tiles that form a triad nobody has called yet (+1), declare that no triads are left (+3), or pass.",
        "A wrong call costs a point: three tiles that aren't a triad, a triad already found, or declaring the board empty while a triad remains.",
        "If time runs out, your turn passes with no penalty.",
      ],
    },
    {
      title: "Rounds",
      body: [
        "A round ends when someone correctly declares the board empty, or when every player passes three turns in a row. Then nine new tiles are dealt and the next player starts.",
        "After the last round the most points wins.",
      ],
    },
  ],
  tips: [
    "Pick any two tiles: exactly one tile in the world completes them. Check whether it is on the board.",
    "Keep count of what has been found. The +3 for clearing the board often decides the game.",
  ],
  options: {
    rounds: { label: "Rounds" },
    turn: { label: "Time per turn", format: seconds },
  },
};

export default info;
