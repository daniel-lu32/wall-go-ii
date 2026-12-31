import type { GameInfo } from "../common";

const info: GameInfo = {
  id: "changing-hands",
  name: "Changing Hands",
  kind: "main",
  tagline: "Trade identities. Don't be caught holding the Convict.",
  blurb:
    "Everyone draws a secret identity: mostly Commoners, a few Nobles, and one Convict. Official trades score points and let you check what you got. Quiet swaps score nothing, and nobody can check. When time runs out, whoever holds the Convict card is caught.",
  minutes: "6–10 min",
  skills: ["Negotiation", "Bluffing", "Tracking"],
  rules: [
    {
      title: "Cards",
      body: ["About half the table are Commoners, about a third Nobles, and one player holds the Convict card. You see your own card at the start; nobody else's."],
    },
    {
      title: "Official trades",
      body: [
        "Offer an official trade to someone; if they accept, you swap cards and both of you see the card you received. You can trade officially with each player only once.",
        "Scoring: a Noble trading with a Commoner earns 1 point; the Convict trading with a Commoner earns 2. Everyone sees that an official trade happened, but not what changed hands, and points stay secret until the end.",
      ],
    },
    {
      title: "Quiet swaps",
      body: ["A quiet swap trades cards with no points and no check: neither of you finds out what you received. You can swap quietly as often as you like, and nobody else is told."],
    },
    {
      title: "The end",
      body: [
        "When time runs out, whoever holds the Convict is caught and finishes last. The last player to hand the Convict over in an official trade earns 3 bonus points. Otherwise, most points wins.",
      ],
    },
  ],
  tips: ["A Noble who trades with a Commoner hands their nobility away. Score, then chase it back."],
  options: { minutes: { label: "Length", format: (v) => `${v} min` } },
};

export default info;
