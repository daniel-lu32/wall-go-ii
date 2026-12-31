import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "benefactors",
  name: "Benefactors",
  kind: "main",
  tagline: "Make the biggest investment nobody matched. Never give the least.",
  blurb:
    "Everyone has a purse of 100 and a reputation to build. Each round, split some of it between an investment and a donation, in secret. The boldest unmatched investor takes a crown, and the stingiest donor is branded a miser. Purses stay hidden; only the crowns and marks are announced.",
  minutes: "5–8 min",
  skills: ["Budgeting", "Bluffing", "Timing"],
  rules: [
    {
      title: "Pledging",
      body: [
        "Each round, everyone secretly pledges an investment and a donation from their purse of 100. Both are spent, whatever happens.",
        "You only learn the crowns and the marks. Nobody else's purse or pledges are shown until the end.",
      ],
    },
    {
      title: "Crowns and marks",
      body: [
        "Top Investor: the largest investment that nobody else matched earns a crown. If the top amount is tied, the next-largest unmatched one takes it.",
        "Miser: whoever donated the least gets a miser mark, every one of them if tied, unless they took the crown that round.",
      ],
    },
    {
      title: "Winning",
      body: ["After the last round, most crowns wins. Ties go to fewer miser marks, then to the bigger purse left over. Most miser marks comes last."],
    },
  ],
  tips: ["Everyone saves for the last rounds. That's when a modest investment can slip through."],
  options: {
    rounds: { label: "Rounds", format: (v) => `${v} rounds` },
    turn: { label: "Time per round", format: seconds },
  },
};

export default info;
