"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Coins, GOODS, GoodCard } from "./Goods";

type Offer = { id: number; from: number; to: number; give: number[]; get: number[]; giveCoins: number; getCoins: number };
type V = {
  items: { name: string; size: number }[];
  bombsTotal: number;
  bombsInPlay: number;
  hand: number[] | null;
  coins: number | null;
  offersIn: Offer[];
  offersOut: Offer[];
  deals: { a: number; b: number; t: number }[];
  ledger: string[];
  done: number[];
  endsAt: number;
  minutes: number;
  defuseCost: number;
  bonus: { set: number; bombs: number };
  reason: "set" | "bombs" | "time" | "agreed" | null;
  winners: number[];
  losers: number[];
  prize: number | null;
  hands: number[][] | null;
  allCoins: number[] | null;
};

function Bundle({ cards, coins, names }: { cards: number[]; coins: number; names: string[] }) {
  const parts = cards.map((c, k) => ({ c, k })).filter((x) => x.c > 0);
  if (!parts.length && !coins) return <span className="text-xs italic text-gold-200/60">nothing</span>;
  return (
    <span className="flex flex-wrap items-center gap-2.5">
      {parts.map(({ c, k }) => (
        <GoodCard key={k} name={names[k]} count={c} size="sm" />
      ))}
      {coins > 0 && <Coins n={coins} className="text-sm font-bold text-gold-100" />}
    </span>
  );
}

function Stepper({ value, max, onChange }: { value: number; max: number; onChange: (v: number) => void }) {
  return (
    <span className="flex items-center gap-0.5">
      <button className="size-6 rounded bg-black/30 text-gold-100 disabled:opacity-25" disabled={value <= 0} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span className={`w-5 text-center text-sm font-bold ${value ? "text-gold-50" : "text-gold-200/40"}`}>{value}</span>
      <button className="size-6 rounded bg-black/30 text-gold-100 disabled:opacity-25" disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </span>
  );
}

export default function CornerTheMarketView({ view, seat, act }: ViewProps<V>) {
  const kinds = view.items.length + 1;
  const names = [...view.items.map((i) => i.name), "bomb"];
  const sizes = [...view.items.map((i) => i.size), view.bombsInPlay];
  const zero = () => Array<number>(kinds).fill(0);
  const [partner, setPartner] = useState<number | null>(null);
  const [give, setGive] = useState<number[]>(zero);
  const [get, setGet] = useState<number[]>(zero);
  const [coinDir, setCoinDir] = useState<"give" | "get">("give");
  const [coinAmt, setCoinAmt] = useState(0);
  const hand = view.hand ?? zero();
  const coins = view.coins ?? 0;
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const moved = give.reduce((a, b) => a + b, 0) + get.reduce((a, b) => a + b, 0);
  const evenOk = moved % 2 === 0 && (moved > 0 || coinAmt > 0);
  const imDone = seat !== null && view.done.includes(seat);
  useSoundOn(view.offersIn.map((o) => o.id).join(), "join", view.offersIn.length > 0);
  useSoundOn(view.deals.length, "chip");
  useSoundOn(view.bombsInPlay, "flip");

  const status = (() => {
    if (view.finished) {
      if (view.reason === "set") return `${view.winners.map(name).join(" & ")} cornered the ${view.items[view.prize ?? 0]?.name}!`;
      if (view.reason === "bombs") return `${view.winners.map(name).join(" & ")} held every bomb!`;
      return "The market closed with nothing cornered.";
    }
    if (view.offersIn.length) return `${name(view.offersIn[0].from)} has a deal for you.`;
    return "Trade in private. Corner a commodity.";
  })();

  const send = () => {
    if (partner === null || !evenOk) return;
    act({
      type: "offer",
      target: partner,
      give,
      get,
      giveCoins: coinDir === "give" ? coinAmt : 0,
      getCoins: coinDir === "get" ? coinAmt : 0,
    });
    setGive(zero());
    setGet(zero());
    setCoinAmt(0);
    setPartner(null);
  };

  const canAccept = (o: Offer) => o.get.every((c, k) => hand[k] >= c) && coins >= o.getCoins;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            {view.bombsInPlay} of {view.bombsTotal} bombs in play
          </span>
          {view.coins !== null && (
            <span className="flex items-center gap-2 normal-case tracking-normal">
              <Coins n={coins} className="text-base font-bold text-gold-100" />
              <span className="text-gold-200/60">coins</span>
            </span>
          )}
        </div>

        {view.hand && (
          <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-5">
            {hand.map((c, k) =>
              c ? (
                <div key={k} className="flex flex-col items-center gap-1">
                  <GoodCard name={names[k]} count={c} of={k < view.items.length ? sizes[k] : undefined} />
                  {k === kinds - 1 && !view.finished && (
                    <button
                      disabled={coins < view.defuseCost}
                      onClick={() => act({ type: "defuse" })}
                      className="rounded-full bg-garnet-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-paper-50 hover:bg-garnet-600 disabled:opacity-40"
                    >
                      Defuse · {view.defuseCost}
                    </button>
                  )}
                </div>
              ) : null,
            )}
          </div>
        )}

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "offer")} />
        </div>
        <Status className="mt-2" text={status} mine={view.offersIn.length > 0 && !view.finished} deadline={view.finished ? null : view.endsAt} total={view.minutes * 60} />

        {!view.finished &&
          view.offersIn.map((o) => (
            <div key={o.id} className="mt-3 rounded-2xl bg-gold-300/15 p-3 ring-1 ring-gold-300/70">
              <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-gold-200">{name(o.from)} proposes</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <div className="mb-1 text-[10px] uppercase tracking-widest text-gold-200/70">you get</div>
                  <Bundle cards={o.give} coins={o.giveCoins} names={names} />
                </div>
                <div>
                  <div className="mb-1 text-[10px] uppercase tracking-widest text-gold-200/70">you give</div>
                  <Bundle cards={o.get} coins={o.getCoins} names={names} />
                </div>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "respond", offer: o.id, accept: false })}>
                  Refuse
                </FeltButton>
                <FeltButton className="h-8 px-3 text-xs" disabled={!canAccept(o)} onClick={() => act({ type: "respond", offer: o.id, accept: true })}>
                  {canAccept(o) ? "Deal" : "You don't hold that"}
                </FeltButton>
              </div>
            </div>
          ))}

        {seat !== null && !view.finished && (
          <div className="mt-4 rounded-2xl bg-black/20 p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] uppercase tracking-[0.25em] text-gold-200/70">deal with</span>
              {view.seats.map((s, i) =>
                i === seat ? null : (
                  <button
                    key={i}
                    onClick={() => setPartner(partner === i ? null : i)}
                    className={`flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 text-xs ${partner === i ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
                  >
                    <Avatar name={s.name} bot={s.bot} size={20} />
                    {s.name.split(" ")[0]}
                    {view.done.includes(i) && <span className="text-[9px] opacity-60">done</span>}
                  </button>
                ),
              )}
            </div>
            {partner !== null && (
              <div className="mt-3">
                <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-x-3 gap-y-1.5 text-xs text-gold-100">
                  <span />
                  <span className="text-[10px] uppercase tracking-widest text-gold-200/70">you give</span>
                  <span className="text-[10px] uppercase tracking-widest text-gold-200/70">you ask for</span>
                  {names.map((nm, k) => (
                    <div key={nm} className="contents">
                      <span className="flex items-center gap-1.5">
                        <span className="text-base">{GOODS[nm]?.icon}</span>
                        <span className="w-14 truncate">{GOODS[nm]?.label}</span>
                        <span className="text-[10px] text-gold-200/50">({hand[k]})</span>
                      </span>
                      <Stepper value={give[k]} max={hand[k]} onChange={(v) => setGive(give.map((x, j) => (j === k ? v : x)))} />
                      <Stepper value={get[k]} max={k === kinds - 1 ? view.bombsInPlay : sizes[k]} onChange={(v) => setGet(get.map((x, j) => (j === k ? v : x)))} />
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gold-100">
                  <span>Coins:</span>
                  <select className="rounded-lg bg-black/30 px-2 py-1 text-xs text-gold-50" value={coinDir} onChange={(e) => setCoinDir(e.target.value as "give" | "get")}>
                    <option value="give">I add</option>
                    <option value="get">I ask for</option>
                  </select>
                  <Stepper value={coinAmt} max={coinDir === "give" ? coins : 50} onChange={setCoinAmt} />
                  <span className={`ml-auto ${moved % 2 ? "text-garnet-300" : "text-gold-200/70"}`}>
                    {moved} card{moved === 1 ? "" : "s"} moving{moved % 2 ? ": must be even" : ""}
                  </span>
                  <FeltButton className="h-8 px-3 text-xs" disabled={!evenOk} onClick={send}>
                    Propose to {view.seats[partner].name.split(" ")[0]}
                  </FeltButton>
                </div>
              </div>
            )}
          </div>
        )}

        {view.finished && view.hands && (
          <div className="mt-4 space-y-1.5">
            {view.hands.map((h, p) => (
              <div
                key={p}
                className={`flex flex-wrap items-center gap-3 rounded-xl px-3 py-2 ${view.winners.includes(p) ? "bg-gold-300/25 ring-1 ring-gold-300" : view.losers.includes(p) ? "bg-garnet-800/50" : "bg-black/20"}`}
              >
                <span className="w-28 truncate text-sm font-semibold text-gold-50">{name(p)}</span>
                <Bundle cards={h} coins={0} names={names} />
                <Coins n={view.allCoins?.[p] ?? 0} className="ml-auto text-sm text-gold-100" />
              </div>
            ))}
          </div>
        )}

        {seat !== null && !view.finished && (
          <div className="mt-4 text-center">
            <button className={`text-xs font-bold uppercase tracking-wider ${imDone ? "text-gold-300" : "text-gold-200/60 hover:text-gold-200"}`} onClick={() => act({ type: "done", value: !imDone })}>
              {imDone ? "✓ You'd close the market early · undo" : "Close the market early (everyone must agree)"}
            </button>
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="The market">
          <ul className="grid grid-cols-2 gap-1.5 text-sm text-ink-700">
            {view.items.map((it) => (
              <li key={it.name} className="flex items-center gap-1.5 rounded-lg bg-paper-100 px-2 py-1">
                <span>{GOODS[it.name]?.icon}</span>
                <span className="flex-1">{GOODS[it.name]?.label}</span>
                <span className="text-xs text-ink-400">×{it.size}</span>
              </li>
            ))}
            <li className="col-span-2 flex items-center gap-1.5 rounded-lg bg-garnet-300/25 px-2 py-1">
              <span>💣</span>
              <span className="flex-1">Bombs in play</span>
              <span className="text-xs font-bold text-garnet-700">
                {view.bombsInPlay}/{view.bombsTotal}
              </span>
            </li>
          </ul>
        </SideList>
        {view.offersOut.length > 0 && !view.finished && (
          <SideList title="Your proposals">
            <ul className="space-y-2 text-sm text-ink-700">
              {view.offersOut.map((o) => (
                <li key={o.id} className="rounded-xl bg-paper-100 p-2">
                  <div className="flex items-center justify-between">
                    <span>to {name(o.to)}</span>
                    <button className="text-xs font-semibold text-garnet-600 hover:underline" onClick={() => act({ type: "cancel", offer: o.id })}>
                      withdraw
                    </button>
                  </div>
                  <div className="mt-1 text-xs text-ink-500">
                    give {o.give.map((c, k) => (c ? `${c} ${GOODS[names[k]]?.label.toLowerCase()}` : "")).filter(Boolean).join(", ") || "no cards"}
                    {o.giveCoins ? ` + ${o.giveCoins} coins` : ""} · ask {o.get.map((c, k) => (c ? `${c} ${GOODS[names[k]]?.label.toLowerCase()}` : "")).filter(Boolean).join(", ") || "no cards"}
                    {o.getCoins ? ` + ${o.getCoins} coins` : ""}
                  </div>
                </li>
              ))}
            </ul>
          </SideList>
        )}
        {view.ledger.length > 0 && (
          <SideList title="Your trades">
            <ul className="space-y-1 text-sm text-ink-700">
              {[...view.ledger].reverse().map((l, k) => (
                <li key={k}>{l}</li>
              ))}
            </ul>
          </SideList>
        )}
        <SideList title="Deals struck">
          {!view.deals.length && <p className="text-sm text-ink-500">No deals yet. What was traded stays private.</p>}
          <ul className="space-y-1 text-sm text-ink-700">
            {[...view.deals].reverse().map((d, k) => (
              <li key={k} className="flex justify-between">
                <span>
                  {name(d.a)} ↔ {name(d.b)}
                </span>
                <span className="text-xs text-ink-400">
                  {Math.floor(d.t / 60)}:{String(d.t % 60).padStart(2, "0")}
                </span>
              </li>
            ))}
          </ul>
        </SideList>
      </div>
    </div>
  );
}
