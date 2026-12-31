"""Verdict: citizens convict, criminals acquit, and both hunt the other's leader.

Most players are citizens; a few are criminals. The citizens' Leader knows the
criminals, all but their Boss. Criminals know each other, but not the Boss,
who knows them all. Each trial, the foreman picks a jury and everyone votes
to seat it or disband it. A seated jury votes in secret: one "not guilty" and
the defendant walks. Three guilty verdicts win it for the citizens, three
acquittals for the criminals; five disbanded juries in a row count as an
acquittal. Then the losing side gets one shot: name the other side's leader
and the win is theirs instead.
"""

from __future__ import annotations

from collections import Counter

from .base import Game, GameError, option

CRIMINALS = {5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4, 11: 4, 12: 4}
JURIES = {5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4]}
WIN_AT = 3
MAX_DISBANDS = 5


class Verdict(Game):
    id = "verdict"
    min_players = 5
    max_players = 12
    options_schema = {"turn": option(30, [20, 30, 45, 60])}

    def setup(self, now: float) -> None:
        seats = list(range(self.n))
        self.rng.shuffle(seats)
        k = CRIMINALS[self.n]
        self.criminals = set(seats[:k])
        self.boss = seats[0]
        self.leader = seats[k]
        self.sizes = JURIES.get(self.n, [3, 4, 4, 5, 5])
        self.foreman = self.rng.randrange(self.n)
        self.trial = 0
        self.guilty = 0
        self.acquitted = 0
        self.disbands = 0
        self.history: list[dict] = []
        self.suspicion = [0.0] * self.n
        self.winner: str | None = None
        self.how = ""
        self.event("open", "The court is in session. Check your role.")
        self._propose(now)

    # ---- knowledge ----------------------------------------------------------------------------
    def role(self, p: int) -> str:
        if p == self.boss:
            return "boss"
        if p in self.criminals:
            return "criminal"
        return "leader" if p == self.leader else "citizen"

    def known(self, p: int) -> list[int]:
        r = self.role(p)
        if r == "leader" or r == "boss":
            return sorted(c for c in self.criminals if c != self.boss)
        if r == "criminal":
            return sorted(c for c in self.criminals if c != self.boss and c != p)
        return []

    def size(self) -> int:
        return self.sizes[min(self.trial, len(self.sizes) - 1)]

    # ---- flow ---------------------------------------------------------------------------------
    def _propose(self, now: float) -> None:
        self.phase = "propose"
        self.jury: list[int] = []
        self.votes: dict[int, bool] = {}
        self.ballots: dict[int, bool] = {}
        self.set_timer(now, self.opts["turn"] * 2)

    def _seat(self, jury: list[int], now: float) -> None:
        self.jury = sorted(jury)
        self.phase = "approve"
        self.event("jury", f"{self.name(self.foreman)} picks a jury: {', '.join(self.name(p) for p in self.jury)}.")
        self.set_timer(now, self.opts["turn"])

    def _count_votes(self, now: float) -> None:
        yes = [p for p in range(self.n) if self.votes.get(p, True)]
        passed = len(yes) * 2 > self.n
        entry = {"trial": self.trial + 1, "foreman": self.foreman, "jury": self.jury, "votes": [self.votes.get(p, True) for p in range(self.n)], "seated": passed}
        if passed:
            self.disbands = 0
            self.phase = "deliberate"
            self.pending = entry
            self.event("seated", f"The jury is seated ({len(yes)} for, {self.n - len(yes)} against).")
            self.set_timer(now, self.opts["turn"])
            return
        self.disbands += 1
        self.history.append(entry)
        self.event("disband", f"The jury is disbanded ({len(yes)} for, {self.n - len(yes)} against). {MAX_DISBANDS - self.disbands} more and the defendant walks.")
        self.foreman = (self.foreman + 1) % self.n
        if self.disbands >= MAX_DISBANDS:
            self.disbands = 0
            self._verdict(False, 0, now, forced=True)
            return
        self._propose(now)

    def _deliberate(self, now: float) -> None:
        not_guilty = sum(1 for p in self.jury if not self.ballots.get(p, p not in self.criminals))
        self.pending.update({"notGuilty": not_guilty})
        self.history.append(self.pending)
        for p in self.jury:  # what everyone at the table can work out from the result
            self.suspicion[p] += not_guilty / len(self.jury) if not_guilty else -0.3
        if not_guilty:
            for p in range(self.n):
                if self.votes.get(p, True) and p not in self.jury:
                    self.suspicion[p] += 0.12
        self._verdict(not_guilty == 0, not_guilty, now)

    def _verdict(self, guilty: bool, not_guilty: int, now: float, forced: bool = False) -> None:
        self.trial += 1
        if guilty:
            self.guilty += 1
            self.event("verdict", f"Trial {self.trial}: GUILTY. ({self.guilty} of {WIN_AT})")
        else:
            self.acquitted += 1
            why = "five juries disbanded in a row" if forced else f"{not_guilty} not-guilty vote{'s' if not_guilty != 1 else ''}"
            self.event("verdict", f"Trial {self.trial}: NOT GUILTY, {why}. ({self.acquitted} of {WIN_AT})")
        if forced:
            self.history.append({"trial": self.trial, "foreman": None, "jury": [], "votes": [], "seated": False, "forced": True})
        if self.guilty >= WIN_AT or self.acquitted >= WIN_AT:
            self.phase = "accuse"
            self.accusers = [p for p in range(self.n) if (p in self.criminals) == (self.guilty >= WIN_AT)]
            self.accusations: dict[int, int] = {}
            target = "the citizens' Leader" if self.guilty >= WIN_AT else "the criminals' Boss"
            side = "criminals" if self.guilty >= WIN_AT else "citizens"
            self.event("accuse", f"The {side} have one chance: name {target}.")
            self.set_timer(now, self.opts["turn"] * 2)
            return
        self.foreman = (self.foreman + 1) % self.n
        self._propose(now)

    def _accuse(self) -> None:
        tally = Counter(self.accusations.values())
        if tally:
            top = max(tally.values())
            picks = sorted(p for p, c in tally.items() if c == top)
            named = self.rng.choice(picks)
        else:
            named = None
        if self.guilty >= WIN_AT:
            hit = named == self.leader
            self.winner = "criminals" if hit else "citizens"
            self.how = f"The criminals name {self.name(named) if named is not None else 'nobody'}: " + ("it's the Leader! The criminals steal the win." if hit else f"wrong. {self.name(self.leader)} was the Leader. The citizens win.")
        else:
            hit = named == self.boss
            self.winner = "citizens" if hit else "criminals"
            self.how = f"The citizens name {self.name(named) if named is not None else 'nobody'}: " + ("it's the Boss! The citizens snatch the win." if hit else f"wrong. {self.name(self.boss)} was the Boss. The criminals win.")
        self.named = named
        self.event("end", self.how)
        self.finish()

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "propose":
            return [self.foreman]
        if self.phase == "approve":
            return [p for p in range(self.n) if p not in self.votes]
        if self.phase == "deliberate":
            return [p for p in self.jury if p not in self.ballots]
        return [p for p in self.accusers if p not in self.accusations]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The court has risen.")
        kind = action.get("type")
        if kind == "jury":
            if self.phase != "propose" or seat != self.foreman:
                raise GameError("Only the foreman picks the jury.")
            jury = action.get("seats")
            if not isinstance(jury, list) or len(set(jury)) != self.size() or not all(isinstance(p, int) and 0 <= p < self.n for p in jury):
                raise GameError(f"Pick exactly {self.size()} jurors.")
            self._seat(list(set(jury)), now)
        elif kind == "vote":
            if self.phase != "approve":
                raise GameError("No jury to vote on.")
            self.votes[seat] = bool(action.get("approve"))
            if len(self.votes) == self.n:
                self._count_votes(now)
        elif kind == "ballot":
            if self.phase != "deliberate" or seat not in self.jury:
                raise GameError("You're not on the jury.")
            guilty = bool(action.get("guilty"))
            if not guilty and seat not in self.criminals:
                raise GameError("Citizens always vote guilty.")
            self.ballots[seat] = guilty
            if len(self.ballots) == len(self.jury):
                self._deliberate(now)
        elif kind == "accuse":
            if self.phase != "accuse" or seat not in self.accusers:
                raise GameError("It isn't your side's call.")
            target = action.get("target")
            if not isinstance(target, int) or not 0 <= target < self.n or target == seat:
                raise GameError("Name someone else.")
            self.accusations[seat] = target
            if len(self.accusations) == len(self.accusers):
                self._accuse()
        else:
            raise GameError("Unknown action.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "propose":
            self._seat(self._pick_jury(self.foreman), now)
        elif self.phase == "approve":
            for p in range(self.n):
                self.votes.setdefault(p, True)
            self._count_votes(now)
        elif self.phase == "deliberate":
            for p in self.jury:
                self.ballots.setdefault(p, p not in self.criminals or self.rng.random() < 0.2)
            self._deliberate(now)
        else:
            self._accuse()

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        out = []
        for p in range(self.n):
            side = "criminals" if p in self.criminals else "citizens"
            won = side == self.winner
            out.append({"seat": p, "rank": 1 if won else 2, "score": int(won), "won": won, "label": self.role(p)})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        return {
            "phase": self.phase,
            "trial": self.trial + (0 if done else 1),
            "size": self.size(),
            "foreman": self.foreman,
            "jury": self.jury,
            "voted": sorted(self.votes) if self.phase == "approve" else [],
            "balloted": sorted(self.ballots) if self.phase == "deliberate" else [],
            "guilty": self.guilty,
            "acquitted": self.acquitted,
            "winAt": WIN_AT,
            "disbands": self.disbands,
            "maxDisbands": MAX_DISBANDS,
            "sizes": self.sizes,
            "history": self.history,
            "accusers": len(self.accusers) if self.phase == "accuse" else 0,
            "accusing": self.phase == "accuse" and me is not None and me in self.accusers,
            "accusedSoFar": len(self.accusations) if self.phase == "accuse" else 0,
            "me": None if me is None else {"role": self.role(me), "known": self.known(me), "vote": self.votes.get(me), "ballot": self.ballots.get(me)},
            "roles": [self.role(p) for p in range(self.n)] if done else None,
            "winner": self.winner,
            "how": self.how,
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _trust(self, seat: int, p: int) -> float:
        """How suspicious p looks to seat (higher is worse)."""
        if p == seat:
            return -9.0
        if p in self.known(seat):
            return 9.0 if seat not in self.criminals else -5.0  # criminals lean on their own
        return self.suspicion[p] + self.rng.random() * 0.4

    def _pick_jury(self, seat: int) -> list[int]:
        k = self.size()
        others = sorted((p for p in range(self.n) if p != seat), key=lambda p: self._trust(seat, p))
        if seat in self.criminals:
            mates = [p for p in others if p in self.known(seat)]
            rest = [p for p in others if p not in self.known(seat)]
            self.rng.shuffle(rest)
            pick = [seat] + rest[: k - 1]  # usually just yourself as the spoiler; sometimes bring a friend
            if mates and k >= 3 and self.rng.random() < 0.3:
                pick[-1] = mates[0]
            return pick
        return [seat] + others[: k - 1]

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "propose" and seat == self.foreman:
            return {"type": "jury", "seats": self._pick_jury(seat)}
        if self.phase == "approve" and seat not in self.votes:
            if seat == self.foreman:
                return {"type": "vote", "approve": True}  # always back your own jury
            if self.disbands >= MAX_DISBANDS - 1:
                return {"type": "vote", "approve": seat not in self.criminals or any(p in self.criminals for p in self.jury)}
            if seat in self.criminals:
                bad = any(p == seat or p in self.known(seat) for p in self.jury)
                return {"type": "vote", "approve": bad or self.rng.random() < 0.35}
            worst = max(self._trust(seat, p) for p in self.jury)
            ranked = sorted(self._trust(seat, p) for p in range(self.n) if p != seat)
            cleanest = ranked[min(len(ranked) - 1, len(self.jury) - (1 if seat in self.jury else 0))]
            return {"type": "vote", "approve": worst <= cleanest + 0.25}
        if self.phase == "deliberate" and seat in self.jury and seat not in self.ballots:
            if seat not in self.criminals:
                return {"type": "ballot", "guilty": True}
            early = self.trial == 0 and self.acquitted == 0
            needed = self.acquitted == WIN_AT - 1 or self.guilty == WIN_AT - 1
            return {"type": "ballot", "guilty": not (needed or self.rng.random() < (0.55 if early else 0.85))}
        if self.phase == "accuse" and seat in self.accusers and seat not in self.accusations:
            pool = [p for p in range(self.n) if p != seat and p not in self.known(seat) and not (seat in self.criminals and p in self.criminals)]
            if seat in self.criminals:
                # the Leader steered juries well: rarely on a failed jury, often voted against bad ones
                def tell(p: int) -> float:
                    score = -self.suspicion[p]
                    for h in self.history:
                        if h.get("votes") and h["jury"]:
                            bad = any(j == seat or j in self.known(seat) for j in h["jury"])  # only what this bot knows
                            score += 0.5 if (h["votes"][p] is False) == bad else -0.2
                    return score + self.rng.random() * 0.3

                return {"type": "accuse", "target": max(pool or [p for p in range(self.n) if p != seat], key=tell)}
            return {"type": "accuse", "target": max(pool or [p for p in range(self.n) if p != seat], key=lambda p: self.suspicion[p] + self.rng.random() * 0.3)}
        return None
