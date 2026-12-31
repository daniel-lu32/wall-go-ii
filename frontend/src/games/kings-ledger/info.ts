import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "kings-ledger",
  name: "The King's Ledger",
  kind: "main",
  tagline: "Loyalists keep the books. Hidden rebels cook them.",
  blurb:
    "Two ledgers must be filled with digits that never go down, without either total breaking the limit. Everyone takes a secret turn in the counting room; entries are anonymous. About a third of the table are rebels trying to break the books. Each round you elect a King, who throws two suspects in jail.",
  minutes: "12–18 min",
  skills: ["Hidden roles", "Deduction", "Persuasion"],
  rules: [
    {
      title: "Sides",
      body: ["About a third of the players are rebels, who know each other. Everyone else is a loyalist and knows nothing."],
    },
    {
      title: "Counting",
      body: [
        "Each round, every player not in jail enters the counting room alone, in a secret random order. You know only your own entrant number.",
        "In the room you draw four digits and write one on Ledger A or B. A ledger never goes down: each digit must be at least the one before it. If nothing fits, you write nothing. Everyone sees the digit and your entrant number, not your name.",
      ],
    },
    {
      title: "The court",
      body: [
        "After the counting, you may claim which entrant you were (you can lie), then everyone not in jail votes for a King. The King sends two players to jail: they skip the next round's counting and votes.",
      ],
    },
    {
      title: "Winning",
      body: [
        "If both ledgers fill up without either total going over the limit, the loyalists win.",
        "If a ledger breaks the limit, there's one last vote for a final King, who jails two players. If both are rebels, the loyalists win anyway; otherwise the rebels win.",
      ],
    },
  ],
  tips: ["Two people claiming the same entrant number means at least one of them is lying. If one of them is you, you know which."],
  options: { turn: { label: "Time in the room", format: seconds }, talk: { label: "Time for the court", format: seconds } },
};

export default info;
