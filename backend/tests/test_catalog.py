from __future__ import annotations

import re

from app.export_meta import TARGET, render
from app.games import ALL


def test_frontend_meta_is_current():
    assert TARGET.exists(), "run: uv run python -m app.export_meta"
    assert TARGET.read_text() == render(), "frontend meta.json is stale; run: uv run python -m app.export_meta"


def test_every_game_is_in_the_frontend_catalog():
    catalog = (TARGET.parent / "catalog.ts").read_text()
    ids = set(re.findall(r'^\s+id: "([a-z0-9-]+)",', catalog, re.M))
    missing = [g.id for g in ALL if g.id not in ids]
    assert not missing, f"add these games to frontend/src/games/catalog.ts: {missing}"
