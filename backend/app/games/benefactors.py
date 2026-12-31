"""Benefactors: out-invest everyone, but don't be caught giving the least.

Everyone starts with the same purse. Each round, in secret, you split some of
it between an investment and a donation (both are spent). The biggest
investment that nobody matched earns the Top Investor crown; the smallest
donation earns the Miser mark (every tied player gets one), unless that player
also took the crown. Purses stay hidden; only the crowns and marks are
announced. Most crowns wins; most Miser marks comes last.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

PURSE = 100


class Benefactors(Game):
    id = "benefactors"
    min_players = 3
    max_players = 12
    options_schema = {
        "rounds": option(9, [5, 7, 9]),
        "turn": option(30, [20, 30, 45, 60]),
    }

    def setup(self, now: float) -> None:
        self.purse = [PURSE] * self.n
        self.crowns = [0] * self.n
        self.misers = [0] * self.n
        self.round = 1
        self.bids: dict[int, tuple[int, int]] = {}
        self.history: list[dict] = []
        self.event("open", "The gala begins. Invest boldly; give generously.")
        self.set_timer(now, self.opts["turn"])

    def awaiting(self) -> list[int]:
        return [] if self.finished else [p for p in range(self.n) if p not in self.bids]

    def _resolve(self, now: float) -> None:
        bids = {p: self.bids.get(p, (0, 0)) for p in range(self.n)}
        for p, (inv, don) in bids.items():
            self.purse[p] -= inv + don
        # the largest investment nobody matched
        counts: dict[int, int] = {}
        for inv, _ in bids.values():
            counts[inv] = counts.get(inv, 0) + 1
        unique = [v for v, c in counts.items() if c == 1 and v > 0]
        top = None
        if unique:
            best = max(unique)
            top = next(p for p, (inv, _) in bids.items() if inv == best)
            self.crowns[top] += 1
        low = min(don for _, don in bids.values())
        misers = [p for p, (_, don) in bids.items() if don == low and p != top]
        for p in misers:
            self.misers[p] += 1
        self.history.append({"round": self.round, "top": top, "misers": misers, "bids": [list(bids[p]) for p in range(self.n)]})
        text = f"Round {self.round}: " + (f"{self.name(top)} is Top Investor" if top is not None else "every investment was matched: no crown")
        text += "; Miser: " + (", ".join(self.name(p) for p in misers) if misers else "nobody") + "."
        self.event("round", text)
        self.bids = {}
        if self.round >= self.opts["rounds"]:
            self.event("close", "The gala is over.")
            self.finish()
            return
        self.round += 1
        self.set_timer(now, self.opts["turn"])

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The gala is over.")
        if action.get("type") != "pledge":
            raise GameError("Make a pledge.")
        inv = need_int(action, "invest", 0, PURSE)
        don = need_int(action, "donate", 0, PURSE)
        if inv + don > self.purse[seat]:
            raise GameError(f"You only have {self.purse[seat]} left.")
        self.bids[seat] = (inv, don)
        if len(self.bids) == self.n:
            self._resolve(now)

    def timeout(self, now: float) -> None:
        if not self.finished:
            self._resolve(now)

    def _key(self, p: int) -> tuple:
        return (self.crowns[p], -self.misers[p], self.purse[p])

    def results(self) -> list[dict]:
        order = sorted(range(self.n), key=self._key, reverse=True)
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            if self._key(p) != prev:
                rank, prev = pos + 1, self._key(p)
            out.append({"seat": p, "rank": rank, "score": self.crowns[p], "won": rank == 1, "label": f"{self.crowns[p]} crown{'s' if self.crowns[p] != 1 else ''} · {self.misers[p]} miser mark{'s' if self.misers[p] != 1 else ''} · {self.purse[p]} left"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        return {
            "round": self.round,
            "rounds": self.opts["rounds"],
            "crowns": self.crowns,
            "misers": self.misers,
            "pledged": sorted(self.bids),
            "history": [
                {"round": h["round"], "top": h["top"], "misers": h["misers"], "mine": h["bids"][me] if me is not None else None, "bids": h["bids"] if done else None}
                for h in self.history
            ],
            "purse": self.purse[me] if me is not None else None,
            "mine": list(self.bids[me]) if me is not None and me in self.bids else None,
            "purses": self.purse if done else None,
            "start": PURSE,
            "time": self.opts["turn"],
        }

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat in self.bids:
            return None
        left = self.purse[seat]
        rounds_left = self.opts["rounds"] - self.round + 1
        share = left / rounds_left
        don = min(left, max(0, round(share * self.rng.uniform(0.15, 0.4))))
        r = self.rng.random()
        if r < 0.3:
            inv = 0  # sit this one out and save up
        elif r < 0.45:
            inv = round(share * self.rng.uniform(1.6, 2.6))  # a big swing at the crown
        else:
            inv = round(share * self.rng.uniform(0.5, 1.2))
        inv = max(0, min(left - don, inv + self.rng.choice([0, 1, 2])))
        return {"type": "pledge", "invest": inv, "donate": don}
