"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";

type Hist = { round: number; defender: number; team: number; call: "cross" | "none" | null; crossed: number[]; result: string; free: number | null; gains?: Record<string, number> };
type V = {
  phase: "draft" | "cross" | "free" | "done";
  round: number;
  rounds: number;
  team: (number | null)[];
  members: number[][];
  teamNames: string[];
  picker: number | null;
  pool: number[];
  points: number[];
  crossings: number[];
  out: boolean[];
  totals: number[];
  callsLeft: number[];
  schedule: { seat: number; team: number }[];
  defender: number | null;
  dteam: number | null;
  forced: boolean;
  decided: number[];
  teamChoices: Record<string, boolean>;
  myCall: "cross" | "none" | null;
  freeEligible: number[];
  history: Hist[];
  time: number;
};

const TEAM_STYLE = [
  { chip: "bg-gold-300 text-ink-950", ring: "ring-gold-300", text: "text-gold-200", panel: "bg-[linear-gradient(160deg,rgb(229_198_126/.22),rgb(0_0_0/.25))]" },
  { chip: "bg-garnet-600 text-gold-50", ring: "ring-garnet-400", text: "text-garnet-300", panel: "bg-[linear-gradient(160deg,rgb(178_34_52/.3),rgb(0_0_0/.25))]" },
];

export default function NightCrossingView({ view, seat, act }: ViewProps<V>) {
  const myTeam = seat !== null ? view.team[seat] : null;
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const attacking = view.phase === "cross" && myTeam !== null && myTeam !== view.dteam;
  const canCross = attacking && seat !== null && !view.out[seat] && !view.decided.includes(seat);
  const defending = view.phase === "cross" && seat === view.defender;
  const canCall = defending && view.myCall === null;
  const captainFree = view.phase === "free" && view.dteam !== null && seat === view.members[1 - view.dteam][0];
  const picking = view.phase === "draft" && seat === view.picker;
  const mine = !view.finished && (canCross || canCall || captainFree || picking);
  useSoundOn(`${view.phase}.${view.round}`, "turn", mine);
  useSoundOn(view.history.length, "flip");

  const status = (() => {
    if (view.finished) {
      const [a, b] = view.totals;
      return a === b ? `A dead heat, ${a}–${b}.` : `Team ${view.teamNames[a > b ? 0 : 1]} wins, ${Math.max(a, b)}–${Math.min(a, b)}.`;
    }
    if (view.phase === "draft") return picking ? "Pick a teammate." : `${name(view.picker ?? 0)} is picking…`;
    if (view.phase === "free") return captainFree ? "Choose who walks across for free." : "The captain is choosing a free crossing…";
    if (defending) {
      if (view.forced) return "Your team is out of calls: nobody crossed, officially.";
      return view.myCall ? `You called ${view.myCall === "cross" ? "“Crossed!”" : "“Nobody crossed”"}. Lights on soon…` : "Listen in the dark… Did anyone cross?";
    }
    if (attacking) {
      if (seat !== null && view.out[seat]) return "You were caught earlier. Watch your teammates.";
      if (canCross) return view.forced ? "Their defender can't call it. Walk across!" : "Cross the line, or stay back?";
      return view.teamChoices[String(seat)] ? "You're creeping across…" : "You stay back. Waiting…";
    }
    return `${name(view.defender ?? 0)} is defending for your team…`;
  })();

  const last = view.history[view.history.length - 1];

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.phase === "draft" ? "The draft" : `Round ${Math.min(view.round, view.rounds)} of ${view.rounds}`}</span>
          <span>first to the most points</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {[0, 1].map((t) => (
            <div key={t} className={`rounded-2xl p-3 ${TEAM_STYLE[t].panel} ${view.dteam === t ? "ring-1 ring-white/25" : ""}`}>
              <div className="flex items-baseline justify-between">
                <span className={`font-display text-sm font-bold tracking-[0.2em] ${TEAM_STYLE[t].text}`}>{view.teamNames[t].toUpperCase()}</span>
                <span className="font-display text-2xl font-black text-gold-50">{view.totals[t]}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[10px] uppercase tracking-widest text-gold-200/70">
                calls left
                {Array.from({ length: Math.max(0, view.callsLeft[t]) }, (_, k) => (
                  <span key={k} className="size-2 rounded-full bg-gold-300 shadow-[0_0_6px_#f6d77f]" />
                ))}
                {view.callsLeft[t] <= 0 && view.phase !== "draft" && <span className="text-garnet-300">none</span>}
              </div>
              <ul className="mt-2 space-y-1">
                {view.members[t].map((i, k) => (
                  <li key={i} className={`flex items-center gap-1.5 text-sm ${view.out[i] ? "opacity-50" : ""}`}>
                    <Avatar name={view.seats[i].name} bot={view.seats[i].bot} size={22} />
                    <span className={`truncate text-gold-50 ${view.out[i] ? "line-through" : ""}`}>{name(i)}</span>
                    {k === 0 && <span className="text-[10px] text-gold-300">★</span>}
                    {view.defender === i && <span className="rounded bg-black/30 px-1 text-[9px] uppercase tracking-wider text-gold-100">defending</span>}
                    <span className="ml-auto text-xs text-gold-100">{view.points[i]}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {view.phase === "draft" && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {view.pool.map((i) =>
              picking ? (
                <FeltButton key={i} tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "pick", target: i })}>
                  Pick {view.seats[i].name}
                </FeltButton>
              ) : (
                <span key={i} className="flex items-center gap-1.5 rounded-full bg-black/25 py-1 pl-1 pr-3 text-sm text-gold-100">
                  <Avatar name={view.seats[i].name} bot={view.seats[i].bot} size={22} />
                  {name(i)}
                </span>
              ),
            )}
          </div>
        )}

        {view.phase !== "draft" && (
          <div className="relative mt-4 overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_center,#2a1d1a,#0b0807)] p-4">
            <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 border-l-2 border-dashed border-gold-300/80 shadow-[0_0_18px_#f6d77f]" />
            <div className="relative grid min-h-28 grid-cols-2 items-center">
              <div className="flex flex-col items-center gap-1">
                {view.defender !== null ? (
                  <>
                    <Avatar name={view.seats[view.defender].name} bot={view.seats[view.defender].bot} size={40} />
                    <span className="text-xs text-gold-100">{name(view.defender)}</span>
                    <span className="text-[10px] uppercase tracking-widest text-gold-200/60">in the chair</span>
                  </>
                ) : last ? (
                  <span className="text-xs text-gold-200/60">round {last.round}: {name(last.defender)} defended</span>
                ) : null}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {view.phase === "cross" &&
                  view.dteam !== null &&
                  view.members[1 - view.dteam]
                    .filter((i) => !view.out[i])
                    .map((i) => {
                      const choice = view.teamChoices[String(i)];
                      return (
                        <span key={i} className="flex flex-col items-center gap-0.5">
                          <span className={view.decided.includes(i) ? "" : "opacity-50"}>
                            <Avatar name={view.seats[i].name} bot={view.seats[i].bot} size={30} />
                          </span>
                          <span className="text-[10px] text-gold-100">{name(i)}</span>
                          {choice !== undefined && <span className={`text-[9px] font-bold uppercase ${choice ? "text-gold-300" : "text-gold-200/50"}`}>{choice ? "crossing" : "staying"}</span>}
                        </span>
                      );
                    })}
                {view.phase !== "cross" && last && (
                  <span className="text-center text-xs text-gold-100">
                    {last.crossed.length ? `${last.crossed.map(name).join(", ")} crossed` : last.free !== null ? `${name(last.free)} crossed free` : "nobody crossed"}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={mine} deadline={view.deadline} total={view.phase === "free" ? Math.max(15, Math.floor(view.time / 2)) : view.time} />

        {canCross && (
          <div className="mt-4 flex justify-center gap-3">
            <FeltButton onClick={() => act({ type: "cross", cross: true })}>Cross the line</FeltButton>
            <FeltButton tone="ghost" onClick={() => act({ type: "cross", cross: false })}>
              Stay back
            </FeltButton>
          </div>
        )}
        {canCall && !view.forced && (
          <div className="mt-4 flex justify-center gap-3">
            <FeltButton tone="garnet" onClick={() => act({ type: "call", call: "cross" })}>
              Crossed! ({view.callsLeft[view.dteam ?? 0]} left)
            </FeltButton>
            <FeltButton tone="ghost" onClick={() => act({ type: "call", call: "none" })}>
              Nobody crossed
            </FeltButton>
          </div>
        )}
        {captainFree && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {view.freeEligible.map((i) => (
              <FeltButton key={i} className="h-9 px-3 text-sm" onClick={() => act({ type: "free", target: i })}>
                Send {name(i)} (+{view.crossings[i] + 1})
              </FeltButton>
            ))}
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="Order of defence">
          <ol className="flex flex-wrap gap-1.5">
            {view.schedule.map((s, k) => (
              <li
                key={k}
                className={`flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 text-xs ${k + 1 === view.round && !view.finished ? "ring-2 ring-ink-700" : ""} ${k + 1 < view.round || view.finished ? "opacity-50" : ""} ${s.team === 0 ? "bg-gold-100 text-ink-800" : "bg-garnet-300/30 text-garnet-800"}`}
              >
                <Avatar name={view.seats[s.seat].name} bot={view.seats[s.seat].bot} size={18} />
                {name(s.seat)}
              </li>
            ))}
          </ol>
        </SideList>
        {view.history.length > 0 && (
          <SideList title="Rounds">
            <ul className="space-y-1.5 text-sm text-ink-700">
              {[...view.history].reverse().map((h) => (
                <li key={h.round} className="rounded-xl bg-paper-100 px-2 py-1.5">
                  <span className="mr-1 text-xs text-ink-400">R{h.round}</span>
                  {name(h.defender)} {h.call === "cross" ? "called “Crossed!”" : h.call === "none" ? "said nobody crossed" : "had nobody to face"}
                  {h.result === "caught" && <> · <b className="text-garnet-600">{h.crossed.map(name).join(", ")} caught</b></>}
                  {h.result === "scored" && (
                    <>
                      {" "}
                      · <b className="text-jade-600">{h.crossed.map((a) => `${name(a)} +${h.gains?.[String(a)] ?? 0}`).join(", ")}</b>
                    </>
                  )}
                  {h.result === "free" && h.free !== null && (
                    <>
                      {" "}
                      · free crossing: <b className="text-jade-600">{name(h.free)} +{h.gains?.[String(h.free)] ?? 0}</b>
                    </>
                  )}
                  {h.result === "quiet" && <span className="text-ink-500"> · quiet</span>}
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
