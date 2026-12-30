import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "night-crossing",
  name: "Night Crossing",
  kind: "main",
  tagline: "Lights out. Cross the line, or catch whoever does.",
  blurb:
    "Two teams take turns in the dark. One player guards a line while the other team decides who sneaks across. Call it right and the crossers are out; call it wrong and they score.",
  minutes: "10–20 min",
  skills: ["Mind games", "Teamwork", "Bluffing"],
  rules: [
    {
      title: "Teams",
      body: [
        "The first two seats are captains. They take turns picking teammates (or teams are dealt at random, if the host prefers). Every player defends exactly once; teams take turns defending.",
      ],
    },
    {
      title: "A round",
      body: [
        "Lights out. Every player on the attacking team who is still in secretly chooses to cross the line or stay back. Attackers can see each other's choices.",
        "At the same time, the defender calls either “Crossed!” or “Nobody crossed”.",
      ],
    },
    {
      title: "Outcomes",
      body: [
        "Crossed, and called: every crosser is caught and out of the attack for the rest of the game, keeping any points.",
        "Crossed, not called: each crosser scores 1 for their first successful crossing, 2 for their second, 3 for their third…",
        "Nobody crossed, and none called: nothing happens. Nobody crossed, but a crossing was called: the attacking captain sends one teammate across for free, scoring as usual.",
      ],
    },
    {
      title: "The limit",
      body: [
        "A team can call “Crossed!” at most one time fewer than it has players. When a team runs out of calls, its defender has to say nobody crossed, and everyone knows it.",
        "After every player has defended, the team with more points wins.",
      ],
    },
  ],
  tips: [
    "A free crossing is worth the most for a player who has crossed before. Captains, choose with care.",
    "Counting calls matters. When the other team is out of calls, everyone should cross.",
  ],
  options: {
    teams: { label: "Teams", format: (v) => (v === "draft" ? "Captains pick" : "Random") },
    time: { label: "Time per round", format: seconds },
  },
};

export default info;
