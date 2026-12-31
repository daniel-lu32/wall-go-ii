"""Steel and Bluff: two teams, hidden leaders, and claims nobody has to prove.

Players split into two teams; each team has a secret Leader, known only to
teammates. Everyone secretly arms each hand with a sword, a shield, or
nothing, from a limited team supply. Teams take turns attacking: the attacker
names a target and the hand holding their sword. The target may call the
bluff (if there's no sword, the attacker falls; if there is, the target
does) or raise a shield in one hand. The attacker may then call that bluff
too, with the same stakes, or let the shield take the blow. A shield, real
or not, breaks after three blows. The team whose Leader falls loses.
"""

from __future__ import annotations

from .base import Game, GameError, option

ITEMS = ("sword", "shield", "bare")
HANDS = ("left", "right")
SHIELD_LIFE = 3
MAX_ATTACKS = 40
TEAM = ("Gold", "Crimson")


class SteelBluff(Game):
    id = "steel-bluff"
    min_players = 4
    max_players = 12
    options_schema = {"turn": option(30, [15, 20, 30, 45, 60]), "arm": option(60, [30, 45, 60, 90])}

    def setup(self, now: float) -> None:
        seats = list(range(self.n))
        self.rng.shuffle(seats)
        self.team = [0] * self.n
        for k, p in enumerate(seats):
            self.team[p] = k % 2
        self.members = [[p for p in range(self.n) if self.team[p] == t] for t in (0, 1)]
        self.leader = [self.rng.choice(self.members[t]) for t in (0, 1)]
        self.supply = [{"sword": len(self.members[t]), "shield": len(self.members[t])} for t in (0, 1)]
        self.gear: list[dict | None] = [None] * self.n
        self.alive = [True] * self.n
        self.hits = [{"left": 0, "right": 0} for _ in range(self.n)]
        self.next_attacker = [0, 0]
        self.attacking = self.rng.randrange(2)
        self.attacks = 0
        self.history: list[dict] = []
        self.winner: int | None = None
        self.phase = "arm"
        self.event("open", "Teams are drawn. Arm your hands; your team shares a limited supply.")
        self.set_timer(now, self.opts["arm"])

    # ---- helpers ------------------------------------------------------------------------------
    def used(self, t: int, item: str, skip: int | None = None) -> int:
        return sum(1 for p in self.members[t] if p != skip and self.gear[p] for h in HANDS if self.gear[p][h] == item)

    def living(self, t: int) -> list[int]:
        return [p for p in self.members[t] if self.alive[p]]

    def broken(self, p: int, hand: str) -> bool:
        return self.hits[p][hand] >= SHIELD_LIFE

    def _auto_gear(self, p: int) -> dict:
        t = self.team[p]
        swords = self.supply[t]["sword"] - self.used(t, "sword", skip=p)
        shields = self.supply[t]["shield"] - self.used(t, "shield", skip=p)
        waiting = sum(1 for q in self.members[t] if q != p and self.gear[q] is None)  # leave them their share
        if p == self.leader[t] and shields - waiting >= 2:
            return {"left": "shield", "right": "shield"}
        left = "shield" if shields > 0 else "bare"
        right = "sword" if swords > 0 else "bare"
        if left == "shield" and right == "sword" and self.rng.random() < 0.2 and swords - waiting >= 2:
            left = "sword"
        return {"left": left, "right": right}

    # ---- flow ---------------------------------------------------------------------------------
    def _begin(self, now: float) -> None:
        self.phase = "attack"
        self.event("begin", "Steel is drawn. The fight begins.")
        self._next_attacker(now)

    def _next_attacker(self, now: float) -> None:
        if self.attacks >= MAX_ATTACKS:
            a, b = len(self.living(0)), len(self.living(1))
            self._end(None if a == b else 0 if a > b else 1, "The fight runs out of time." + ("" if a == b else " The bigger band wins."))
            return
        t = self.attacking
        squad = self.living(t)
        self.attacker = squad[self.next_attacker[t] % len(squad)]
        self.next_attacker[t] += 1
        self.pending: dict = {}
        self.phase = "attack"
        self.set_timer(now, self.opts["turn"])

    def _fall(self, p: int, why: str) -> None:
        self.alive[p] = False
        self.pending.setdefault("fallen", []).append(p)
        lead = p == self.leader[self.team[p]]
        self.event("fall", f"{self.name(p)} falls ({why})." + (" They were their team's Leader!" if lead else ""))

    def _after_blow(self, now: float) -> None:
        self.history.append(self.pending)
        self.attacks += 1
        for t in (0, 1):
            if not self.alive[self.leader[t]]:
                self._end(1 - t, f"{TEAM[t]}'s Leader has fallen. {TEAM[1 - t]} wins!")
                return
        self.attacking = 1 - self.attacking
        if not self.living(self.attacking):
            self._end(1 - self.attacking, "One team has no one left standing.")
            return
        self._next_attacker(now)

    def _end(self, team: int | None, text: str) -> None:
        self.winner = team
        self.event("end", text)
        self.finish()

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "arm":
            return [p for p in range(self.n) if self.gear[p] is None]
        if self.phase == "attack":
            return [self.attacker]
        if self.phase == "respond":
            return [self.pending["target"]]
        return [self.attacker]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The fight is over.")
        kind = action.get("type")
        if kind == "arm":
            if self.phase != "arm":
                raise GameError("Arming is over.")
            g = {h: action.get(h) for h in HANDS}
            if not all(v in ITEMS for v in g.values()):
                raise GameError("Each hand holds a sword, a shield, or nothing.")
            t = self.team[seat]
            for item in ("sword", "shield"):
                want = sum(1 for v in g.values() if v == item)
                if self.used(t, item, skip=seat) + want > self.supply[t][item]:
                    raise GameError(f"Your team has no {item}s left. Check with your teammates.")
            self.gear[seat] = g
            if all(x is not None for x in self.gear):
                self._begin(now)
        elif kind == "unarm":
            if self.phase == "arm":
                self.gear[seat] = None
        elif kind == "attack":
            if self.phase != "attack" or seat != self.attacker:
                raise GameError("It isn't your attack.")
            target, hand = action.get("target"), action.get("hand")
            if not isinstance(target, int) or not 0 <= target < self.n or self.team[target] == self.team[seat] or not self.alive[target]:
                raise GameError("Attack a standing enemy.")
            if hand not in HANDS:
                raise GameError("Which hand holds the sword?")
            self.pending = {"attacker": seat, "target": target, "hand": hand}
            self.phase = "respond"
            self.event("attack", f"{self.name(seat)} swings the sword in their {hand} hand at {self.name(target)}!")
            self.set_timer(now, self.opts["turn"])
        elif kind == "respond":
            if self.phase != "respond" or seat != self.pending["target"]:
                raise GameError("It isn't your move.")
            how = action.get("how")
            a = self.pending["attacker"]
            if how == "call":
                real = self.gear[a][self.pending["hand"]] == "sword"
                self.pending["call"] = "sword"
                self.pending["truth"] = real
                self.event("call", f"{self.name(seat)} calls the bluff: {'it was a real sword' if real else 'there was no sword'}!")
                self._fall(seat if real else a, "called a true sword" if real else "caught bluffing")
                self._after_blow(now)
            elif how == "shield":
                hand = action.get("hand")
                if hand not in HANDS or self.broken(seat, hand):
                    raise GameError("Raise an unbroken shield in your left or right hand.")
                self.pending["shield"] = hand
                self.phase = "shield"
                self.event("shield", f"{self.name(seat)} raises a shield in their {hand} hand.")
                self.set_timer(now, self.opts["turn"])
            elif how == "take":
                self._fall(seat, "took the blow")
                self._after_blow(now)
            else:
                raise GameError("Call, shield, or take the blow.")
        elif kind == "press":
            if self.phase != "shield" or seat != self.attacker:
                raise GameError("It isn't your move.")
            target, hand = self.pending["target"], self.pending["shield"]
            if action.get("call"):
                real = self.gear[target][hand] == "shield"
                self.pending["call"] = "shield"
                self.pending["truth"] = real
                self.event("call", f"{self.name(seat)} calls the shield: {'it was real' if real else 'there was no shield'}!")
                self._fall(seat if real else target, "called a true shield" if real else "caught bluffing")
            else:
                self.hits[target][hand] += 1
                self.pending["blocked"] = True
                left = SHIELD_LIFE - self.hits[target][hand]
                self.event("block", f"The shield takes the blow." + (" It breaks!" if left <= 0 else f" ({left} more)"))
            self._after_blow(now)
        else:
            raise GameError("Unknown action.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "arm":
            for p in range(self.n):
                if self.gear[p] is None:
                    self.gear[p] = self._auto_gear(p)
            self._begin(now)
            return
        seat = self.awaiting()[0]
        self.act(seat, self.bot_action(seat) or {}, now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        return [
            {
                "seat": p,
                "rank": 1 if self.winner is None or self.team[p] == self.winner else 2,
                "score": int(self.winner is not None and self.team[p] == self.winner),
                "won": self.winner is not None and self.team[p] == self.winner,
                "label": TEAM[self.team[p]] + (" Leader" if p == self.leader[self.team[p]] else ""),
            }
            for p in range(self.n)
        ]

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        my_team = self.team[me] if me is not None else None
        return {
            "phase": self.phase,
            "teams": self.team,
            "alive": self.alive,
            "hits": self.hits,
            "life": SHIELD_LIFE,
            "attacking": self.attacking,
            "attacker": self.attacker if self.phase != "arm" and not done else None,
            "pending": self.pending if self.phase in ("respond", "shield") and not done else None,
            "armed": [g is not None for g in self.gear],
            "history": self.history[-10:],
            "attacks": self.attacks,
            "maxAttacks": MAX_ATTACKS,
            "fallenGear": {str(p): self.gear[p] for p in range(self.n) if not self.alive[p] or done},
            "leaders": [self.leader[t] if done or my_team == t or not self.alive[self.leader[t]] else None for t in (0, 1)],
            "me": None if me is None else {
                "team": my_team,
                "gear": self.gear[me],
                "supply": {k: v - self.used(my_team, k, skip=me) for k, v in self.supply[my_team].items()},
                "teamGear": {str(p): self.gear[p] for p in self.members[my_team]},
            },
            "winner": self.winner,
            "turnTime": self.opts["turn"],
            "armTime": self.opts["arm"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _suspected_leader(self, seat: int) -> int:
        """Guess the enemy Leader: the one their team shields, who rarely attacks honestly early."""
        enemy = self.living(1 - self.team[seat])
        if not enemy:
            return seat

        def score(p: int) -> float:
            s = self.rng.random()
            for h in self.history:
                if h.get("target") == p and (h.get("shield") or h.get("call")):
                    s += 0.5  # fights hard to survive
                if h.get("attacker") == p:
                    s -= 0.4  # leaders attack less boldly? (everyone attacks in turn; weak signal)
            return s

        return max(enemy, key=score)

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "arm":
            if self.gear[seat] is not None:
                return None
            g = self._auto_gear(seat)
            return {"type": "arm", **g}
        if self.phase == "attack" and seat == self.attacker:
            target = self._suspected_leader(seat) if self.rng.random() < 0.6 else self.rng.choice(self.living(1 - self.team[seat]))
            swords = [h for h in HANDS if self.gear[seat][h] == "sword"]
            hand = self.rng.choice(swords) if swords and self.rng.random() < 0.8 else self.rng.choice(HANDS)
            return {"type": "attack", "target": target, "hand": hand}
        if self.phase == "respond" and seat == self.pending.get("target"):
            mine = [h for h in HANDS if self.gear[seat][h] == "shield" and not self.broken(seat, h)]
            lead = seat == self.leader[self.team[seat]]
            if mine and self.rng.random() < 0.9:
                return {"type": "respond", "how": "shield", "hand": self.rng.choice(mine)}
            r = self.rng.random()
            if r < (0.45 if lead else 0.3):
                return {"type": "respond", "how": "call"}
            open_hands = [h for h in HANDS if not self.broken(seat, h)]
            if open_hands and r < 0.85:
                return {"type": "respond", "how": "shield", "hand": self.rng.choice(open_hands)}
            return {"type": "respond", "how": "take"}
        if self.phase == "shield" and seat == self.attacker:
            target = self.pending["target"]
            claims = sum(1 for h in self.history if h.get("target") == target and h.get("shield"))
            p = 0.2 + 0.1 * claims + (0.15 if self.hits[target][self.pending["shield"]] == SHIELD_LIFE - 1 else 0)
            return {"type": "press", "call": self.rng.random() < p}
        return None
