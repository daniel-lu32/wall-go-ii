"""Rigged Derby: the race is already decided. Pool your clues and bet.

Eight horses run 20 spaces over 12 rounds; the whole race is fixed before it
starts and revealed one round at a time. Each player privately holds one true
clue about the result, and three more clues can be bought (one buyer each).
Before each round, everyone may bet up to three chips, never on a horse
already within three spaces of the finish. Chips never bet are lost. At the
end, every losing chip is shared among the bets on the horses that finished
first and second, in proportion to those bets.
"""

from __future__ import annotations

import math

from .base import Game, GameError, need_int, option

HORSES = 8
TRACK = 20
ROUNDS = 12
NO_BET = 3  # can't bet on a horse at TRACK - NO_BET or beyond
EXTRA = 3
CLUE_COST = 2
MOVE_WEIGHTS = (0.14, 0.3, 0.36, 0.2)  # chance of moving 0, 1, 2, 3


def roll(rng, n: int) -> list[list[int]]:
    flat = rng.choices(range(4), MOVE_WEIGHTS, k=n * HORSES)
    return [flat[r * HORSES : (r + 1) * HORSES] for r in range(n)]


def standings(moves: list[list[int]]) -> list[int]:
    totals = [sum(m[h] for m in moves) for h in range(HORSES)]
    return sorted(range(1, HORSES + 1), key=lambda h: -totals[h - 1])


def positions_after(moves: list[list[int]], r: int) -> list[int]:
    return [sum(m[h] for m in moves[:r]) for h in range(HORSES)]


def leader_after(moves: list[list[int]], r: int) -> int | None:
    pos = positions_after(moves, r)
    top = max(pos)
    leaders = [h + 1 for h in range(HORSES) if pos[h] == top]
    return leaders[0] if len(leaders) == 1 else None


def holds(clue: dict, order: list[int], moves: list[list[int]]) -> bool:
    k, p = clue["kind"], clue
    place = {h: i for i, h in enumerate(order)}
    if k == "top3":
        return place[p["h"]] < 3
    if k == "not_top2":
        return place[p["h"]] >= 2
    if k == "bottom_half":
        return place[p["h"]] >= 4
    if k == "beats":
        return place[p["a"]] < place[p["b"]]
    if k == "directly":
        return place[p["b"]] == place[p["a"]] + 1
    if k == "between":
        return place[p["c"]] < place[p["a"]] < place[p["b"]]
    if k == "place":
        return place[p["h"]] == p["n"] - 1
    if k == "sum3":
        return sum(order[:3]) == p["n"]
    if k == "third_lowest":
        return order[2] < order[0] and order[2] < order[1]
    if k == "second_vs_third":
        return (order[1] > order[2]) == p["higher"]
    if k == "winner_parity":
        return order[0] % 2 == p["odd"]
    if k == "leader_wins":
        return (leader_after(moves, p["r"]) == order[0]) == p["yes"]
    raise ValueError(k)


def describe(clue: dict) -> str:
    k, p = clue["kind"], clue
    if k == "top3":
        return f"Horse {p['h']} finishes in the top three."
    if k == "not_top2":
        return f"Horse {p['h']} does not finish first or second."
    if k == "bottom_half":
        return f"Horse {p['h']} finishes in the bottom four."
    if k == "beats":
        return f"Horse {p['a']} finishes ahead of horse {p['b']}."
    if k == "directly":
        return f"Horse {p['a']} finishes directly ahead of horse {p['b']}."
    if k == "between":
        return f"Horse {p['a']} is slower than horse {p['c']} but faster than horse {p['b']}."
    if k == "place":
        return f"Horse {p['h']} finishes in position {p['n']}."
    if k == "sum3":
        return f"The numbers of the top three horses add up to {p['n']}."
    if k == "third_lowest":
        return "Of the top three horses, the one in third place has the lowest number."
    if k == "second_vs_third":
        return f"The horse in second has a {'higher' if p['higher'] else 'lower'} number than the horse in third."
    if k == "winner_parity":
        return f"The winner has an {'odd' if p['odd'] else 'even'} number."
    if k == "leader_wins":
        return f"The leader after round {p['r']} {'wins' if p['yes'] else 'does not win'} the race."
    raise ValueError(k)


def make_clues(order: list[int], moves: list[list[int]], rng, count: int) -> list[dict]:
    place = {h: i for i, h in enumerate(order)}
    rest = order[4:]
    pool: list[tuple[float, dict]] = []
    for h in order[:3]:
        pool.append((3.0, {"kind": "top3", "h": h}))
    for h in rng.sample(order[2:], 3):
        pool.append((1.5, {"kind": "not_top2", "h": h}))
    for h in rng.sample(rest, 2):
        pool.append((1.0, {"kind": "bottom_half", "h": h}))
    for _ in range(6):
        a, b = rng.sample(range(1, HORSES + 1), 2)
        if place[a] > place[b]:
            a, b = b, a
        if place[a] < 4:
            pool.append((2.0, {"kind": "beats", "a": a, "b": b}))
    for i in range(HORSES - 1):
        pool.append((1.6 if i < 4 else 0.8, {"kind": "directly", "a": order[i], "b": order[i + 1]}))
    for _ in range(3):
        c, a, b = sorted(rng.sample(range(HORSES), 3))
        pool.append((1.8, {"kind": "between", "a": order[a], "b": order[b], "c": order[c]}))
    for i in range(2, HORSES):
        pool.append((1.2 if i < 4 else 0.7, {"kind": "place", "h": order[i], "n": i + 1}))
    pool.append((2.2, {"kind": "sum3", "n": sum(order[:3])}))
    pool.append((1.6, {"kind": "third_lowest"} if order[2] < min(order[:2]) else {"kind": "second_vs_third", "higher": order[1] > order[2]}))
    pool.append((1.2, {"kind": "winner_parity", "odd": order[0] % 2}))
    for r in (6, 8, 9, 10):
        if leader_after(moves, r) is not None:
            pool.append((1.5, {"kind": "leader_wins", "r": r, "yes": leader_after(moves, r) == order[0]}))
    # pick without repeats, preferring variety
    chosen: list[dict] = []
    seen: set[str] = set()
    kinds_used: dict[str, int] = {}
    pool = [(w, c) for w, c in pool if holds(c, order, moves)]
    while pool and len(chosen) < count:
        weights = [w / (1 + 2 * kinds_used.get(c["kind"], 0)) for w, c in pool]
        i = rng.choices(range(len(pool)), weights)[0]
        _, c = pool.pop(i)
        key = describe(c)
        if key in seen:
            continue
        seen.add(key)
        kinds_used[c["kind"]] = kinds_used.get(c["kind"], 0) + 1
        chosen.append(c)
    return chosen


class RiggedDerby(Game):
    id = "rigged-derby"
    min_players = 3
    max_players = 10
    options_schema = {
        "window": option(30, [15, 20, 30, 45, 60]),
        "chips": option(20, [15, 20, 30]),
    }

    def setup(self, now: float) -> None:
        while True:
            self.moves = roll(self.rng, ROUNDS)
            totals = [sum(m[h] for m in self.moves) for h in range(HORSES)]
            if len(set(totals)) == HORSES and max(totals) >= TRACK:
                break
        self.order = standings(self.moves)
        clues = make_clues(self.order, self.moves, self.rng, self.n + EXTRA)
        while len(clues) < self.n + EXTRA:  # tiny tables of truths: repeat the strongest
            clues.append(clues[len(clues) % max(1, len(clues))])
        self.clues = clues[: self.n]
        self.extras = clues[self.n : self.n + EXTRA]
        self.extra_owner: list[int | None] = [None] * EXTRA
        self.bank = [self.opts["chips"]] * self.n
        self.bets = [[0] * HORSES for _ in range(self.n)]
        self.window: dict[int, dict[int, int]] = {}
        self.round = 0
        self.history: list[list[int]] = []
        self.payouts: list[float] | None = None
        self.phase = "bet"
        self.event("start", "The horses are in the gate. Place your first bets.")
        self.set_timer(now, self.opts["window"])

    # ---- helpers --------------------------------------------------------------------------
    def positions(self) -> list[int]:
        return positions_after(self.moves, self.round)

    def bettable(self) -> list[int]:
        pos = self.positions()
        return [h + 1 for h in range(HORSES) if pos[h] < TRACK - NO_BET]

    def known(self, seat: int) -> list[dict]:
        return [self.clues[seat]] + [c for c, o in zip(self.extras, self.extra_owner) if o == seat]

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        return [i for i in range(self.n) if i not in self.window and self.bank[i] > 0]

    # ---- actions --------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The race is over.")
        kind = action.get("type")
        if kind == "buy":
            k = need_int(action, "clue", 0, EXTRA - 1)
            if self.extra_owner[k] is not None:
                raise GameError("Someone already bought that clue.")
            if self.bank[seat] < CLUE_COST:
                raise GameError("You can't afford it.")
            self.bank[seat] -= CLUE_COST
            self.extra_owner[k] = seat
            self.event("buy", f"{self.name(seat)} buys sealed clue {k + 1}.")
            return
        if seat in self.window:
            raise GameError("You've already bet this round.")
        if kind == "pass":
            self.window[seat] = {}
        elif kind == "bet":
            raw = action.get("bets")
            if not isinstance(raw, dict):
                raise GameError("Bad bet.")
            bets: dict[int, int] = {}
            for k, v in raw.items():
                try:
                    h, c = int(k), int(v)
                except (TypeError, ValueError):
                    raise GameError("Bad bet.") from None
                if c < 0 or h < 1 or h > HORSES:
                    raise GameError("Bad bet.")
                if c:
                    bets[h] = c
            total = sum(bets.values())
            if total == 0:
                raise GameError("Bet at least one chip, or pass.")
            if total > 3:
                raise GameError("At most three chips per round.")
            if total > self.bank[seat]:
                raise GameError("You don't have that many chips.")
            if any(h not in self.bettable() for h in bets):
                raise GameError("That horse is too close to the finish to bet on.")
            for h, c in bets.items():
                self.bets[seat][h - 1] += c
            self.bank[seat] -= total
            self.window[seat] = bets
        else:
            raise GameError("Bet or pass.")
        if not self.awaiting():
            self._run(now)

    def _run(self, now: float) -> None:
        while True:
            self.round += 1
            self.history.append(self.moves[self.round - 1])
            self.window = {}
            pos = self.positions()
            lead = max(range(HORSES), key=lambda h: pos[h])
            self.event("round", f"Round {self.round}: horse {lead + 1} leads on {min(pos[lead], TRACK)}.")
            if self.round >= ROUNDS:
                self._settle()
                self.finish()
                return
            if self.awaiting():
                break  # someone still has chips to bet
        self.set_timer(now, self.opts["window"])

    def _settle(self) -> None:
        win = set(self.order[:2])
        on_win = sum(self.bets[i][h - 1] for i in range(self.n) for h in win)
        losing = sum(sum(b) for b in self.bets) - on_win
        out = []
        for i in range(self.n):
            mine = sum(self.bets[i][h - 1] for h in win)
            out.append(round(mine + (losing * mine / on_win if on_win else 0), 2))
        self.payouts = out
        self.event("settle", f"Horse {self.order[0]} wins, horse {self.order[1]} second. {losing} losing chips are shared out.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        for i in self.awaiting():
            self.window[i] = {}
        self._run(now)

    # ---- outcome ---------------------------------------------------------------------------
    def results(self) -> list[dict]:
        pay = self.payouts or [0.0] * self.n
        order = sorted(range(self.n), key=lambda i: -pay[i])
        out, rank, prev = [], 0, None
        for pos, i in enumerate(order):
            if pay[i] != prev:
                rank, prev = pos + 1, pay[i]
            out.append({"seat": i, "rank": rank, "score": pay[i], "won": rank == 1, "label": f"{pay[i]:g} chips"})
        return out

    def view(self, seat: int | None) -> dict:
        done = self.finished
        totals = [sum(self.bets[i][h] for i in range(self.n)) for h in range(HORSES)]
        return {
            "round": self.round,
            "rounds": ROUNDS,
            "track": TRACK,
            "noBet": NO_BET,
            "positions": self.positions(),
            "history": self.history,
            "bettable": self.bettable() if not done else [],
            "tote": totals,
            "bank": self.bank[seat] if seat is not None else None,
            "myBets": self.bets[seat] if seat is not None else None,
            "myWindow": {str(h): c for h, c in self.window[seat].items()} if seat is not None and seat in self.window else None,
            "betDone": sorted(self.window),
            "clues": [describe(c) for c in self.known(seat)] if seat is not None else [],
            "extras": [{"owner": o, "text": describe(c) if (o == seat and seat is not None) or done else None} for c, o in zip(self.extras, self.extra_owner)],
            "clueCost": CLUE_COST,
            "order": self.order if done else None,
            "allClues": [describe(c) for c in self.clues] if done else None,
            "allBets": self.bets if done else None,
            "payouts": self.payouts,
            "window": self.opts["window"],
        }

    # ---- bots ------------------------------------------------------------------------------
    def _odds(self, seat: int, samples: int = 80) -> list[float]:
        known = self.known(seat)
        past = self.moves[: self.round]
        hits = [0] * HORSES
        kept = 0
        for _ in range(samples * 3):
            moves = past + roll(self.rng, ROUNDS - self.round)
            totals = [sum(m[h] for m in moves) for h in range(HORSES)]
            if len(set(totals)) < HORSES:
                continue
            order = standings(moves)
            if all(holds(c, order, moves) for c in known):
                kept += 1
                for h in order[:2]:
                    hits[h - 1] += 1
                if kept >= samples:
                    break
        if not kept:
            return [1 / HORSES] * HORSES
        return [x / kept for x in hits]

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat in self.window:
            return None
        if self.round <= 2 and self.bank[seat] >= 8 and None in self.extra_owner and self.rng.random() < 0.25:
            return {"type": "buy", "clue": self.extra_owner.index(None)}
        windows_left = ROUNDS - self.round
        need = math.ceil(self.bank[seat] / windows_left) if windows_left else self.bank[seat]
        chips = min(3, self.bank[seat], max(need, 1 if self.rng.random() < 0.6 else 0))
        if chips <= 0:
            return {"type": "pass"}
        odds = self._odds(seat)
        allowed = self.bettable()
        ranked = sorted(allowed, key=lambda h: -odds[h - 1])
        if not ranked:
            return {"type": "pass"}
        bets: dict[str, int] = {}
        for c in range(chips):
            h = ranked[0] if c == 0 or len(ranked) == 1 or odds[ranked[1] - 1] < odds[ranked[0] - 1] * 0.6 else ranked[c % 2]
            bets[str(h)] = bets.get(str(h), 0) + 1
        return {"type": "bet", "bets": bets}
