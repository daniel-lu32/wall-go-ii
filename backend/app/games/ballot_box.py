"""Ballot Box: run for office, buy support, and hold the winner's chips.

Players first decide whether to stand as candidates. Each candidate gets
twenty chips in their own colour. During the campaign anyone may hand chips
they hold to anyone else, candidates may drop out, and everyone privately
tells the pollsters who they'd vote for; opinion polls are published three
times. Then everybody casts a secret ballot. The candidate with the most
votes wins, and each player scores one point per chip of the winner's colour
they hold. The candidate with the fewest votes comes last, whatever chips
they hold.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, need_seat, option

CHIPS = 20
NOMINATE_SECONDS = 45
VOTE_SECONDS = 45
POLLS = 3


class BallotBox(Game):
    id = "ballot-box"
    min_players = 4
    max_players = 12
    options_schema = {
        "minutes": option(5, [3, 5, 8, 10]),
    }

    def setup(self, now: float) -> None:
        self.running: dict[int, bool] = {}
        self.candidates: list[int] = []
        self.withdrawn: set[int] = set()
        self.chips = [[0] * self.n for _ in range(self.n)]  # chips[holder][candidate colour]
        self.intent: dict[int, int] = {}
        self.votes: dict[int, int] = {}
        self.polls: list[dict] = []
        self.gifts_made = [0] * self.n
        self.ledger: list[list[dict]] = [[] for _ in range(self.n)]
        self.winner: int | None = None
        self.tally: dict[int, int] = {}
        self.phase = "nominate"
        self.now = now
        self.event("nominate", "Will you stand for election? Decide now.")
        self.set_timer(now, NOMINATE_SECONDS)

    # ---- helpers --------------------------------------------------------------------------
    def active(self) -> list[int]:
        return [c for c in self.candidates if c not in self.withdrawn]

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "nominate":
            return [i for i in range(self.n) if i not in self.running]
        if self.phase == "vote":
            return [i for i in range(self.n) if i not in self.votes]
        return list(range(self.n))  # campaigning never stops

    def _note(self, seat: int, text: str) -> None:
        self.ledger[seat].append({"poll": len(self.polls), "text": text})

    # ---- flow -------------------------------------------------------------------------------
    def _start_campaign(self, now: float) -> None:
        self.candidates = sorted(i for i, r in self.running.items() if r)
        pool = [i for i in range(self.n) if i not in self.candidates]
        self.rng.shuffle(pool)
        while len(self.candidates) < 2:
            c = pool.pop()
            self.candidates.append(c)
            self.event("drafted", f"Too few candidates: {self.name(c)} is drafted onto the ballot.")
        self.candidates.sort()
        for c in self.candidates:
            self.chips[c][c] = CHIPS
        self.phase = "campaign"
        length = self.opts["minutes"] * 60
        self.poll_times = [now + length * (k + 1) / POLLS for k in range(POLLS)]
        names = ", ".join(self.name(c) for c in self.candidates)
        self.event("campaign", f"The candidates: {names}. Twenty chips each. The campaign begins.")
        self.deadline = self.poll_times[0]

    def _poll(self, now: float) -> None:
        counts = {str(c): 0 for c in self.active()}
        undecided = 0
        for i in range(self.n):
            c = self.intent.get(i)
            if c is not None and c in self.active():
                counts[str(c)] += 1
            else:
                undecided += 1
        self.polls.append({"counts": counts, "undecided": undecided})
        self.gifts_made = [0] * self.n
        lead = max(self.active(), key=lambda c: counts[str(c)])
        self.event("poll", f"Opinion poll {len(self.polls)}: {self.name(lead)} leads with {counts[str(lead)]}; {undecided} undecided.")

    def _start_vote(self, now: float) -> None:
        self.phase = "vote"
        self.event("vote", "The polls are closed. Cast your secret ballot.")
        self.set_timer(now, VOTE_SECONDS)

    def _count(self) -> None:
        tally = {c: 0 for c in self.active()}
        for v in self.votes.values():
            if v in tally:
                tally[v] += 1
        self.tally = tally
        top = max(tally.values())
        leaders = [c for c, v in tally.items() if v == top]
        self.winner = self.rng.choice(leaders)
        if len(leaders) > 1:
            self.event("tie", f"A tie at {top} votes. Lots are drawn: {self.name(self.winner)} wins.")
        else:
            self.event("elected", f"{self.name(self.winner)} is elected with {top} vote{'s' if top != 1 else ''}.")
        self.phase = "done"
        self.finish()

    # ---- actions ----------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The election is over.")
        self.now = now
        kind = action.get("type")
        if self.phase == "nominate":
            if kind != "run" or seat in self.running:
                raise GameError("Decide whether to run.")
            self.running[seat] = bool(action.get("run"))
            if not self.awaiting():
                self._start_campaign(now)
            return
        if self.phase == "vote":
            if kind != "vote" or seat in self.votes:
                raise GameError("Cast your ballot.")
            c = need_seat(self, action, key="candidate")
            if c not in self.active():
                raise GameError("That's not a candidate.")
            self.votes[seat] = c
            if not self.awaiting():
                self._count()
            return
        if kind == "give":
            t = need_seat(self, action, not_self=seat)
            colour = need_seat(self, action, key="colour")
            count = need_int(action, "count", 1, CHIPS * self.n)
            if self.chips[seat][colour] < count:
                raise GameError("You don't hold that many of those chips.")
            self.chips[seat][colour] -= count
            self.chips[t][colour] += count
            self.gifts_made[seat] += 1
            whose = "their own" if colour == seat else f"{self.name(colour)}'s"
            self._note(seat, f"You gave {self.name(t)} {count} of {'your own' if colour == seat else whose} chips.")
            self._note(t, f"{self.name(seat)} gave you {count} of {whose} chips.")
            self.event("gift", f"{self.name(seat)} hands you {count} chip{'s' if count != 1 else ''}.", to=[t])
        elif kind == "intend":
            c = need_seat(self, action, key="candidate")
            if c not in self.active():
                raise GameError("That's not a candidate.")
            self.intent[seat] = c
        elif kind == "withdraw":
            if seat not in self.active():
                raise GameError("You're not running.")
            if len(self.active()) <= 2:
                raise GameError("The race needs at least two candidates.")
            self.withdrawn.add(seat)
            self.event("withdraw", f"{self.name(seat)} drops out of the race. Their chips are worthless now.")
        else:
            raise GameError("Give chips, tell the pollsters, or drop out.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        self.now = now
        if self.phase == "nominate":
            for i in self.awaiting():
                self.running[i] = False
            self._start_campaign(now)
        elif self.phase == "campaign":
            self._poll(now)
            if len(self.polls) >= POLLS:
                self._start_vote(now)
            else:
                self.deadline = self.poll_times[len(self.polls)]
        else:
            for i in self.awaiting():
                c = self.intent.get(i)
                self.votes[i] = c if c in self.active() else (i if i in self.active() else self.rng.choice(self.active()))
            self._count()

    # ---- outcome ----------------------------------------------------------------------------
    def results(self) -> list[dict]:
        w = self.winner
        score = [self.chips[i][w] if w is not None else 0 for i in range(self.n)]
        fewest = min(self.tally.values()) if self.tally else None
        losers = {c for c, v in self.tally.items() if v == fewest and len(self.tally) > 1} - {w}

        def key(i: int) -> tuple:
            return (1 if i in losers else 0, -score[i])

        order = sorted(range(self.n), key=key)
        out, rank, prev = [], 0, None
        for pos, i in enumerate(order):
            if key(i) != prev:
                rank, prev = pos + 1, key(i)
            label = f"{score[i]} chips of the winner's" + (" · fewest votes" if i in losers else "")
            out.append({"seat": i, "rank": rank, "score": score[i], "won": rank == 1, "label": label})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        return {
            "phase": self.phase,
            "candidates": self.candidates,
            "withdrawn": sorted(self.withdrawn),
            "running": {str(k): v for k, v in self.running.items()} if self.phase != "nominate" else {},
            "decided": sorted(self.running) if self.phase == "nominate" else [],
            "polls": self.polls,
            "pollTimes": getattr(self, "poll_times", []),
            "wallet": self.chips[me] if me is not None else None,
            "intent": self.intent.get(me) if me is not None else None,
            "myRun": self.running.get(me) if me is not None else None,
            "voted": sorted(self.votes) if self.phase == "vote" else [],
            "myVote": self.votes.get(me) if me is not None else None,
            "ledger": self.ledger[me][-25:] if me is not None else [],
            "tally": {str(c): v for c, v in self.tally.items()} if done else None,
            "winner": self.winner,
            "holdings": [self.chips[i][self.winner] for i in range(self.n)] if done and self.winner is not None else None,
            "timers": {"nominate": NOMINATE_SECONDS, "vote": VOTE_SECONDS, "campaign": self.opts["minutes"] * 60 / POLLS},
        }

    # ---- bots -------------------------------------------------------------------------------
    def _favourite(self, seat: int) -> int:
        act = self.active()
        if seat in act:
            return seat
        latest = self.polls[-1]["counts"] if self.polls else {}

        def appeal(c: int) -> float:
            return self.chips[seat][c] * (1 + 0.15 * latest.get(str(c), 0)) + self.rng.random() * 0.5

        return max(act, key=appeal)

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "nominate":
            return {"type": "run", "run": self.rng.random() < 0.45}
        if self.phase == "vote":
            return {"type": "vote", "candidate": self._favourite(seat)}
        fav = self._favourite(seat)
        if self.intent.get(seat) != fav:
            return {"type": "intend", "candidate": fav}
        if seat in self.active() and self.gifts_made[seat] < 2 and self.chips[seat][seat] > 6:
            voters = [i for i in range(self.n) if i != seat and i not in self.active()] or [i for i in range(self.n) if i != seat]
            return {"type": "give", "target": self.rng.choice(voters), "colour": seat, "count": self.rng.randint(1, 3)}
        return None
