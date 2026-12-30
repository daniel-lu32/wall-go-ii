"""Apex: secret animals on a food chain, four habitats, four rounds.

Each player is dealt a secret animal with a rank on the food chain (1 at the
top, 5 at the bottom), a home habitat and a goal of its own. After a secret
peek at one other player's animal, every round runs in two steps:

* Move: everyone secretly picks a habitat. An animal that spent the last
  round away from home must go back. Then all locations are revealed.
* Hunt: animals that can attack may pick one animal in the same habitat. An
  attack only works on an animal strictly lower on the chain (the Mouse is
  the exception: it can bite the Lion). Attacks resolve from the top of the
  chain down, so an animal that is eaten doesn't get its own meal.

The biggest predators starve after two rounds in a row without food. A fallen
animal's identity is announced. After the last round, everyone whose goal is
met wins together.
"""

from __future__ import annotations

from .base import Game, GameError, need_seat, option

HABITATS = ("plains", "river", "sky", "forest")

ROLES: dict[str, dict] = {
    "lion": {"name": "Lion", "rank": 1, "home": "plains", "hungry": True, "goal": "Survive. Starves after two rounds in a row without a meal."},
    "crocodile": {"name": "Crocodile", "rank": 2, "home": "river", "hungry": True, "goal": "Survive. Starves after two rounds in a row without a meal."},
    "eagle": {"name": "Eagle", "rank": 2, "home": "sky", "hungry": True, "goal": "Survive. Starves after two rounds in a row without a meal."},
    "hyena": {"name": "Hyena", "rank": 3, "home": "plains", "hungry": False, "goal": "Survive, and see the Lion fall."},
    "snake": {"name": "Snake", "rank": 3, "home": "forest", "hungry": False, "goal": "Survive, with at least three animals fallen by the end."},
    "crow": {"name": "Crow", "rank": 4, "home": "sky", "hungry": False, "goal": "Name a champion by the end of round 2. You win if they win, alive or not."},
    "otter": {"name": "Otter", "rank": 4, "home": "river", "hungry": False, "goal": "Survive, and see the Crocodile fall."},
    "chameleon": {"name": "Chameleon", "rank": 4, "home": "forest", "hungry": False, "goal": "Survive. Anyone who peeks at you sees a different animal."},
    "egret": {"name": "Egret", "rank": 4, "home": "river", "hungry": False, "goal": "Survive, and keep the Crocodile alive too."},
    "deer": {"name": "Deer", "rank": 5, "home": "plains", "hungry": False, "goal": "Survive."},
    "rabbit": {"name": "Rabbit", "rank": 5, "home": "forest", "hungry": False, "goal": "Survive."},
    "duck": {"name": "Duck", "rank": 5, "home": None, "hungry": False, "goal": "Survive. Walks, swims and flies: never has to go home."},
    "mouse": {"name": "Mouse", "rank": 5, "home": "forest", "hungry": False, "goal": "Survive. The only animal that can bite the Lion."},
}
# Animals in play for n players: the first n of this list.
ORDER = ["lion", "deer", "crocodile", "rabbit", "hyena", "duck", "mouse", "eagle", "otter", "snake", "crow", "chameleon", "egret"]
PEEK_SECONDS = 45


def the(role: str) -> str:
    return f"the {ROLES[role]['name']}"


class Apex(Game):
    id = "apex"
    min_players = 6
    max_players = 13
    options_schema = {
        "rounds": option(4, [3, 4, 5]),
        "talk": option(90, [45, 60, 90, 120, 180]),
        "hunt": option(30, [15, 20, 30, 45]),
    }

    def setup(self, now: float) -> None:
        deal = ORDER[: self.n]
        self.in_play = sorted(deal, key=lambda r: (ROLES[r]["rank"], ORDER.index(r)))
        self.rng.shuffle(deal)
        self.role: list[str] = deal
        self.alive = [True] * self.n
        self.fed: list[set[int]] = [set() for _ in range(self.n)]
        self.loc: list[str | None] = [None] * self.n
        self.last: list[str | None] = [None] * self.n
        self.notes: list[list[dict]] = [[] for _ in range(self.n)]
        self.known: list[dict[int, str]] = [{} for _ in range(self.n)]  # seat -> what they believe
        self.too_big: list[set[int]] = [set() for _ in range(self.n)]
        self.peeks: dict[int, int] = {}
        self.attacks: dict[int, int | None] = {}
        self.champion: int | None = None
        self.history: list[dict] = []
        self.round = 0
        self.phase = "peek"
        self.event("peek", "Every animal is dealt. Choose one player to peek at.")
        self.set_timer(now, PEEK_SECONDS)

    # ---- helpers ----------------------------------------------------------------------
    def info(self, seat: int) -> dict:
        return ROLES[self.role[seat]]

    def seat_of(self, role: str) -> int | None:
        return next((i for i in range(self.n) if self.role[i] == role), None)

    def must_return(self, seat: int) -> bool:
        home = self.info(seat)["home"]
        return home is not None and self.last[seat] is not None and self.last[seat] != home

    def mates(self, seat: int) -> list[int]:
        if self.loc[seat] is None:
            return []
        return [j for j in range(self.n) if j != seat and self.alive[j] and self.loc[j] == self.loc[seat]]

    def can_attack(self, seat: int) -> bool:
        return self.alive[seat] and (self.info(seat)["rank"] <= 4 or self.role[seat] == "mouse")

    def needs_champion(self, seat: int) -> bool:
        return self.role[seat] == "crow" and self.champion is None and self.round == 2 and self.alive[seat]

    def note(self, seat: int, text: str) -> None:
        self.notes[seat].append({"round": self.round, "text": text})

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "peek":
            return [i for i in range(self.n) if i not in self.peeks]
        if self.phase == "move":
            return [i for i in range(self.n) if self.alive[i] and self.loc[i] is None]
        out = []
        for i in range(self.n):
            hunting = self.can_attack(i) and self.mates(i) and i not in self.attacks
            if hunting or (self.phase == "hunt" and self.needs_champion(i)):
                out.append(i)
        return out

    # ---- actions ----------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if kind == "champion":
            if self.role[seat] != "crow" or self.round > 2:
                raise GameError("Only the Crow names a champion, and only until the end of round 2.")
            self.champion = need_seat(self, action, not_self=seat)
            self.note(seat, f"You name {self.name(self.champion)} as your champion.")
            if self.phase == "hunt" and not self.awaiting():
                self._resolve(now)
            return
        if not self.alive[seat]:
            raise GameError("You've fallen. Watch from the sidelines.")
        if self.phase == "peek":
            if kind != "peek" or seat in self.peeks:
                raise GameError("Choose a player to peek at.")
            self._peek(seat, need_seat(self, action, not_self=seat))
            if not self.awaiting():
                self._start_round(now)
            return
        if self.phase == "move":
            if kind != "move" or action.get("habitat") not in HABITATS:
                raise GameError("Choose a habitat.")
            if self.must_return(seat):
                raise GameError("You were away from home last round: you must go back.")
            self.loc[seat] = action["habitat"]
            if not self.awaiting():
                self._reveal(now)
            return
        if kind == "pass":
            if seat not in self.awaiting() or not self.can_attack(seat):
                raise GameError("Nothing to decide right now.")
            self.attacks[seat] = None
        elif kind == "attack":
            if not self.can_attack(seat):
                raise GameError("Nothing is below you on the chain: lie low.")
            if seat in self.attacks:
                raise GameError("You've already made your move this round.")
            target = need_seat(self, action, not_self=seat)
            if target not in self.mates(seat):
                raise GameError("You can only attack an animal in your habitat.")
            self.attacks[seat] = target
        else:
            raise GameError("Attack an animal in your habitat, or hold back.")
        if not self.awaiting():
            self._resolve(now)

    def _peek(self, seat: int, target: int) -> None:
        self.peeks[seat] = target
        shown = self.role[target]
        if shown == "chameleon":
            pool = [r for r in self.in_play if r not in ("chameleon", self.role[seat])]
            shown = self.rng.choice(pool)
        self.known[seat][target] = shown
        self.note(seat, f"You peek at {self.name(target)}: {the(shown)}.")

    # ---- flow ---------------------------------------------------------------------------
    def _start_round(self, now: float) -> None:
        self.round += 1
        self.phase = "move"
        self.last = list(self.loc)
        self.loc = [None] * self.n
        self.attacks = {}
        for i in range(self.n):
            if self.alive[i] and self.must_return(i):
                self.loc[i] = self.info(i)["home"]
        self.event("move", f"Round {self.round}: talk, then pick a habitat.")
        self.set_timer(now, self.opts["talk"])
        if not self.awaiting():
            self._reveal(now)

    def _reveal(self, now: float) -> None:
        for i in range(self.n):
            if self.alive[i] and self.loc[i] is None:
                self.loc[i] = self.info(i)["home"] or self.rng.choice(HABITATS)
        self.phase = "hunt"
        parts = []
        for h in HABITATS:
            who = [self.name(i) for i in range(self.n) if self.alive[i] and self.loc[i] == h]
            parts.append(f"{h.title()}: {', '.join(who) if who else 'empty'}")
        self.event("reveal", " · ".join(parts))
        self.set_timer(now, self.opts["hunt"])
        if not self.awaiting():
            self._resolve(now)

    def _resolve(self, now: float) -> None:
        order = sorted(
            ((a, t) for a, t in self.attacks.items() if t is not None),
            key=lambda at: (self.info(at[0])["rank"], self.rng.random()),
        )
        deaths: list[dict] = []
        for a, t in order:
            if not self.alive[a]:
                continue  # eaten before its own attack came round
            if not self.alive[t]:
                self.note(a, f"Something got to {self.name(t)} before you did.")
                continue
            if self.role[a] == "mouse":
                works = self.role[t] == "lion"
            else:
                works = self.info(t)["rank"] > self.info(a)["rank"]
            if not works:
                self.too_big[a].add(t)
                self.note(a, f"Your attack on {self.name(t)} came to nothing: they're not below you on the chain.")
                continue
            self.alive[t] = False
            self.fed[a].add(self.round)
            deaths.append({"seat": t, "role": self.role[t], "how": "attacked"})
            self.note(a, f"You brought down {self.name(t)}, {the(self.role[t])}.")
            self.note(t, "You were attacked and fell.")
        if self.round >= 2:
            for i in range(self.n):
                if self.alive[i] and self.info(i)["hungry"] and not ({self.round, self.round - 1} & self.fed[i]):
                    self.alive[i] = False
                    deaths.append({"seat": i, "role": self.role[i], "how": "starved"})
                    self.note(i, "Two rounds without a meal: you starved.")
        crow = self.seat_of("crow")
        if self.round == 2 and crow is not None and self.champion is None:
            self.champion = self.rng.choice([i for i in range(self.n) if i != crow])
            self.note(crow, f"No champion named: the wind picks {self.name(self.champion)} for you.")
        self.history.append({"round": self.round, "where": {str(i): self.loc[i] for i in range(self.n) if self.loc[i]}, "deaths": deaths})
        if deaths:
            text = "; ".join(f"{self.name(d['seat'])}, {the(d['role'])}, {'starved' if d['how'] == 'starved' else 'fell'}" for d in deaths)
            self.event("deaths", f"End of round {self.round}: {text}.")
        else:
            self.event("deaths", f"End of round {self.round}: every animal survived.")
        if self.round >= self.opts["rounds"]:
            self.phase = "done"
            self.finish()
            return
        self._start_round(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "peek":
            for i in self.awaiting():
                self._peek(i, self.rng.choice([j for j in range(self.n) if j != i]))
            self._start_round(now)
        elif self.phase == "move":
            self._reveal(now)
        else:
            for i in range(self.n):
                if self.can_attack(i) and self.mates(i) and i not in self.attacks:
                    self.attacks[i] = None
            self._resolve(now)

    # ---- outcome ------------------------------------------------------------------------
    def wins(self, i: int) -> bool:
        role, alive = self.role[i], self.alive[i]
        if role == "hyena":
            lion = self.seat_of("lion")
            return alive and (lion is None or not self.alive[lion])
        if role == "snake":
            return alive and self.alive.count(False) >= 3
        if role == "otter":
            c = self.seat_of("crocodile")
            return alive and c is not None and not self.alive[c]
        if role == "egret":
            c = self.seat_of("crocodile")
            return alive and (c is None or self.alive[c])
        if role == "crow":
            return self.champion is not None and self.champion != i and self.wins(self.champion)
        return alive

    def results(self) -> list[dict]:
        won = [self.wins(i) for i in range(self.n)]
        lost_rank = won.count(True) + 1
        return [
            {
                "seat": i,
                "rank": 1 if won[i] else lost_rank,
                "score": int(won[i]),
                "won": won[i],
                "label": f"{the(self.role[i])} · {'alive' if self.alive[i] else 'fallen'}",
            }
            for i in range(self.n)
        ]

    # ---- views --------------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        done = self.finished
        me = seat if seat is not None and 0 <= seat < self.n else None
        shown = self.phase in ("hunt", "done")
        mine = None
        if me is not None:
            info = self.info(me)
            mine = {
                "role": self.role[me],
                "alive": self.alive[me],
                "where": self.loc[me],
                "mustReturn": self.phase == "move" and self.must_return(me),
                "peeked": self.peeks.get(me),
                "attack": self.attacks.get(me, -1) if me in self.attacks else None,
                "decided": me in self.attacks,
                "canAttack": self.phase == "hunt" and self.can_attack(me) and bool(self.mates(me)) and me not in self.attacks,
                "mates": self.mates(me) if shown else [],
                "fed": sorted(self.fed[me]),
                "hungry": info["hungry"],
                "champion": self.champion if self.role[me] == "crow" else None,
                "canChampion": self.role[me] == "crow" and self.round <= 2 and not done,
                "notes": self.notes[me][-30:],
            }
        return {
            "phase": self.phase,
            "round": self.round,
            "rounds": self.opts["rounds"],
            "roles": {r: ROLES[r] for r in self.in_play},
            "inPlay": self.in_play,
            "alive": self.alive,
            "fallen": {str(i): self.role[i] for i in range(self.n) if not self.alive[i]},
            "where": {str(i): self.loc[i] for i in range(self.n) if self.alive[i] and self.loc[i]} if shown else {},
            "history": self.history,
            "me": mine,
            "timers": {"peek": PEEK_SECONDS, "move": self.opts["talk"], "hunt": self.opts["hunt"]},
            "reveal": {"roles": self.role, "winners": [i for i in range(self.n) if self.wins(i)], "champion": self.champion} if done else None,
        }

    # ---- bots ---------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        info = self.info(seat)
        if self.phase == "peek":
            return {"type": "peek", "target": self.rng.choice([j for j in range(self.n) if j != seat])}
        if self.phase == "move":
            home = info["home"]
            stay = 0.75 if info["hungry"] else 0.6
            if home and self.rng.random() < stay:
                return {"type": "move", "habitat": home}
            return {"type": "move", "habitat": self.rng.choice(HABITATS)}
        if self.needs_champion(seat):
            known = self.known[seat]
            strong = [j for j, r in known.items() if self.alive[j] and r in ("lion", "crocodile", "eagle")]
            others = [j for j in range(self.n) if j != seat and self.alive[j]] or [j for j in range(self.n) if j != seat]
            return {"type": "champion", "target": self.rng.choice(strong or others)}
        mates = self.mates(seat)
        if self.role[seat] == "mouse":
            lions = [j for j in mates if self.known[seat].get(j) == "lion"]
            return {"type": "attack", "target": lions[0]} if lions else {"type": "pass"}

        def edible(j: int) -> bool:
            if j in self.too_big[seat]:
                return False
            k = self.known[seat].get(j)
            return k is None or ROLES[k]["rank"] > info["rank"]

        sure = [j for j in mates if self.known[seat].get(j) and edible(j)]
        maybe = [j for j in mates if edible(j)]
        eager = 0.95 if info["hungry"] else 0.6 if self.role[seat] == "snake" else 0.3
        if maybe and self.rng.random() < eager:
            return {"type": "attack", "target": self.rng.choice(sure or maybe)}
        return {"type": "pass"}
