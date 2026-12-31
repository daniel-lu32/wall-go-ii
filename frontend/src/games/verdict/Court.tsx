export const ROLE: Record<string, { label: string; icon: string; side: "citizens" | "criminals"; blurb: string }> = {
  citizen: { label: "Citizen", icon: "⚖️", side: "citizens", blurb: "Seat clean juries. Three guilty verdicts win it." },
  leader: { label: "Citizen Leader", icon: "🎖️", side: "citizens", blurb: "You know the criminals, all but their Boss. Guide the court, but stay hidden: if the criminals lose, they get one guess at who you are." },
  criminal: { label: "Criminal", icon: "🎭", side: "criminals", blurb: "Get onto juries and vote not guilty. Three acquittals win it. You know your fellow criminals, but not the Boss." },
  boss: { label: "Criminal Boss", icon: "🕴️", side: "criminals", blurb: "You know every criminal; none of them know you. If the citizens lose, they get one guess at who you are." },
};

export function Gavel({ filled, kind }: { filled: boolean; kind: "guilty" | "acquit" }) {
  const colour = kind === "guilty" ? "#9b1c31" : "#2f7d5a";
  return (
    <span
      className={`inline-flex size-8 items-center justify-center rounded-full text-sm font-black ring-2 ${filled ? "text-paper-50" : "text-transparent"}`}
      style={{ background: filled ? colour : "rgba(0,0,0,.2)", borderColor: colour, boxShadow: `inset 0 0 0 2px ${colour}` }}
    >
      {kind === "guilty" ? "G" : "N"}
    </span>
  );
}
