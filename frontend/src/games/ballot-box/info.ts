import { type GameInfo } from "../common";

const info: GameInfo = {
  id: "ballot-box",
  name: "Ballot Box",
  kind: "main",
  tagline: "Run for office. Buy your votes. Hold the winner's chips.",
  blurb:
    "An election where every vote is for sale. Candidates hand out chips in their own colour, voters promise their support, and the polls tell everyone who's lying. When the ballots are counted, only the winner's chips are worth anything.",
  minutes: "5–12 min",
  skills: ["Negotiation", "Trust", "Persuasion"],
  rules: [
    {
      title: "Nominations",
      body: [
        "Everyone decides at once whether to stand. Each candidate gets twenty chips in their own colour. If fewer than two people stand, candidates are drafted at random.",
      ],
    },
    {
      title: "The campaign",
      body: [
        "Hand chips you hold to anyone you like. Candidates usually trade their chips for promises; anyone can pass chips on. Nobody else sees who gave what.",
        "Privately tell the pollsters who you'd vote for. Three opinion polls are published during the campaign. Candidates may drop out, but their chips become worthless.",
      ],
    },
    {
      title: "The vote",
      body: [
        "When the campaign ends, everyone casts a secret ballot for a candidate. Most votes wins; a tie is settled by drawing lots.",
        "You score one point for every chip of the winner's colour you hold, including the winner's own leftovers. The candidate with the fewest votes comes last, however many chips they hold.",
      ],
    },
  ],
  tips: [
    "A chip only pays if its candidate wins. Back the winner, not the most generous candidate.",
    "Polls are anonymous, so promises are cheap. Watch whether the numbers match what people tell you.",
  ],
  options: {
    minutes: { label: "Campaign length", format: (v) => `${v} min` },
  },
};

export default info;
