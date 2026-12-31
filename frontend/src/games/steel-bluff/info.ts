import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "steel-bluff",
  name: "Steel and Bluff",
  kind: "main",
  tagline: "Two teams, two hidden Leaders, and claims nobody has to prove.",
  blurb:
    "Arm each hand with a sword, a shield, or nothing at all. Then take turns attacking the other team, naming the hand that holds your sword. Call the bluff, or raise a shield and hope they don't call yours. The team whose Leader falls loses.",
  minutes: "6–12 min",
  skills: ["Bluffing", "Teamwork", "Deduction"],
  rules: [
    {
      title: "Teams and arms",
      body: [
        "Players split into Gold and Crimson. Each team has a secret Leader: teammates know who it is, the other team doesn't.",
        "Everyone secretly arms their left and right hands with a sword, a shield, or nothing. Each team shares one sword and one shield per player, so agree on who carries what.",
      ],
    },
    {
      title: "Attacking",
      body: [
        "Teams take turns. The attacker names a standing enemy and the hand holding their sword. It doesn't have to be true.",
        "The target can call the bluff: if there's no sword in that hand, the attacker falls; if there is, the target falls. Or the target raises a shield in one hand (also maybe a bluff), or simply takes the blow and falls.",
        "If a shield goes up, the attacker can call it the same way, or let the shield take the blow. Any shield, real or not, breaks after three blows.",
      ],
    },
    {
      title: "Winning",
      body: ["The team whose Leader falls loses. A fallen player's arms are revealed. After 40 attacks, the bigger team wins."],
    },
  ],
  tips: ["A Leader who never gets attacked looks just like a Leader nobody's found yet."],
  options: { turn: { label: "Time per move", format: seconds }, arm: { label: "Time to arm", format: seconds } },
};

export default info;
