import { seconds, type GameInfo } from "../common";

const info: GameInfo = {
  id: "apex",
  name: "Apex",
  kind: "main",
  tagline: "A secret animal, four habitats, and a food chain with teeth.",
  blurb:
    "Everyone is dealt a secret animal with its own place on the food chain, its own home and its own goal. Move between habitats, hunt what's below you, and stay clear of what's above. Many can win; few do.",
  minutes: "15–25 min",
  skills: ["Hidden roles", "Deduction", "Negotiation"],
  rules: [
    {
      title: "Your animal",
      body: [
        "Each player gets a secret animal. The chart beside the board shows every animal in play: its rank on the food chain (1 is the top), its home habitat and its goal.",
        "Before the first round, peek at one player to learn their animal. Beware: whoever peeks at the Chameleon sees something else.",
      ],
    },
    {
      title: "Moving",
      body: [
        "Each round, talk it over, then secretly pick one of four habitats: Plains, River, Sky or Forest. When everyone has chosen, all locations are revealed.",
        "If you spend a round away from home, you must go back home the round after. The Duck has no home and roams freely.",
      ],
    },
    {
      title: "Hunting",
      body: [
        "Animals that can attack may pick one animal in their habitat. An attack only works on an animal strictly lower on the chain. A failed attack teaches you something but harms no one. The one exception: the Mouse can bite the Lion.",
        "Attacks resolve from the top of the chain down, so an animal that is caught doesn't get its own meal. Fallen animals are announced along with what they were.",
        "The Lion, Crocodile and Eagle starve if they go two rounds in a row without a meal.",
      ],
    },
    {
      title: "Winning",
      body: [
        "After the last round, everyone whose goal is met wins, alive or not if their goal allows it. The Crow names a champion by the end of round 2 and wins if they win.",
      ],
    },
  ],
  tips: [
    "Your peek is your best information. Pick someone who can hurt you, or someone you need.",
    "Anyone who spent last round away has to go home now, and that tells everyone where home is.",
  ],
  options: {
    rounds: { label: "Rounds" },
    talk: { label: "Talk and move", format: seconds },
    hunt: { label: "Time to hunt", format: seconds },
  },
};

export default info;
