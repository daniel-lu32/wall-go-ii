"""Night Crossing: cross the line in the dark, or call out the crossers.

Two captains draft teams. Every player defends once, teams alternating. While
one player defends, members of the other team secretly decide whether to
cross a line, and the defender calls "crossed" or "nobody crossed".

* Crossed and called: every crosser is caught and can't cross again.
* Crossed and not called: each crosser scores 1 for their first successful
  crossing, 2 for their second, and so on.
* Nobody crossed, and none called: nothing happens.
* Nobody crossed, but "crossed" was called: the attacking captain sends one
  teammate across for free, scoring as usual.

A team may call "crossed" at most (team size - 1) times across its turns
defending, so every team has at least one turn when it must call "none". The
team with more points wins.
"""

from __future__ import annotations

from .base import Game, GameError, need_seat, option

TEAM_NAMES = ("Gold", "Garnet")


class NightCrossing(Game):
    id = "night-crossing"
    min_players = 4
    max_players = 12
    options_schema = {
        "teams": option("draft", ["draft", "random"]),
        "time": option(30, [15, 20, 30, 45, 60]),
    }

    def setup(self, now: float) -> None:
        self.team: list[int | None] = [None] * self.n
        self.team[0], self.team[1] = 0, 1
        self.members: list[list[int]] = [[0], [1]]
        self.points = [0] * self.n
        self.crossings = [0] * self.n
        self.out = [False] * self.n
        self.calls_used = [0, 0]
        self.history: list[dict] = []
        self.rnd = 0
        self.schedule: list[tuple[int, int]] = []
        self.defender = -1
        self.dteam = 0
        self.choices: dict[int, bool] = {}
        self.call: str | None = None
        self.forced = False
        if self.opts["teams"] == "random":
            rest = list(range(2, self.n))
            self.rng.shuffle(rest)
            for k, i in enumerate(rest):
                self._join(i, k % 2)
            self._begin(now)
        else:
            self.phase = "draft"
            self.picker = 0
            self.event("draft", f"Captains {self.name(0)} and {self.name(1)} pick their teams.")
            self.set_timer(now, self.opts["time"])

    # ---- teams ------------------------------------------------------------------------
    def _join(self, seat: int, t: int) -> None:
        self.team[seat] = t
        self.members[t].append(seat)

    def pool(self) -> list[int]:
        return [i for i in range(self.n) if self.team[i] is None]

    def cap(self, t: int) -> int:
        return len(self.members[t]) - 1

    def _begin(self, now: float) -> None:
        a, b = self.members
        for k in range(max(len(a), len(b))):
            if k < len(a):
                self.schedule.append((a[k], 0))
            if k < len(b):
                self.schedule.append((b[k], 1))
        self.event("teams", f"Team {TEAM_NAMES[0]}: {', '.join(self.name(i) for i in a)}. Team {TEAM_NAMES[1]}: {', '.join(self.name(i) for i in b)}.")
        self._next_round(now)

    # ---- rounds -----------------------------------------------------------------------
    def attackers(self) -> list[int]:
        return [i for i in self.members[1 - self.dteam] if not self.out[i]]

    def _next_round(self, now: float) -> None:
        while True:
            self.rnd += 1
            if self.rnd > len(self.schedule):
                self.phase = "done"
                self.finish()
                return
            self.defender, self.dteam = self.schedule[self.rnd - 1]
            if self.attackers():
                break
            self.history.append({"round": self.rnd, "defender": self.defender, "team": self.dteam, "call": None, "crossed": [], "result": "empty", "free": None})
            self.event("empty", f"Round {self.rnd}: nobody is left to cross against {self.name(self.defender)}.")
        self.phase = "cross"
        self.choices = {}
        self.forced = self.calls_used[self.dteam] >= self.cap(self.dteam)
        self.call = "none" if self.forced else None
        t = TEAM_NAMES[self.dteam]
        forced = " Team " + t + " has no calls left: the defender must say nobody crossed." if self.forced else ""
        self.event("round", f"Round {self.rnd}: lights out. {self.name(self.defender)} defends for {t}.{forced}")
        self.set_timer(now, self.opts["time"])

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "draft":
            return [self.picker]
        if self.phase == "free":
            return [self.members[1 - self.dteam][0]]
        out = [a for a in self.attackers() if a not in self.choices]
        if self.call is None:
            out.append(self.defender)
        return out

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if self.phase == "draft":
            if seat != self.picker or kind != "pick":
                raise GameError("Waiting for a captain to pick.")
            target = need_seat(self, action)
            if self.team[target] is not None:
                raise GameError("That player is already on a team.")
            self._pick(target, now)
            return
        if self.phase == "free":
            if seat != self.members[1 - self.dteam][0] or kind != "free":
                raise GameError("Waiting for the captain to send someone across.")
            target = need_seat(self, action)
            if target not in self.attackers():
                raise GameError("Pick a teammate who can still cross.")
            self._free(target, now)
            return
        if kind == "call":
            if seat != self.defender or self.call is not None:
                raise GameError("You're not the one calling this round.")
            call = action.get("call")
            if call not in ("cross", "none"):
                raise GameError("Call 'cross' or 'none'.")
            if call == "cross" and self.calls_used[self.dteam] >= self.cap(self.dteam):
                raise GameError("Your team has no 'crossed' calls left.")
            self.call = call
        elif kind == "cross":
            if seat not in self.attackers():
                raise GameError("You can't cross this round.")
            if seat in self.choices:
                raise GameError("You've already decided.")
            self.choices[seat] = bool(action.get("cross"))
        else:
            raise GameError("Cross or stay, or make your call.")
        if not self.awaiting():
            self._resolve(now)

    def _pick(self, target: int, now: float) -> None:
        t = self.picker
        self._join(target, t)
        self.event("pick", f"{self.name(t)} picks {self.name(target)} for Team {TEAM_NAMES[t]}.")
        if not self.pool():
            self._begin(now)
            return
        # alternate, unless the other team is already full
        other = 1 - t
        big = (self.n + 1) // 2
        sizes = [len(m) for m in self.members]
        self.picker = other if sizes[other] < (big if other == 0 else self.n - big) else t
        self.set_timer(now, self.opts["time"])

    def _score(self, seat: int) -> int:
        self.crossings[seat] += 1
        self.points[seat] += self.crossings[seat]
        return self.crossings[seat]

    def _resolve(self, now: float) -> None:
        crossed = sorted(a for a, c in self.choices.items() if c)
        call = self.call or "none"
        if call == "cross" and not self.forced:
            self.calls_used[self.dteam] += 1
        record = {"round": self.rnd, "defender": self.defender, "team": self.dteam, "call": call, "crossed": crossed, "result": "quiet", "free": None, "gains": {}}
        self.history.append(record)
        names = ", ".join(self.name(a) for a in crossed)
        if crossed and call == "cross":
            for a in crossed:
                self.out[a] = True
            record["result"] = "caught"
            self.event("caught", f"Lights on! {self.name(self.defender)} called it: {names} caught crossing and out.")
        elif crossed:
            for a in crossed:
                record["gains"][str(a)] = self._score(a)
            record["result"] = "scored"
            gains = ", ".join(f"{self.name(a)} +{record['gains'][str(a)]}" for a in crossed)
            self.event("scored", f"Lights on! Nobody called it: {gains}.")
        elif call == "cross":
            record["result"] = "free"
            self.event("free", f"Lights on! {self.name(self.defender)} called a crossing that never came. Team {TEAM_NAMES[1 - self.dteam]} sends someone across for free.")
            self.phase = "free"
            self.set_timer(now, max(15, self.opts["time"] // 2))
            return
        else:
            self.event("quiet", "Lights on! Nobody crossed, and nobody was called.")
        self._next_round(now)

    def _free(self, target: int, now: float) -> None:
        gain = self._score(target)
        self.history[-1]["free"] = target
        self.history[-1]["gains"] = {str(target): gain}
        self.event("freecross", f"{self.name(target)} walks across for free: +{gain}.")
        self._next_round(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "draft":
            self._pick(self.rng.choice(self.pool()), now)
        elif self.phase == "free":
            best = max(self.attackers(), key=lambda a: (self.crossings[a], self.rng.random()))
            self._free(best, now)
        else:
            for a in self.attackers():
                self.choices.setdefault(a, False)
            if self.call is None:
                self.call = "none"
            self._resolve(now)

    # ---- outcome -----------------------------------------------------------------------
    def totals(self) -> list[int]:
        return [sum(self.points[i] for i in m) for m in self.members]

    def results(self) -> list[dict]:
        a, b = self.totals()
        win = None if a == b else (0 if a > b else 1)
        out = []
        for i in range(self.n):
            t = self.team[i] if self.team[i] is not None else 0
            won = win is None or t == win
            out.append({"seat": i, "rank": 1 if won else 2, "score": self.points[i], "won": win is not None and t == win, "label": f"Team {TEAM_NAMES[t]} · {self.points[i]} pts"})
        return out

    # ---- views -------------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        crossing = self.phase == "cross" and not self.finished
        my_team = self.team[seat] if seat is not None else None
        attacking = crossing and my_team is not None and my_team != self.dteam
        return {
            "phase": self.phase,
            "round": self.rnd,
            "rounds": len(self.schedule) or self.n,
            "team": self.team,
            "members": self.members,
            "teamNames": TEAM_NAMES,
            "picker": self.picker if self.phase == "draft" else None,
            "pool": self.pool() if self.phase == "draft" else [],
            "points": self.points,
            "crossings": self.crossings,
            "out": self.out,
            "totals": self.totals(),
            "callsLeft": [self.cap(t) - self.calls_used[t] for t in (0, 1)],
            "schedule": [{"seat": d, "team": t} for d, t in self.schedule],
            "defender": self.defender if self.phase in ("cross", "free") else None,
            "dteam": self.dteam if self.phase in ("cross", "free") else None,
            "forced": self.forced if crossing else False,
            "decided": sorted(self.choices) if crossing else [],
            "teamChoices": {str(a): c for a, c in self.choices.items()} if attacking else {},
            "myCall": self.call if crossing and seat == self.defender else None,
            "freeEligible": self.attackers() if self.phase == "free" else [],
            "history": self.history,
            "time": self.opts["time"],
        }

    # ---- bots --------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "draft":
            return {"type": "pick", "target": self.rng.choice(self.pool())}
        if self.phase == "free":
            best = max(self.attackers(), key=lambda a: (self.crossings[a], self.rng.random()))
            return {"type": "free", "target": best}
        if seat == self.defender and self.call is None:
            left = self.cap(self.dteam) - self.calls_used[self.dteam]
            turns_left = sum(1 for d, t in self.schedule[self.rnd - 1 :] if t == self.dteam)
            p = 0.55 if left < turns_left else 0.9
            return {"type": "call", "call": "cross" if self.rng.random() < p else "none"}
        if self.forced:
            return {"type": "cross", "cross": True}
        return {"type": "cross", "cross": self.rng.random() < 0.4}
