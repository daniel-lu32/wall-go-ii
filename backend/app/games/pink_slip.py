"""Pink Slip: secret jobs in a five-level company, three departments, four rounds.

Each player is dealt a secret role with a rank (1 at the top, 5 at the
bottom), a home department and a goal of its own. After everyone reads one
other player's personnel file, every round runs in two steps:

* Move: everyone secretly picks a department. Anyone who spent the last round
  outside their own department must go back. Then all locations are shown.
* Review: anyone may try to fire one colleague in the same department. It
  only works on someone strictly below you. Trying to fire the CEO gets you
  fired instead, except for the Whistleblower, the one person who can bring
  the CEO down. Firings resolve from the top of the company down.

A fired player's role is announced. Goals don't always need you to keep your
job. After the last round, everyone whose goal is met wins together.
"""

from __future__ import annotations

from .base import Game, GameError, need_seat, option

DEPARTMENTS = ("sales", "accounts", "research")

ROLES: dict[str, dict] = {
    "ceo": {"name": "CEO", "rank": 1, "home": None, "goal": "Stay on, with at least two people fired by the end. Anyone who tries to fire you is fired instead."},
    "head_sales": {"name": "Head of Sales", "rank": 2, "home": "sales", "goal": "Stay on, and fire at least one person yourself."},
    "cfo": {"name": "Finance Chief", "rank": 2, "home": "accounts", "goal": "Stay on, and fire at least one person yourself."},
    "manager": {"name": "Ambitious Manager", "rank": 3, "home": "sales", "goal": "Stay on, and see the Head of Sales fired."},
    "auditor": {"name": "Auditor", "rank": 3, "home": "accounts", "goal": "Stay on, with at least three people fired by the end."},
    "assistant": {"name": "Assistant", "rank": 4, "home": "research", "goal": "Name a boss to back by the end of round 2. You win if they win, whatever happens to you."},
    "union": {"name": "Union Rep", "rank": 4, "home": "accounts", "goal": "Stay on, and see the Finance Chief fired."},
    "mole": {"name": "Mole", "rank": 4, "home": "research", "goal": "Stay on. Anyone who reads your file sees a different role."},
    "deputy": {"name": "Loyal Deputy", "rank": 4, "home": "sales", "goal": "Stay on, and keep the Head of Sales in a job too."},
    "clerk": {"name": "Clerk", "rank": 5, "home": "accounts", "goal": "Stay on."},
    "researcher": {"name": "Researcher", "rank": 5, "home": "research", "goal": "Stay on."},
    "temp": {"name": "Temp", "rank": 5, "home": None, "goal": "Stay on. Works anywhere: never has to go back."},
    "whistleblower": {"name": "Whistleblower", "rank": 5, "home": "research", "goal": "Stay on. The only person who can fire the CEO, and the only one you can fire."},
}
# Roles in play for n players: the first n of this list.
ORDER = ["ceo", "clerk", "head_sales", "researcher", "manager", "temp", "whistleblower", "cfo", "union", "auditor", "assistant", "mole", "deputy"]
FILE_SECONDS = 45
QUOTA = ("head_sales", "cfo")


def the(role: str) -> str:
    return f"the {ROLES[role]['name']}"


class PinkSlip(Game):
    id = "pink-slip"
    min_players = 6
    max_players = 13
    options_schema = {
        "rounds": option(4, [3, 4, 5]),
        "talk": option(90, [45, 60, 90, 120, 180]),
        "review": option(30, [15, 20, 30, 45]),
    }

    def setup(self, now: float) -> None:
        deal = ORDER[: self.n]
        self.in_play = sorted(deal, key=lambda r: (ROLES[r]["rank"], ORDER.index(r)))
        self.rng.shuffle(deal)
        self.role: list[str] = deal
        self.employed = [True] * self.n
        self.fired_by = [0] * self.n
        self.loc: list[str | None] = [None] * self.n
        self.last: list[str | None] = [None] * self.n
        self.notes: list[list[dict]] = [[] for _ in range(self.n)]
        self.known: list[dict[int, str]] = [{} for _ in range(self.n)]
        self.too_senior: list[set[int]] = [set() for _ in range(self.n)]
        self.files: dict[int, int] = {}
        self.orders: dict[int, int | None] = {}
        self.backer: int | None = None
        self.history: list[dict] = []
        self.round = 0
        self.phase = "files"
        self.event("files", "Everyone has a job. Choose one colleague whose personnel file you'll read.")
        self.set_timer(now, FILE_SECONDS)

    # ---- helpers ------------------------------------------------------------------------------
    def info(self, seat: int) -> dict:
        return ROLES[self.role[seat]]

    def seat_of(self, role: str) -> int | None:
        return next((i for i in range(self.n) if self.role[i] == role), None)

    def must_return(self, seat: int) -> bool:
        home = self.info(seat)["home"]
        return home is not None and self.last[seat] is not None and self.last[seat] != home

    def colleagues(self, seat: int) -> list[int]:
        if self.loc[seat] is None:
            return []
        return [j for j in range(self.n) if j != seat and self.employed[j] and self.loc[j] == self.loc[seat]]

    def can_fire(self, seat: int) -> bool:
        return self.employed[seat] and (self.info(seat)["rank"] <= 4 or self.role[seat] == "whistleblower")

    def needs_backer(self, seat: int) -> bool:
        return self.role[seat] == "assistant" and self.backer is None and self.round == 2

    def fired_count(self) -> int:
        return self.employed.count(False)

    def note(self, seat: int, text: str) -> None:
        self.notes[seat].append({"round": self.round, "text": text})

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "files":
            return [i for i in range(self.n) if i not in self.files]
        if self.phase == "move":
            return [i for i in range(self.n) if self.employed[i] and self.loc[i] is None]
        out = []
        for i in range(self.n):
            deciding = self.can_fire(i) and self.colleagues(i) and i not in self.orders
            if deciding or self.needs_backer(i):
                out.append(i)
        return out

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if kind == "back":
            if self.role[seat] != "assistant" or self.round > 2:
                raise GameError("Only the Assistant names a boss, and only until the end of round 2.")
            self.backer = need_seat(self, action, not_self=seat)
            self.note(seat, f"You back {self.name(self.backer)}.")
            if self.phase == "review" and not self.awaiting():
                self._resolve(now)
            return
        if not self.employed[seat] and self.phase != "files":
            raise GameError("You've been let go. Watch from the car park.")
        if self.phase == "files":
            if kind != "file" or seat in self.files:
                raise GameError("Choose a colleague's file to read.")
            self._read(seat, need_seat(self, action, not_self=seat))
            if not self.awaiting():
                self._start_round(now)
            return
        if self.phase == "move":
            if kind != "move" or action.get("dept") not in DEPARTMENTS:
                raise GameError("Choose a department.")
            if self.must_return(seat):
                raise GameError("You were out of your department last round: you must go back.")
            self.loc[seat] = action["dept"]
            if not self.awaiting():
                self._reveal(now)
            return
        if kind == "pass":
            if seat not in self.awaiting() or not self.can_fire(seat):
                raise GameError("Nothing to decide right now.")
            self.orders[seat] = None
        elif kind == "fire":
            if not self.can_fire(seat):
                raise GameError("Nobody answers to you. Keep your head down.")
            if seat in self.orders:
                raise GameError("You've already decided this round.")
            target = need_seat(self, action, not_self=seat)
            if target not in self.colleagues(seat):
                raise GameError("You can only fire someone in your department.")
            self.orders[seat] = target
        else:
            raise GameError("Fire a colleague here, or let it go.")
        if not self.awaiting():
            self._resolve(now)

    def _read(self, seat: int, target: int) -> None:
        self.files[seat] = target
        shown = self.role[target]
        if shown == "mole":
            shown = self.rng.choice([r for r in self.in_play if r not in ("mole", self.role[seat])])
        self.known[seat][target] = shown
        self.note(seat, f"You read {self.name(target)}'s file: {the(shown)}.")

    # ---- flow ---------------------------------------------------------------------------------
    def _start_round(self, now: float) -> None:
        self.round += 1
        self.phase = "move"
        self.last = list(self.loc)
        self.loc = [None] * self.n
        self.orders = {}
        for i in range(self.n):
            if self.employed[i] and self.must_return(i):
                self.loc[i] = self.info(i)["home"]
        self.event("move", f"Round {self.round}: talk, then pick a department.")
        self.set_timer(now, self.opts["talk"])
        if not self.awaiting():
            self._reveal(now)

    def _reveal(self, now: float) -> None:
        for i in range(self.n):
            if self.employed[i] and self.loc[i] is None:
                self.loc[i] = self.info(i)["home"] or self.rng.choice(DEPARTMENTS)
        self.phase = "review"
        parts = []
        for d in DEPARTMENTS:
            who = [self.name(i) for i in range(self.n) if self.employed[i] and self.loc[i] == d]
            parts.append(f"{d.title()}: {', '.join(who) if who else 'empty'}")
        self.event("reveal", " · ".join(parts))
        self.set_timer(now, self.opts["review"])
        if not self.awaiting():
            self._resolve(now)

    def _resolve(self, now: float) -> None:
        order = sorted(
            ((a, t) for a, t in self.orders.items() if t is not None),
            key=lambda at: (self.info(at[0])["rank"], self.rng.random()),
        )
        out: list[dict] = []
        for a, t in order:
            if not self.employed[a]:
                continue  # let go before their own decision came round
            if not self.employed[t]:
                self.note(a, f"{self.name(t)} was already gone by the time you got to them.")
                continue
            if self.role[t] == "ceo":
                if self.role[a] == "whistleblower":
                    self.employed[t] = False
                    self.fired_by[a] += 1
                    out.append({"seat": t, "role": "ceo", "how": "fired"})
                    self.note(a, f"You blew the whistle on {self.name(t)}, the CEO. They're out.")
                    self.note(t, "The Whistleblower brought you down.")
                else:
                    self.employed[a] = False
                    out.append({"seat": a, "role": self.role[a], "how": "overreach"})
                    self.note(a, f"You tried to fire {self.name(t)}. They're the CEO: you're fired instead.")
                continue
            if self.role[a] == "whistleblower" or self.info(t)["rank"] <= self.info(a)["rank"]:
                self.too_senior[a].add(t)
                self.note(a, f"Your attempt to fire {self.name(t)} went nowhere: they don't answer to you.")
                continue
            self.employed[t] = False
            self.fired_by[a] += 1
            out.append({"seat": t, "role": self.role[t], "how": "fired"})
            self.note(a, f"You fired {self.name(t)}, {the(self.role[t])}.")
            self.note(t, "You were handed a pink slip.")
        assistant = self.seat_of("assistant")
        if self.round == 2 and assistant is not None and self.backer is None:
            self.backer = self.rng.choice([i for i in range(self.n) if i != assistant])
            self.note(assistant, f"No boss named: you end up backing {self.name(self.backer)}.")
        self.history.append({"round": self.round, "where": {str(i): self.loc[i] for i in range(self.n) if self.loc[i]}, "out": out})
        if out:
            text = "; ".join(
                f"{self.name(d['seat'])}, {the(d['role'])}, {'fired for overreach' if d['how'] == 'overreach' else 'fired'}" for d in out
            )
            self.event("out", f"End of round {self.round}: {text}.")
        else:
            self.event("out", f"End of round {self.round}: everyone keeps their job.")
        if self.round >= self.opts["rounds"]:
            self.phase = "done"
            self.finish()
            return
        self._start_round(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "files":
            for i in self.awaiting():
                self._read(i, self.rng.choice([j for j in range(self.n) if j != i]))
            self._start_round(now)
        elif self.phase == "move":
            self._reveal(now)
        else:
            for i in range(self.n):
                if self.can_fire(i) and self.colleagues(i) and i not in self.orders:
                    self.orders[i] = None
            self._resolve(now)

    # ---- outcome ------------------------------------------------------------------------------
    def wins(self, i: int) -> bool:
        role, on = self.role[i], self.employed[i]
        if role == "ceo":
            return on and self.fired_count() >= 2
        if role in QUOTA:
            return on and self.fired_by[i] >= 1
        if role == "manager":
            h = self.seat_of("head_sales")
            return on and (h is None or not self.employed[h])
        if role == "auditor":
            return on and self.fired_count() >= 3
        if role == "union":
            c = self.seat_of("cfo")
            return on and c is not None and not self.employed[c]
        if role == "deputy":
            h = self.seat_of("head_sales")
            return on and (h is None or self.employed[h])
        if role == "assistant":
            return self.backer is not None and self.backer != i and self.wins(self.backer)
        return on

    def results(self) -> list[dict]:
        won = [self.wins(i) for i in range(self.n)]
        lost_rank = won.count(True) + 1
        return [
            {
                "seat": i,
                "rank": 1 if won[i] else lost_rank,
                "score": int(won[i]),
                "won": won[i],
                "label": f"{the(self.role[i])} · {'kept the job' if self.employed[i] else 'fired'}",
            }
            for i in range(self.n)
        ]

    def view(self, seat: int | None) -> dict:
        done = self.finished
        me = seat if seat is not None and 0 <= seat < self.n else None
        shown = self.phase in ("review", "done")
        mine = None
        if me is not None:
            mine = {
                "role": self.role[me],
                "employed": self.employed[me],
                "where": self.loc[me],
                "mustReturn": self.phase == "move" and self.must_return(me),
                "read": self.files.get(me),
                "order": self.orders.get(me, -1) if me in self.orders else None,
                "decided": me in self.orders,
                "canFire": self.phase == "review" and self.can_fire(me) and bool(self.colleagues(me)) and me not in self.orders,
                "colleagues": self.colleagues(me) if shown else [],
                "firedBy": self.fired_by[me],
                "backer": self.backer if self.role[me] == "assistant" else None,
                "canBack": self.role[me] == "assistant" and self.round <= 2 and not done,
                "notes": self.notes[me][-30:],
            }
        return {
            "phase": self.phase,
            "round": self.round,
            "rounds": self.opts["rounds"],
            "roles": {r: ROLES[r] for r in self.in_play},
            "inPlay": self.in_play,
            "employed": self.employed,
            "firedRoles": {str(i): self.role[i] for i in range(self.n) if not self.employed[i]},
            "where": {str(i): self.loc[i] for i in range(self.n) if self.employed[i] and self.loc[i]} if shown else {},
            "history": self.history,
            "me": mine,
            "timers": {"files": FILE_SECONDS, "move": self.opts["talk"], "review": self.opts["review"]},
            "reveal": {"roles": self.role, "winners": [i for i in range(self.n) if self.wins(i)], "backer": self.backer} if done else None,
        }

    # ---- bots ---------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        info = self.info(seat)
        role = self.role[seat]
        if self.phase == "files":
            return {"type": "file", "target": self.rng.choice([j for j in range(self.n) if j != seat])}
        if self.phase == "move":
            home = info["home"]
            stay = 0.7 if role in QUOTA else 0.6
            if home and self.rng.random() < stay:
                return {"type": "move", "dept": home}
            return {"type": "move", "dept": self.rng.choice(DEPARTMENTS)}
        if self.needs_backer(seat):
            known = self.known[seat]
            strong = [j for j, r in known.items() if r in ("ceo", "head_sales", "cfo")]
            others = [j for j in range(self.n) if j != seat and self.employed[j]] or [j for j in range(self.n) if j != seat]
            return {"type": "back", "target": self.rng.choice(strong or others)}
        here = self.colleagues(seat)
        if role == "whistleblower":
            ceos = [j for j in here if self.known[seat].get(j) == "ceo"]
            return {"type": "fire", "target": ceos[0]} if ceos else {"type": "pass"}

        def safe(j: int) -> bool:
            if j in self.too_senior[seat]:
                return False
            k = self.known[seat].get(j)
            if k is None:
                return role == "ceo" or self.rng.random() < 0.5  # an unknown might be the CEO
            return k != "ceo" and ROLES[k]["rank"] > info["rank"]

        sure = [j for j in here if self.known[seat].get(j) and safe(j)]
        maybe = [j for j in here if safe(j)]
        if role in QUOTA and self.fired_by[seat]:
            eager = 0.2
        else:
            eager = 0.85 if role in QUOTA or role == "ceo" else 0.5 if role == "auditor" else 0.15
        if maybe and self.rng.random() < eager:
            return {"type": "fire", "target": self.rng.choice(sure or maybe)}
        return {"type": "pass"}
