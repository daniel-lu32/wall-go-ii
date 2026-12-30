"""Parliament: write the laws that make your secret chips valuable.

Everyone draws four secret chips in four colours, and holds a secret personal
bill that pays a bonus if the law of the land ends up a certain way. Anyone
may propose a law from a set of fill-in-the-blank templates; bills go to the
floor one at a time and everyone votes: approve, oppose, or spend a seal to
sign (force it through) or veto (kill it). Seals clash by count, and a tie
voids them. A law on the same subject as one in force amends it. Only seven
laws can stand at once: an eighth repeals the oldest.
When the session ends, chips are scored under the laws in force.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

COLOURS = ["red", "blue", "green", "yellow"]
TEMPLATES: dict[str, dict] = {
    "value": {"text": "{Colour} chips are worth {n} points each.", "n": [-1, 0, 2, 3, 4, 5], "colour": True},
    "most": {"text": "Whoever holds the most {colour} chips gains {n} points.", "n": [3, 5, 8], "colour": True},
    "fewest": {"text": "Whoever holds the fewest {colour} chips loses {n} points.", "n": [3, 5, 8], "colour": True},
    "pairs": {"text": "Every pair of {colour} chips earns {n} extra points.", "n": [2, 3, 4], "colour": True},
    "none": {"text": "Holding no {colour} chips earns {n} points.", "n": [2, 4, 6], "colour": True},
    "set": {"text": "Holding a chip of every colour earns {n} points.", "n": [3, 5, 8, 10], "colour": False},
}
PERSONAL: dict[str, str] = {
    "rich": "+6 if {colour} chips are worth 3 or more at the end.",
    "lawmaker": "+6 if at least two of your bills are law at the end.",
    "crowded": "+6 if all seven seats of law are filled at the end.",
    "sparse": "+6 if no more than three laws stand at the end.",
    "silent": "+6 if no law at the end mentions {colour}.",
    "champion": "+6 if a 'most {colour}' law stands at the end.",
}
MAX_LAWS = 7
CHIPS = 4
PROPOSALS = 4
VOTE_SECONDS = 25
TICK = 5.0
BONUS = 6


def bill_text(kind: str, colour: str | None, n: int) -> str:
    t = TEMPLATES[kind]["text"]
    return t.format(colour=colour or "", Colour=(colour or "").title(), n=n)


def score_table(laws: list[dict], chips: list[dict[str, int]]) -> list[int]:
    value = {c: 1 for c in COLOURS}
    for law in laws:
        if law["kind"] == "value":
            value[law["colour"]] = law["n"]
    s = [sum(h[c] * value[c] for c in COLOURS) for h in chips]
    for law in laws:
        k, c, n = law["kind"], law.get("colour"), law["n"]
        if k == "most":
            top = max(h[c] for h in chips)
            if top > 0:
                for p, h in enumerate(chips):
                    if h[c] == top:
                        s[p] += n
        elif k == "fewest":
            low = min(h[c] for h in chips)
            for p, h in enumerate(chips):
                if h[c] == low:
                    s[p] -= n
        elif k == "pairs":
            for p, h in enumerate(chips):
                s[p] += (h[c] // 2) * n
        elif k == "none":
            for p, h in enumerate(chips):
                if h[c] == 0:
                    s[p] += n
        elif k == "set":
            for p, h in enumerate(chips):
                if all(h[x] > 0 for x in COLOURS):
                    s[p] += n
    return s


class Parliament(Game):
    id = "parliament"
    min_players = 3
    max_players = 12
    options_schema = {
        "minutes": option(8, [5, 8, 10, 12]),
    }

    def setup(self, now: float) -> None:
        sack = [c for c in COLOURS for _ in range(self.n)]
        self.rng.shuffle(sack)
        self.chips = [{c: 0 for c in COLOURS} for _ in range(self.n)]
        for k in range(self.n * CHIPS):
            self.chips[k // CHIPS][sack[k]] += 1
        kinds = list(PERSONAL)
        self.personal = [{"kind": self.rng.choice(kinds), "colour": self.rng.choice(COLOURS)} for _ in range(self.n)]
        self.seals = [1] * self.n
        self.left = [PROPOSALS] * self.n
        self.laws: list[dict] = []
        self.queue: list[dict] = []
        self.floor: dict | None = None
        self.votes: dict[int, str] = {}
        self.vote_end: float | None = None
        self.results_log: list[dict] = []
        self.next_id = 1
        self.end_time = now + self.opts["minutes"] * 60
        self.now = now
        self.event("open", "Parliament is in session. Propose laws that make your chips count.")
        self._retime(now)

    # ---- helpers ------------------------------------------------------------------------------
    def personal_text(self, p: int) -> str:
        b = self.personal[p]
        return PERSONAL[b["kind"]].format(colour=b["colour"])

    def personal_met(self, p: int) -> bool:
        b, c = self.personal[p], self.personal[p]["colour"]
        laws = self.laws
        if b["kind"] == "rich":
            value = 1
            for law in laws:
                if law["kind"] == "value" and law["colour"] == c:
                    value = law["n"]
            return value >= 3
        if b["kind"] == "lawmaker":
            return sum(1 for law in laws if law["by"] == p) >= 2
        if b["kind"] == "crowded":
            return len(laws) >= MAX_LAWS
        if b["kind"] == "sparse":
            return len(laws) <= 3
        if b["kind"] == "silent":
            return not any(law.get("colour") == c for law in laws)
        if b["kind"] == "champion":
            return any(law["kind"] == "most" and law["colour"] == c for law in laws)
        return False

    def totals(self) -> list[int]:
        base = score_table(self.laws, self.chips)
        return [base[p] + (BONUS if self.personal_met(p) else 0) for p in range(self.n)]

    def _retime(self, now: float) -> None:
        if self.finished:
            self.deadline = None
            return
        times = [now + TICK]
        if self.vote_end is not None:
            times.append(self.vote_end)
        if now < self.end_time:
            times.append(self.end_time)
        self.deadline = min(times)

    def awaiting(self) -> list[int]:
        return [] if self.finished else list(range(self.n))

    def _to_floor(self, now: float) -> None:
        if self.floor is None and self.queue and now < self.end_time:
            self.floor = self.queue.pop(0)
            self.votes = {}
            self.vote_end = now + VOTE_SECONDS
            self.event("floor", f"On the floor: “{self.floor['text']}” (from {self.name(self.floor['by'])}).")

    def _resolve_vote(self, now: float) -> None:
        bill = self.floor
        tally = {k: sum(1 for v in self.votes.values() if v == k) for k in ("approve", "oppose", "sign", "veto")}
        for p, v in self.votes.items():
            if v in ("sign", "veto"):
                self.seals[p] -= 1
        signs, vetoes = tally["sign"], tally["veto"]
        if signs != vetoes and (signs or vetoes):
            passed = signs > vetoes
            how = "signed into law" if passed else "vetoed"
        else:
            passed = tally["approve"] > tally["oppose"]
            how = "passed" if passed else "rejected"
            if signs and vetoes:
                how += " (the seals cancelled out)"
        repealed = None
        if passed:
            same = [x for x in self.laws if x["kind"] == bill["kind"] and x.get("colour") == bill.get("colour")]
            for x in same:  # an amendment replaces the law it rewrites
                self.laws.remove(x)
            self.laws.append(bill)
            self.seals[bill["by"]] += 1
            if len(self.laws) > MAX_LAWS:
                repealed = self.laws.pop(0)
        self.results_log.append({"bill": bill, "tally": tally, "passed": passed, "how": how, "repealed": repealed})
        text = f"“{bill['text']}” {how}: {tally['approve']} for, {tally['oppose']} against"
        if signs or vetoes:
            text += f", {signs} signed, {vetoes} vetoed"
        if repealed:
            text += f". Repealed to make room: “{repealed['text']}”"
        self.event("vote", text + ".")
        self.floor = None
        self.votes = {}
        self.vote_end = None
        self._to_floor(now)

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("Parliament has risen.")
        self.now = now
        kind = action.get("type")
        if kind == "propose":
            if not self.left[seat]:
                raise GameError("You've used all your bill cards.")
            k = action.get("kind")
            if k not in TEMPLATES:
                raise GameError("Pick a template.")
            t = TEMPLATES[k]
            colour = action.get("colour") if t["colour"] else None
            if t["colour"] and colour not in COLOURS:
                raise GameError("Pick a colour.")
            n = need_int(action, "n", -10, 20)
            if n not in t["n"]:
                raise GameError("That number isn't on the card.")
            if sum(1 for b in self.queue if b["by"] == seat) >= 1:
                raise GameError("You already have a bill waiting for the floor.")
            bill = {"id": self.next_id, "by": seat, "kind": k, "colour": colour, "n": n, "text": bill_text(k, colour, n)}
            self.next_id += 1
            self.left[seat] -= 1
            self.queue.append(bill)
            self.event("propose", f"{self.name(seat)} tables a bill.")
            self._to_floor(now)
        elif kind == "vote":
            if self.floor is None:
                raise GameError("Nothing on the floor.")
            if seat in self.votes:
                raise GameError("You've voted.")
            v = action.get("vote")
            if v not in ("approve", "oppose", "sign", "veto"):
                raise GameError("Approve, oppose, sign or veto.")
            if v in ("sign", "veto") and self.seals[seat] < 1:
                raise GameError("You have no seals left.")
            self.votes[seat] = v
            if len(self.votes) == self.n:
                self._resolve_vote(now)
        elif kind == "withdraw":
            bid = need_int(action, "bill", 0, 10**9)
            mine = [b for b in self.queue if b["id"] == bid and b["by"] == seat]
            if not mine:
                raise GameError("No such bill waiting.")
            self.queue.remove(mine[0])
            self.left[seat] += 1
        else:
            raise GameError("Propose, vote, or withdraw.")
        self._retime(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        self.now = now
        if self.vote_end is not None and now >= self.vote_end - 1e-6:
            self._resolve_vote(now)
        if now >= self.end_time - 1e-6 and self.floor is None:
            self.queue = []
            self.event("close", "Parliament rises. The laws stand as they are.")
            self.finish()
        self._retime(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        tot = self.totals()
        order = sorted(range(self.n), key=lambda p: -tot[p])
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            if tot[p] != prev:
                rank, prev = pos + 1, tot[p]
            label = f"{tot[p]} points" + (" · personal bill met" if self.personal_met(p) else "")
            out.append({"seat": p, "rank": rank, "score": tot[p], "won": rank == 1, "label": label})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        mine = None
        if me is not None:
            base = score_table(self.laws, self.chips)
            mine = {
                "chips": self.chips[me],
                "personal": self.personal_text(me),
                "personalMet": self.personal_met(me),
                "seals": self.seals[me],
                "left": self.left[me],
                "vote": self.votes.get(me),
                "score": base[me] + (BONUS if self.personal_met(me) else 0),
            }
        return {
            "colours": COLOURS,
            "templates": {k: {"text": t["text"], "n": t["n"], "colour": t["colour"]} for k, t in TEMPLATES.items()},
            "laws": self.laws,
            "maxLaws": MAX_LAWS,
            "floor": self.floor,
            "voted": sorted(self.votes),
            "voteEnds": self.vote_end,
            "queue": self.queue,
            "recent": self.results_log[-12:],
            "seals": self.seals,
            "endsAt": self.end_time,
            "minutes": self.opts["minutes"],
            "me": mine,
            "final": {
                "chips": self.chips,
                "personal": [self.personal_text(p) for p in range(self.n)],
                "met": [self.personal_met(p) for p in range(self.n)],
                "totals": self.totals(),
            }
            if done
            else None,
            "voteSeconds": VOTE_SECONDS,
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _guess(self, seat: int) -> list[dict[str, int]]:
        """What a player can reason about: their own chips, and everyone else at the average."""
        avg = {c: 1 for c in COLOURS}
        return [self.chips[p] if p == seat else dict(avg) for p in range(self.n)]

    def _value_to(self, seat: int, laws: list[dict]) -> float:
        guess = self._guess(seat)
        base = score_table(laws, guess)[seat]
        saved = self.laws
        self.laws = laws
        bonus = BONUS if self.personal_met(seat) else 0
        self.laws = saved
        return base + bonus

    def _with(self, bill: dict) -> list[dict]:
        laws = [x for x in self.laws if not (x["kind"] == bill["kind"] and x.get("colour") == bill.get("colour"))]
        return [*laws, bill][-MAX_LAWS:]

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        now = self.now
        if self.floor is not None and seat not in self.votes:
            gain = self._value_to(seat, self._with(self.floor)) - self._value_to(seat, self.laws)
            if self.seals[seat] and abs(gain) >= 7 and self.rng.random() < 0.35:
                return {"type": "vote", "vote": "sign" if gain > 0 else "veto"}
            if gain > 0.5:
                return {"type": "vote", "vote": "approve"}
            if gain < -0.5:
                return {"type": "vote", "vote": "oppose"}
            return {"type": "vote", "vote": "approve" if self.rng.random() < 0.4 else "oppose"}
        if not self.left[seat] or any(b["by"] == seat for b in self.queue) or now > self.end_time - VOTE_SECONDS * 1.5:
            return None
        if self.rng.random() < 0.6:
            return None
        here = self._value_to(seat, self.laws)
        best, best_gain = None, 1.5
        for k, t in TEMPLATES.items():
            for c in COLOURS if t["colour"] else [None]:
                for n in t["n"]:
                    bill = {"by": seat, "kind": k, "colour": c, "n": n, "text": ""}
                    gain = self._value_to(seat, self._with(bill)) - here + self.rng.random() * 0.5
                    if gain > best_gain:
                        best, best_gain = {"type": "propose", "kind": k, "colour": c, "n": n}, gain
        return best
