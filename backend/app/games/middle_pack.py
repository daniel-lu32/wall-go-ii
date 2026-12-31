"""Middle of the Pack: a race where first and last both lose.

Everyone holds move cards 1-4 and gets them back only once all four are
played. Each turn, all runners secretly pick a card (and maybe their once-a-
game power), then moves resolve in turn order. Everyone has a public role:
some trip up runners who land near them, some act once a game. Runners who
cross the line finish in order. The closer your finishing place is to the
middle, the better you do.
"""

from __future__ import annotations

from .base import Game, GameError, option

TRACK = 30
CARDS = [1, 2, 3, 4]
ROLES = {
    "pusher": ("passive", "Anyone who lands on your square is pushed 1 space on."),
    "anchor": ("passive", "Anyone who lands 1 space ahead of you is pulled back to your square."),
    "sprinter": ("passive", "Your 4 card moves 5."),
    "snail": ("passive", "Your 1 card moves 0: stand still."),
    "shield": ("passive", "Other players' powers can't touch you."),
    "swapper": ("active", "Once: before you move, swap places with another runner."),
    "jailer": ("active", "Once: another runner's next move is cancelled."),
    "thief": ("active", "Once: take a random card from another runner's hand."),
    "echo": ("active", "Once: move your card's value twice."),
    "rewind": ("active", "Once: move backward by your card instead."),
}
TARGETED = {"swapper", "jailer", "thief"}


class MiddlePack(Game):
    id = "middle-pack"
    min_players = 5
    max_players = 10
    options_schema = {"turn": option(20, [10, 15, 20, 30, 45])}

    def setup(self, now: float) -> None:
        names = list(ROLES)
        self.rng.shuffle(names)
        self.roles = names[: self.n]
        self.pos = [0] * self.n
        self.hands = [list(CARDS) for _ in range(self.n)]
        self.used_power = [False] * self.n
        self.frozen = [False] * self.n
        self.finished_order: list[int] = []
        self.turn_no = 0
        self.start = self.rng.randrange(self.n)
        self.log: list[dict] = []
        self.event("open", f"Roles are dealt. The line is {TRACK} spaces away. Aim for the middle.")
        self._new_turn(now)

    def running(self) -> list[int]:
        return [p for p in range(self.n) if p not in self.finished_order]

    def _new_turn(self, now: float) -> None:
        self.turn_no += 1
        self.picks: dict[int, dict] = {}
        self.set_timer(now, self.opts["turn"])

    # ---- resolution ---------------------------------------------------------------------------
    def _resolve(self, now: float) -> None:
        order = [(self.start + k) % self.n for k in range(self.n)]
        order = [p for p in order if p not in self.finished_order]
        steps = []
        done: set[int] = set()
        for p in order:
            done.add(p)
            if p in self.finished_order:
                continue
            pick = self.picks[p]
            card = pick["card"]
            self.hands[p].remove(card)
            if not self.hands[p]:
                self.hands[p] = list(CARDS)
            step = {"seat": p, "card": card, "from": self.pos[p], "power": None, "notes": []}
            power = pick.get("power")
            target = pick.get("target")
            if power:
                self.used_power[p] = True
                step["power"] = self.roles[p]
                role = self.roles[p]
                if role in TARGETED and self.roles[target] == "shield":
                    step["notes"].append(f"{self.name(target)}'s shield blocks it")
                elif role == "swapper":
                    self.pos[p], self.pos[target] = self.pos[target], self.pos[p]
                    step["notes"].append(f"swaps places with {self.name(target)}")
                elif role == "jailer":
                    self.frozen[target] = True
                    step["notes"].append(f"jails {self.name(target)}'s next move")
                elif role == "thief":
                    spare = list(self.hands[target])
                    if target not in done and target in self.picks:
                        spare.remove(self.picks[target]["card"])  # their card for this turn is already in hand
                    if spare:
                        c = self.rng.choice(spare)
                        self.hands[target].remove(c)
                        if not self.hands[target]:
                            self.hands[target] = list(CARDS)
                        self.hands[p].append(c)
                        step["notes"].append(f"steals a {c} from {self.name(target)}")
            if self.frozen[p]:
                self.frozen[p] = False
                step["notes"].append("is jailed: no move")
                step["to"] = self.pos[p]
                steps.append(step)
                continue
            dist = card
            if self.roles[p] == "sprinter" and card == 4:
                dist = 5
            if self.roles[p] == "snail" and card == 1:
                dist = 0
            if power and self.roles[p] == "echo":
                dist *= 2
            if power and self.roles[p] == "rewind":
                dist = -dist
            self.pos[p] = max(0, self.pos[p] + dist)
            self._landing(p, step)
            step["to"] = self.pos[p]
            if self.pos[p] >= TRACK:
                self.finished_order.append(p)
                step["notes"].append(f"finishes {len(self.finished_order)}{self._th(len(self.finished_order))}")
            steps.append(step)
        self.log.append({"turn": self.turn_no, "steps": steps})
        self.event("turn", f"Turn {self.turn_no}: " + ", ".join(f"{self.name(s['seat'])} {s['card']}{'+' + s['power'] if s['power'] else ''}" for s in steps) + ".")
        self.start = (self.start + 1) % self.n
        if len(self.running()) <= 1:
            for p in self.running():
                self.finished_order.append(p)
            self.event("end", f"{self.name(self.finished_order[-1])} is last. The middle of the pack wins.")
            self.finish()
            return
        self._new_turn(now)

    def _landing(self, p: int, step: dict) -> None:
        if self.pos[p] >= TRACK:
            return
        for q in range(self.n):
            if q == p or q in self.finished_order or self.roles[p] == "shield":
                continue
            if self.roles[q] == "pusher" and self.pos[p] == self.pos[q]:
                self.pos[p] += 1
                step["notes"].append(f"pushed on by {self.name(q)}")
                return
            if self.roles[q] == "anchor" and self.pos[p] == self.pos[q] + 1:
                self.pos[p] = self.pos[q]
                step["notes"].append(f"pulled back by {self.name(q)}")
                return

    @staticmethod
    def _th(k: int) -> str:
        return "th" if 10 <= k % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(k % 10, "th")

    # ---- actions ------------------------------------------------------------------------------
    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        return [p for p in self.running() if p not in self.picks]

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The race is over.")
        kind = action.get("type")
        if kind == "unpick":
            self.picks.pop(seat, None)
            return
        if kind != "pick":
            raise GameError("Pick a card.")
        if seat in self.finished_order:
            raise GameError("You've finished.")
        card = action.get("card")
        if card not in self.hands[seat]:
            raise GameError("You don't hold that card.")
        pick = {"card": card}
        if action.get("power"):
            role = self.roles[seat]
            if ROLES[role][0] != "active" or self.used_power[seat]:
                raise GameError("You have no power to use.")
            pick["power"] = True
            if role in TARGETED:
                t = action.get("target")
                if not isinstance(t, int) or not 0 <= t < self.n or t == seat or t in self.finished_order:
                    raise GameError("Choose another runner still in the race.")
                pick["target"] = t
        self.picks[seat] = pick
        if all(p in self.picks for p in self.running()):
            self._resolve(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        for p in self.running():
            if p not in self.picks:
                self.picks[p] = {"card": self._card_for(p)}
        self._resolve(now)

    # ---- outcome ------------------------------------------------------------------------------
    def place(self, p: int) -> int:
        return self.finished_order.index(p) + 1

    def results(self) -> list[dict]:
        mid = (self.n + 1) / 2
        gap = {p: abs(self.place(p) - mid) for p in range(self.n)}
        order = sorted(range(self.n), key=lambda p: gap[p])
        out, rank, prev = [], 0, None
        for k, p in enumerate(order):
            if gap[p] != prev:
                rank, prev = k + 1, gap[p]
            pl = self.place(p)
            out.append({"seat": p, "rank": rank, "score": -int(gap[p] * 2), "won": rank == 1, "label": f"finished {pl}{self._th(pl)}"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        return {
            "track": TRACK,
            "turn": self.turn_no,
            "pos": self.pos,
            "roles": self.roles,
            "about": {r: list(ROLES[r]) for r in self.roles},
            "used": self.used_power,
            "frozen": self.frozen,
            "hands": self.hands,
            "order": self.finished_order,
            "picked": sorted(self.picks),
            "next": self.start,
            "log": self.log[-6:],
            "me": None if me is None else {"pick": self.picks.get(me)},
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _card_for(self, p: int) -> int:
        run = self.running()
        ahead = sum(1 for q in run if self.pos[q] > self.pos[p])
        target = (self.n + 1) / 2 - len(self.finished_order)  # how many should still finish before me
        hand = sorted(self.hands[p])
        if ahead + 0.5 < target - 1:  # too far in front
            return hand[0]
        if ahead > target:  # falling behind
            return hand[-1]
        return hand[len(hand) // 2] if self.rng.random() < 0.6 else self.rng.choice(hand)

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat in self.finished_order or seat in self.picks:
            return None
        card = self._card_for(seat)
        action = {"type": "pick", "card": card}
        role = self.roles[seat]
        if ROLES[role][0] == "active" and not self.used_power[seat] and self.rng.random() < 0.18:
            others = [q for q in self.running() if q != seat]
            if role in TARGETED and others:
                action.update(power=True, target=self.rng.choice(others))
            elif role not in TARGETED:
                action["power"] = True
        return action
