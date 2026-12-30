import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "under-the-cup",
  name: "Under the Cup",
  kind: "death",
  tagline: "Everyone else hid the symbols. Who do you trust to tell you?",
  blurb:
    "Two duelists bet on a sun, moon or star hidden under each cup, and the rest of the table did the hiding. The betting rules squeeze whoever goes second, and every hider has picked a side.",
  minutes: "10–15 min",
  skills: ["Persuasion", "Risk", "Reading people"],
  rules: [
    {
      title: "Duelists and hiders",
      body: [
        "The first two seats are the duelists. Everyone else is a hider. Before the duel, each hider secretly puts a sun, moon or star under each of their cups, one cup per round, and secretly backs one of the duelists.",
        "With only two players, the house fills the cups at random.",
        "Hiders can whisper to anyone in the chat. Whether they tell the truth is up to them.",
      ],
    },
    {
      title: "Betting",
      body: [
        "Each round, one duelist bets first: at least 1 chip and no more than half of the rival's chips. The other must then stake at least twice that, or everything they have if that's less. The first bettor alternates every round.",
        "Each duelist also names a symbol, in secret. Then the cup is lifted: a right call returns three times the stake; a wrong one loses it.",
      ],
    },
    {
      title: "Winning",
      body: [
        "After the last round, or as soon as a duelist runs out of chips, the duelist with more chips wins. Every hider who backed the winner wins too.",
      ],
    },
  ],
  tips: [
    "As a hider, your cups are your bargaining chips. Information is worth most to the duelist who is behind.",
    "Going second is dangerous: you have to stake big. Betting first lets you set the price.",
  ],
  options: {
    rounds: { label: "Rounds" },
    chips: { label: "Starting chips" },
    turn: { label: "Time per bet", format: seconds },
  },
};

export default info;
