"""Skill ratings for free-for-all and two-player games (OpenSkill, Plackett-Luce).

Each player keeps (mu, sigma) per game and overall. The number shown on the
site is a conservative estimate, 1000 + 40 * (mu - 3 * sigma), so a new player
starts at 1000 and climbs as results come in and uncertainty shrinks.
"""

from __future__ import annotations

from openskill.models import PlackettLuce

MU = 25.0
SIGMA = 25.0 / 3.0
_model = PlackettLuce(mu=MU, sigma=SIGMA)


def rate(entries: list[tuple[float, float]], ranks: list[int]) -> list[tuple[float, float]]:
    """New (mu, sigma) for each entry, given competition ranks (1 = best)."""
    if len(entries) < 2:
        return list(entries)
    teams = [[_model.rating(mu=mu, sigma=sigma)] for mu, sigma in entries]
    rated = _model.rate(teams, ranks=ranks)
    return [(team[0].mu, team[0].sigma) for team in rated]


def display(mu: float, sigma: float) -> int:
    return round(1000 + 40 * (mu - 3 * sigma))


def dense_ranks(ranks: list[int]) -> list[int]:
    """Re-rank a subset (e.g. humans only) so ranks start at 1 and keep ties."""
    order = sorted(set(ranks))
    return [order.index(r) + 1 for r in ranks]
