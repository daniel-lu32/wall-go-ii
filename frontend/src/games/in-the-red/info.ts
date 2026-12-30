import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "in-the-red",
  name: "In the Red",
  kind: "main",
  tagline: "Every lot is a debt. Pay to dodge it, or take it and the pot.",
  blurb:
    "An auction where nobody wants what is for sale. Each lot is a negative number. Pay a chip to pass it along, or swallow it and pocket the chips everyone else paid to avoid it.",
  minutes: "15–20 min",
  skills: ["Nerve", "Timing", "Reading the table"],
  rules: [
    {
      title: "The lots",
      body: [
        "There are 33 lots valued −3 to −35. One is set aside unseen at the start and never comes up, so nobody can be sure which numbers remain.",
        "Everyone starts with the same number of chips. Your chip count is secret.",
      ],
    },
    {
      title: "On your turn",
      body: [
        "A lot is offered to you. Either take it, along with every chip in the pot, or pay one chip into the pot and offer it to the next player.",
        "The lot keeps going around until somebody takes it. If you have no chips left you must take it.",
        "Whoever takes a lot is offered the next one.",
      ],
    },
    {
      title: "Scoring",
      body: [
        "Your score is your chips plus your lots. A run of consecutive lots counts only its value closest to zero: holding −20, −21 and −22 costs you just 20.",
        "The highest score wins. Expect it to be negative.",
      ],
    },
  ],
  tips: [
    "A lot next to one you already hold is almost free. Let it go around once to collect chips, if you dare.",
    "Running out of chips is a disaster: you have to take everything offered to you.",
  ],
  options: {
    chips: { label: "Starting chips" },
    turn: { label: "Time per decision", format: seconds },
  },
};

export default info;
