import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "tall-tales",
  name: "Tall Tales",
  kind: "main",
  tagline: "Roll in secret. Say whatever you like. Hope nobody doubts you.",
  blurb:
    "A race decided by a die only the roller sees. Announce your roll, true or not. Anyone can call you on it: catch a liar and they go back to the start; doubt an honest roll and it costs you.",
  minutes: "5–10 min",
  skills: ["Bluffing", "Reading people", "Risk"],
  rules: [
    {
      title: "Rolling",
      body: [
        "On your turn you roll a ten-sided die that only you can see. Eight faces move you 1 to 5 spaces (1, 2 and 3 appear twice; 4 and 5 once). Two faces say Bust.",
        "Announce what you rolled: any move from 1 to 5, or own up to a Bust and go back to the start.",
      ],
    },
    {
      title: "Doubting",
      body: [
        "Once you announce a move, anyone with a chip may doubt it. If you lied, you go back to the start and the doubter takes a chip from the table, if there is one. If you told the truth, the doubter pays a chip to the table and you move as announced.",
        "If nobody doubts, you move as announced, true or not.",
      ],
    },
    { title: "Winning", body: ["Everyone starts with 5 chips. The first racer home collects everything on the table plus 5 bonus chips. Then most chips wins."] },
  ],
  tips: ["A 5 is the rarest honest roll. Which is exactly why the truth can be so expensive to doubt."],
  options: { track: { label: "Track length", format: (v) => `${v} spaces` }, turn: { label: "Time to announce", format: seconds }, window: { label: "Time to doubt", format: seconds } },
};

export default info;
