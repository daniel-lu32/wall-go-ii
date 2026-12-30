import { type GameInfo } from "../common";

const info: GameInfo = {
  id: "parliament",
  name: "Parliament",
  kind: "main",
  tagline: "Write the laws that make your secret chips worth something.",
  blurb:
    "Everyone holds four secret chips and a secret personal bill. Table laws, win the vote, and rewrite what everything is worth. Only seven laws can stand at once, and a seal can force any bill through or kill it.",
  minutes: "5–12 min",
  skills: ["Persuasion", "Voting blocs", "Hidden information"],
  rules: [
    {
      title: "Chips and bills",
      body: [
        "You draw four secret chips in red, blue, green and yellow. Each chip is worth 1 point until the law says otherwise.",
        "You also hold a secret personal bill: a 6-point bonus if the law ends up a certain way, such as 'if no law mentions green'.",
      ],
    },
    {
      title: "Lawmaking",
      body: [
        "Table up to four bills, each built from a template: a chip colour's value, bonuses for the most or fewest of a colour, for pairs, for having none, or for a full set. Bills reach the floor one at a time.",
        "Everyone votes: Approve, Oppose, or spend a seal to Sign (force it through) or Veto (kill it). If both are used, more seals wins, and a tie voids them all. Otherwise a bill passes on more approvals than oppositions. You start with one seal and earn another each time one of your bills becomes law.",
        "A new law on the same subject (same template and colour) replaces the old one. Only seven laws stand at once: an eighth repeals the oldest.",
      ],
    },
    {
      title: "Scoring",
      body: ["When the session ends, chips are scored under the laws in force, plus 6 if your personal bill is met. Highest total wins."],
    },
  ],
  tips: ["Nobody can see your chips. A law that helps you had better sound like it helps them too."],
  options: {
    minutes: { label: "Session length", format: (v) => `${v} min` },
  },
};

export default info;
