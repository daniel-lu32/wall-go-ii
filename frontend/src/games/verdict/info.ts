import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "verdict",
  name: "Verdict",
  kind: "main",
  tagline: "Seat the jury. One not-guilty vote and the defendant walks.",
  blurb:
    "Citizens want convictions; a hidden handful of criminals want acquittals. Each trial a foreman picks a jury and the table votes to seat it. One quiet not-guilty is all it takes. The citizens' Leader knows most of the criminals, and the criminals' Boss is hiding from everyone.",
  minutes: "10–15 min",
  skills: ["Deduction", "Persuasion", "Hidden roles"],
  rules: [
    {
      title: "Roles",
      body: [
        "Most players are citizens; about a third are criminals. One citizen is the Leader, who knows who the criminals are, except their Boss.",
        "Criminals know each other, but not the Boss. The Boss knows all the criminals.",
      ],
    },
    {
      title: "A trial",
      body: [
        "The foreman (it rotates) picks a jury of the size shown for that trial. Everyone then votes, openly, to seat it or disband it. A majority seats it; otherwise the next foreman tries. Five disbanded juries in a row count as an acquittal.",
        "A seated jury votes in secret. Citizens always vote guilty; criminals choose. A single not-guilty vote acquits, and the number of not-guilty votes is announced.",
      ],
    },
    {
      title: "Winning",
      body: [
        "Three guilty verdicts win it for the citizens; three acquittals for the criminals.",
        "Then the losing side gets one last chance. If the criminals lost, they name who they think the Leader is. If the citizens lost, they name the Boss. Name the right person and that side wins instead.",
      ],
    },
  ],
  tips: ["If you're the Leader, never be right too often. The criminals are watching your votes as closely as you're watching theirs."],
  options: { turn: { label: "Time per vote", format: seconds } },
};

export default info;
