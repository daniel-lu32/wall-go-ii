import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "bean-jar",
  name: "Bean Jar",
  kind: "main",
  tagline: "Win the jar for your team. Keep the most beans for yourself.",
  blurb:
    "Two teams fill jars in secret, and only the loser's count is ever announced. Your team needs your beans to win; you need to keep them to be its hero. Somebody has to pay.",
  minutes: "10–20 min",
  skills: ["Teamwork", "Betrayal", "Bluffing"],
  rules: [
    {
      title: "Teams and beans",
      body: [
        "Players are split at random into two teams. Everyone starts with ten beans, and nobody else, not even a teammate, can see how many you have left.",
      ],
    },
    {
      title: "A round",
      body: [
        "Everyone secretly drops any number of their beans, including none, into their team's jar. The fuller jar wins a point for its team.",
        "The table is told only how many beans the losing team used. Equal jars score nothing. Dropped beans are gone for good.",
      ],
    },
    {
      title: "Winning",
      body: [
        "The first team to three points wins. On the winning team, the player with the most beans left comes first; on the losing team, the player with the fewest comes last.",
      ],
    },
  ],
  tips: [
    "Teammates can whisper plans in the chat. Nobody can check whether a teammate kept their word.",
    "The losing total is a clue: if they used 4 beans and you won with 6, the next round may be cheap.",
  ],
  options: {
    beans: { label: "Beans each" },
    target: { label: "Points to win" },
    turn: { label: "Time per round", format: seconds },
  },
};

export default info;
