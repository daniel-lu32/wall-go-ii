import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "mirror-siege",
  name: "Mirror Siege",
  kind: "death",
  tagline: "Bend a laser around the board and into the enemy king.",
  blurb:
    "A duel of mirrors. Move and turn your knights to steer your laser, shield your king, and break the other side's defences. Both lasers fire after every turn, so every move counts twice.",
  minutes: "10–25 min",
  skills: ["Geometry", "Foresight"],
  rules: [
    {
      title: "The pieces",
      body: [
        "Each side has a king, a laser fixed in its corner, five triangle knights, two square knights and a splitter.",
        "A triangle knight has one mirrored diagonal face: a beam that hits it turns 90°. A square knight has one mirrored side: a beam that hits it head-on goes straight back. A knight hit anywhere else is destroyed.",
        "The splitter is a two-sided diagonal window: the beam both reflects off it and carries straight on. It can't be destroyed.",
      ],
    },
    {
      title: "A turn",
      body: [
        "Either move one of your pieces one square in any direction (diagonals too) onto an empty square, or turn one piece 90°. The laser can turn but never moves; the king can move but has nothing to turn.",
        "After every turn, both lasers fire. Any knight struck on an unmirrored side is removed, whoever it belongs to.",
      ],
    },
    {
      title: "Winning",
      body: [
        "If a beam hits a king, from any side and from either laser, that king's owner loses. Both kings hit at once is a draw, and so is reaching the move limit.",
      ],
    },
  ],
  tips: [
    "Your own laser can hit your own king. Trace both beams before you commit.",
    "Splitters are indestructible and send the beam two ways. They make excellent cornerstones.",
  ],
  options: {
    turn: { label: "Time per move", format: seconds },
    limit: { label: "Move limit (both players)", format: (v) => `${v} moves` },
  },
};

export default info;
