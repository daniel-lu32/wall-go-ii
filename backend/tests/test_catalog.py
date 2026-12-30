from __future__ import annotations

from app.export_meta import TARGET, render
from app.games import ALL


def test_frontend_meta_is_current():
    assert TARGET.exists(), "run: uv run python -m app.export_meta"
    assert TARGET.read_text() == render(), "frontend meta.json is stale; run: uv run python -m app.export_meta"


def test_every_game_has_a_frontend():
    games = TARGET.parent
    catalog = (games / "catalog.ts").read_text()
    registry = (games / "registry.tsx").read_text()
    problems = []
    for g in ALL:
        folder = games / g.id
        for f in ("info.ts", "View.tsx", "Art.tsx"):
            if not (folder / f).exists():
                problems.append(f"{g.id}/{f} missing")
        info = folder / "info.ts"
        if info.exists() and f'id: "{g.id}",' not in info.read_text():
            problems.append(f"{g.id}/info.ts has the wrong id")
        if f'from "./{g.id}/info"' not in catalog:
            problems.append(f"{g.id} not imported in catalog.ts")
        if f'import("./{g.id}/View")' not in registry or f'from "./{g.id}/Art"' not in registry:
            problems.append(f"{g.id} not registered in registry.tsx")
    assert not problems, problems
