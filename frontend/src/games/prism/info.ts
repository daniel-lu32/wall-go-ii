import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "prism",
  name: "Prism",
  kind: "death",
  tagline: "Four colours, four values, and traders who choose what you get.",
  blurb:
    "Build a hand of four cards in four colours with four different values. Reveal one card at a time, and between reveals trade your hidden cards with traders who can't refuse you but decide what you get back.",
  minutes: "10–20 min",
  skills: ["Planning", "Persuasion", "Luck management"],
  rules: [
    {
      title: "The cards",
      body: [
        "41 cards: 1 to 10 in red, green, blue and yellow, plus a single grey 0.",
        "The first two seats are the duelists, with four cards each. Every other player is a trader with three cards; with just two players, three house traders deal from the deck.",
        "Traders secretly back one duelist and win if that duelist wins.",
      ],
    },
    {
      title: "Reveal and trade",
      body: [
        "Both duelists reveal one card at the same time. Then, taking turns, each may trade face-down cards one at a time: offer a card to a trader, who can't refuse but chooses which of their cards to hand back.",
        "Each duelist must trade exactly once with every trader before the game ends. Then the next card is revealed, and so on, until all four are face up.",
      ],
    },
    {
      title: "Winning",
      body: [
        "A prism is four cards of four different colours and four different values. A prism beats no prism; between two prisms, the higher total wins; otherwise the higher cards win.",
        "Whoever holds the grey 0 at the end loses outright.",
      ],
    },
  ],
  tips: [
    "Reveal the cards you are sure to keep first. Face-down cards are your only trading stock.",
    "A trader backing your rival will gladly hand you the grey 0. Ask around before you offer.",
  ],
  options: { turn: { label: "Time per move", format: seconds } },
};

export default info;
