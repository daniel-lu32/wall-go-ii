"""Blind Hold'em: Blind Bluff with two shared cards.

A 40-card deck (four of each 1-10). Each hand deals one private card to each
player, held so only the rival sees it, plus two shared cards everyone sees.
Your hand is your card plus the two shared cards: three of a kind beats a
straight (three in a row), which beats a pair, which beats a high card; ties
within a rank go to the higher cards, and an exact tie carries the pot.
Folding a pair costs five extra chips, folding a straight or better ten.
"""

from __future__ import annotations

from .base import TURN_CHOICES, option
from .blind_bluff import BlindBluff

RANK_NAMES = ["high card", "pair", "straight", "three of a kind"]


def hand_key(cards: list[int]) -> tuple:
    a, b, c = sorted(cards, reverse=True)
    if a == b == c:
        return (3, a)
    if a - 1 == b and b - 1 == c:
        return (2, a)
    if a == b or b == c:
        pair = b
        kicker = c if a == b else a
        return (1, pair, kicker)
    return (0, a, b, c)


def hand_name(cards: list[int]) -> str:
    key = hand_key(cards)
    if key[0] == 3:
        return f"three {key[1]}s"
    if key[0] == 2:
        return f"a straight to {key[1]}"
    if key[0] == 1:
        return f"a pair of {key[1]}s"
    return f"{key[1]} high"


class BlindHoldem(BlindBluff):
    id = "blind-holdem"
    options_schema = {
        "chips": option(20, [10, 20, 30, 50]),
        "turn": option(30, TURN_CHOICES),
        "hands": option(0, [0, 15, 25, 40]),
    }
    COPIES = 4

    def _deal(self) -> None:
        self.cards = [self._draw(), self._draw()]
        self.shared = [self._draw(), self._draw()]

    def _cmp(self, mine: int, theirs: int) -> int:
        a = hand_key([mine, *self.shared])
        b = hand_key([theirs, *self.shared])
        return (a > b) - (a < b)

    def _fine_for(self, card: int) -> tuple[int, str]:
        rank = hand_key([card, *self.shared])[0]
        if rank >= 2:
            return 10, "a straight" if rank == 2 else "three of a kind"
        if rank == 1:
            return 5, "a pair"
        return 0, ""

    def _describe(self, seat: int) -> str:
        return hand_name([self.cards[seat], *self.shared])

    def _revealed_cards(self) -> list[int]:
        return [*self.cards, *self.shared]

    def _visible_to(self, seat: int) -> list[int]:
        return [self.cards[1 - seat], *self.shared]

    def _record_extra(self) -> dict:
        return {"shared": list(self.shared), "names": [self._describe(0), self._describe(1)]}

    def _view_extra(self, seat: int | None) -> dict:
        shared = getattr(self, "shared", None)
        return {"shared": list(shared) if shared and not self.finished else None}
