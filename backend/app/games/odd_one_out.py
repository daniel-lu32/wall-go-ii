"""Odd One Out: a King splits the table; the minority in each group scores.

Everyone secretly shows gold or silver (changeable every second round). Each
round a King divides all players, themselves included, into two groups of at
least two. In each group, players showing the less common signal score a
point. Once per game a player may defy the King and switch groups. The King
then names the next King from those who haven't reigned. After everyone has
been King once, the most points wins.
"""

from __future__ import annotations

from collections import Counter

from .base import Game, GameError, need_int, need_seat, option, standard_results

SIGNALS = ("gold", "silver")


class OddOneOut(Game):
    id = "odd-one-out"
    min_players = 4
    max_players = 12
    options_schema = {
        "turn": option(30, [15, 20, 30, 45, 60, 90]),
        "change": option(2, [1, 2, 3]),  # rounds between signal changes
    }

    def setup(self, now: float) -> None:
        self.points = [0] * self.n
        self.signal: list[str | None] = [None] * self.n
        self.defied = [False] * self.n
        self.reigned: list[int] = []
        self.round = 0
        self.king: int | None = None
        self.votes: dict[int, int] = {}
        self.history: list[dict] = []
        self.phase = "vote"
        self.event("vote", "Vote for the first King.")
        self.set_timer(now, self.opts["turn"])

    # ---- phases ---------------------------------------------------------------------
    def _start_round(self, now: float) -> None:
        self.round += 1
        self.reigned.append(self.king)
        self.groups: list[int] | None = None
        self.responses: dict[int, str] = {}
        if (self.round - 1) % self.opts["change"] == 0:
            self.phase = "signal"
            self.locked: set[int] = set()
            self.event("signal", f"Round {self.round}: choose your signal{' (or keep it)' if self.round > 1 else ''}.")
        else:
            self.phase = "split"
            self.event("split", f"Round {self.round}: King {self.name(self.king)} divides the table.")
        self.set_timer(now, self.opts["turn"])

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "vote":
            return [i for i in range(self.n) if i not in self.votes]
        if self.phase == "signal":
            return [i for i in range(self.n) if i not in self.locked]
        if self.phase == "split":
            return [self.king]
        if self.phase == "defy":
            return [i for i in range(self.n) if i not in self.responses and not self.defied[i]]
        if self.phase == "succession":
            return [self.king]
        return []

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if self.phase == "vote":
            if kind != "vote":
                raise GameError("Vote for a King.")
            self.votes[seat] = need_seat(self, action)
            if len(self.votes) == self.n:
                self._crown_first(now)
        elif self.phase == "signal":
            if kind != "signal" or action.get("signal") not in SIGNALS:
                raise GameError("Choose gold or silver.")
            self.signal[seat] = action["signal"]
            self.locked.add(seat)
            if len(self.locked) == self.n:
                self._to_split(now)
        elif self.phase == "split":
            if seat != self.king or kind != "split":
                raise GameError("Only the King divides the table.")
            groups = action.get("groups")
            if not isinstance(groups, list) or len(groups) != self.n or any(g not in (0, 1) for g in groups):
                raise GameError("Put every player in group A or B.")
            if min(groups.count(0), groups.count(1)) < 2:
                raise GameError("Each group needs at least two players.")
            self.groups = list(groups)
            self._to_defy(now)
        elif self.phase == "defy":
            if seat in self.responses or self.defied[seat]:
                raise GameError("You have already answered.")
            if kind == "defy":
                self.defied[seat] = True
                self.responses[seat] = "defy"
                self.groups[seat] = 1 - self.groups[seat]
                self.event("defy", f"{self.name(seat)} defies the King and switches to group {'AB'[self.groups[seat]]}!", seat=seat)
            elif kind == "accept":
                self.responses[seat] = "accept"
            else:
                raise GameError("Accept or defy.")
            if not self.awaiting():
                self._score(now)
        elif self.phase == "succession":
            if seat != self.king or kind != "crown":
                raise GameError("The King names a successor.")
            heir = need_seat(self, action)
            if heir in self.reigned:
                raise GameError("Choose someone who hasn't been King.")
            self.event("crown", f"{self.name(seat)} crowns {self.name(heir)}.")
            self.king = heir
            self._start_round(now)
        else:
            raise GameError("Not now.")

    def _crown_first(self, now: float) -> None:
        tally = Counter(self.votes.values())
        top = max(tally.values())
        tied = sorted(s for s, v in tally.items() if v == top)
        self.king = self.rng.choice(tied)
        note = " (drawn from a tie)" if len(tied) > 1 else ""
        self.event("king", f"{self.name(self.king)} is the first King with {top} vote{'s' if top != 1 else ''}{note}.")
        self._start_round(now)

    def _to_split(self, now: float) -> None:
        self.phase = "split"
        self.event("split", f"King {self.name(self.king)} divides the table.")
        self.set_timer(now, self.opts["turn"])

    def _to_defy(self, now: float) -> None:
        self.phase = "defy"
        self.responses = {}
        a = [self.name(i) for i in range(self.n) if self.groups[i] == 0]
        b = [self.name(i) for i in range(self.n) if self.groups[i] == 1]
        self.event("groups", f"Group A: {', '.join(a)}. Group B: {', '.join(b)}.")
        if not self.awaiting():
            self._score(now)
            return
        self.set_timer(now, min(20, self.opts["turn"]))

    def _score(self, now: float) -> None:
        scorers = []
        detail = []
        for g in (0, 1):
            members = [i for i in range(self.n) if self.groups[i] == g]
            count = Counter(self.signal[i] for i in members)
            gold, silver = count.get("gold", 0), count.get("silver", 0)
            minority = None if gold == silver or 0 in (gold, silver) else ("gold" if gold < silver else "silver")
            won = [i for i in members if minority and self.signal[i] == minority]
            for i in won:
                self.points[i] += 1
            scorers += won
            detail.append({"members": members, "gold": gold, "silver": silver, "minority": minority, "scorers": won})
        self.history.append({"round": self.round, "king": self.king, "groups": list(self.groups), "signals": list(self.signal), "detail": detail})
        names = ", ".join(self.name(i) for i in scorers) or "nobody"
        self.event("score", f"Round {self.round}: {names} score{'s' if len(scorers) == 1 else ''}.", scorers=scorers)
        if len(self.reigned) >= self.n:
            self.phase = "done"
            self.finish()
            return
        self.phase = "succession"
        self.set_timer(now, self.opts["turn"])

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "vote":
            for i in range(self.n):
                self.votes.setdefault(i, self.rng.randrange(self.n))
            self._crown_first(now)
        elif self.phase == "signal":
            for i in range(self.n):
                if self.signal[i] is None:
                    self.signal[i] = self.rng.choice(SIGNALS)
                self.locked.add(i)
            self._to_split(now)
        elif self.phase == "split":
            self.event("timeout", f"King {self.name(self.king)} hesitated; the table splits at random.")
            self.groups = self._random_split()
            self._to_defy(now)
        elif self.phase == "defy":
            self._score(now)
        elif self.phase == "succession":
            heir = self.rng.choice([i for i in range(self.n) if i not in self.reigned])
            self.act(self.king, {"type": "crown", "target": heir}, now)

    def _random_split(self) -> list[int]:
        while True:
            g = [self.rng.randrange(2) for _ in range(self.n)]
            if min(g.count(0), g.count(1)) >= 2:
                return g

    # ---- views ----------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        show_signals = self.finished
        return {
            "phase": self.phase,
            "round": self.round,
            "king": self.king,
            "points": list(self.points),
            "reigned": list(self.reigned),
            "defied": list(self.defied),
            "groups": self.groups if self.phase in ("defy", "succession", "done") and getattr(self, "groups", None) else None,
            "mySignal": self.signal[seat] if seat is not None else None,
            "signals": list(self.signal) if show_signals else None,
            "votes": len(self.votes) if self.phase == "vote" else None,
            "myVote": self.votes.get(seat) if seat is not None else None,
            "locked": sorted(getattr(self, "locked", set())) if self.phase == "signal" else None,
            "responded": sorted(getattr(self, "responses", {})) if self.phase == "defy" else None,
            "canChange": self.phase == "signal",
            "history": self.history,
        }

    def results(self) -> list[dict]:
        return standard_results(self.points)

    # ---- bot ------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "vote":
            return {"type": "vote", "target": self.rng.randrange(self.n)}
        if self.phase == "signal":
            keep = self.signal[seat] if self.signal[seat] and self.rng.random() < 0.6 else self.rng.choice(SIGNALS)
            return {"type": "signal", "signal": keep}
        if self.phase == "split":
            return {"type": "split", "groups": self._random_split()}
        if self.phase == "defy":
            # Signals of the last round are public; if they haven't changed, see
            # whether switching would put this bot in a minority.
            if self.history and self.rng.random() < 0.5:
                prev = self.history[-1]["signals"]
                if prev == self.signal:
                    me = self.signal[seat]
                    other = 1 - self.groups[seat]
                    there = [self.signal[i] for i in range(self.n) if self.groups[i] == other]
                    mine = there.count(me) + 1
                    if mine < len(there) + 1 - mine:
                        return {"type": "defy"}
            return {"type": "accept"}
        if self.phase == "succession":
            return {"type": "crown", "target": self.rng.choice([i for i in range(self.n) if i not in self.reigned])}
        return None
