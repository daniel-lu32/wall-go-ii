import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "turf-war",
  name: "Turf War",
  kind: "main",
  tagline: "Back the bigger gang, bet on a stalemate, or beg for scraps. Say one thing, do another.",
  blurb:
    "Every night a pot of coins goes to whoever runs the street. Everyone announces a side, then picks one in secret: one of two gangs, the police, or the beggars. Crowd into the winning gang and the shares shrink to nothing; split the gangs evenly and the police clean up. Lying is allowed, but a liar who comes away empty-handed pays for it.",
  minutes: "10–15 min",
  skills: ["Bluffing", "Majorities", "Reading the room"],
  rules: [
    {
      title: "Each night",
      body: [
        "A pot of coins is on the table (4 by default, plus anything left over from the night before). Everyone starts with 2 coins.",
        "First, everyone declares a side in front of the table: Vipers, Wolves, Police or Beggars. Then everyone picks a side in secret. The picks are revealed together.",
      ],
    },
    {
      title: "Who takes the pot",
      body: [
        "If one gang (Vipers or Wolves) has more members than the other, that gang splits the pot evenly.",
        "If the gangs are the same size (none at all counts as level), the Police split it.",
        "Beggars share whatever the winners can't split evenly, and the whole pot if nobody is there to take it. Coins that still can't be shared stay on the table for the next night.",
      ],
    },
    {
      title: "Lies and gifts",
      body: [
        "You may pick a different side from the one you declared, but if you do (or if you stay silent) and earn nothing that night, you pay one coin into the next pot.",
        "Twice in the game (after the third and seventh nights by default) everyone may hand one coin to another player. After the last night, the player with the most coins wins.",
      ],
    },
  ],
  tips: [
    "A gang only wins if it's bigger, but every extra member shrinks the shares. Four coins split five ways is nothing, and then it all goes to the beggars.",
    "Declarations are cheap talk. Watch who lied last night.",
  ],
  options: { rounds: { label: "Nights" }, pot: { label: "Coins per night" }, talk: { label: "Time to declare", format: seconds } },
};

export default info;
