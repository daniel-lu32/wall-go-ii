import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "pink-slip",
  name: "Pink Slip",
  kind: "main",
  tagline: "Secret jobs, three departments, and a CEO nobody dares to fire.",
  blurb:
    "Everyone holds a secret job in a five-level company. Pick a department each round, then fire anyone below you who happens to be there. Try to fire the CEO, though, and security walks you out. Everyone has their own idea of a good day at the office.",
  minutes: "10–15 min",
  skills: ["Deduction", "Bluffing", "Alliances"],
  rules: [
    {
      title: "Jobs",
      body: [
        "Each player is dealt a secret job with a rank (1 is the CEO, 5 is the bottom), a home department (Sales, Accounts or Research, or none) and a goal. The full staff list, with every goal, is public. Who holds which job is not.",
        "Before round 1, everyone reads one colleague's personnel file. The Mole's file always shows some other job.",
      ],
    },
    {
      title: "Each round",
      body: [
        "Move: talk, then everyone secretly picks a department. If you spent last round outside your home department, you must go back. Then everyone's location is shown.",
        "Review: anyone may try to fire one colleague in the same department. It only works on someone strictly below you. Anyone who tries to fire the CEO is fired instead, except the Whistleblower, who can fire only the CEO. Firings resolve from the top of the company down, so a fired player's own decision doesn't happen.",
      ],
    },
    {
      title: "Winning",
      body: [
        "Fired players' jobs are announced. After the last round, everyone whose goal is met wins together. Some goals need you to keep your job, and some don't.",
      ],
    },
  ],
  tips: ["The CEO can't be fired by anyone but the Whistleblower. So who is the CEO?"],
  options: {
    rounds: { label: "Rounds" },
    talk: { label: "Talk time", format: seconds },
    review: { label: "Review time", format: seconds },
  },
};

export default info;
