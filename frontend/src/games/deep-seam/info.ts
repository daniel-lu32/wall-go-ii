import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "deep-seam",
  name: "Deep Seam",
  kind: "main",
  tagline: "Dig for the crowd. Keep what's left. Three bombs and it's all gone.",
  blurb:
    "Crews take turns down the mine while everyone else places secret orders for ore. Dig deep enough to cover the orders and you keep the surplus; fall short and you keep everything; hit three bombs and you keep nothing. Watchers want paying, but the greediest order goes to the most modest.",
  minutes: "6–10 min",
  skills: ["Push your luck", "Reading the room", "Greed control"],
  rules: [
    {
      title: "Crews and orders",
      body: [
        "Players are split into crews of about three. Crews take turns at the seam (two turns each by default).",
        "Before a crew digs, every other player secretly orders an amount of ore from 0 to 50.",
      ],
    },
    {
      title: "Digging",
      body: [
        "The crew draws ore one piece at a time from a bag (gold is worth 5, silver 3, copper 1) and can stop whenever it likes. The bag also holds bombs: a third bomb collapses the tunnel.",
      ],
    },
    {
      title: "Settling up",
      body: [
        "Collapse: the crew gets nothing, and every order is paid by the bank.",
        "If the haul covers the total of all orders, every order is paid and the crew splits what's left. If it falls short, no orders are paid and the crew splits the whole haul.",
        "Whenever orders are paid, the biggest order is handed over to whoever ordered the least. Most ore at the end wins.",
      ],
    },
  ],
  tips: ["The crew does best by stopping just short of everyone's orders. So what did everyone order?"],
  options: { rounds: { label: "Turns per crew" }, turn: { label: "Time per move", format: seconds } },
};

export default info;
