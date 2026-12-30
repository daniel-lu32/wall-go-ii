"""Write the frontend's copy of game metadata (player counts, options).

    uv run python -m app.export_meta

The frontend reads frontend/src/games/meta.json; tests/test_catalog.py fails
if it is out of date, so the two sides can never drift apart.
"""

from __future__ import annotations

import json
from pathlib import Path

from .games import ALL

TARGET = Path(__file__).resolve().parents[2] / "frontend" / "src" / "games" / "meta.json"


def render() -> str:
    return json.dumps([g.meta() for g in ALL], indent=2) + "\n"


if __name__ == "__main__":
    TARGET.write_text(render())
    print(f"wrote {TARGET}")
