import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "graveyard-dash",
  name: "Graveyard Dash",
  kind: "main",
  tagline: "Back two monsters. Then push them with everyone else's coins.",
  blurb:
    "Five monsters race to the cemetery gate. Everyone secretly backs two; the coins of the other three go into a shared box, and every round the box is dealt out again. Put coins on Move 1, Move 2 and Move 4: the monster with the most coins on a square moves that far.",
  minutes: "5–10 min",
  skills: ["Bluffing", "Coordination", "Reading the room"],
  rules: [
    {
      title: "Backing",
      body: ["Before the race, secretly back two of the five monsters. Your coins for the other three go into the shared box, so the box holds more coins of the monsters fewer people backed."],
    },
    {
      title: "A round",
      body: [
        "The box is shuffled and dealt out, three coins to everyone. Put each of your coins on Move 1, Move 2 or Move 4.",
        "On each square, the monster with the most coins moves that many spaces (Move 1 first, then 2, then 4). If two monsters tie for most, the move goes to the next monster down with a count all of its own; if nobody has one, nobody moves.",
      ],
    },
    {
      title: "The finish",
      body: [
        "The race ends the moment a monster passes through the gate, 15 spaces from the start. Backers score 3 for the winner, 2 for second and 1 for third (monsters level on the track share a place).",
        "Highest score wins; everyone's backing is revealed at the end.",
      ],
    },
  ],
  tips: ["A rival's coin on Move 4 can be a gift, or a tie-breaker that stops their monster cold."],
  options: { turn: { label: "Time per round", format: seconds } },
};

export default info;
