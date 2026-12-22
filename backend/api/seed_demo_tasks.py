"""Create the BuildIQ-local browser task snapshot fixture."""

from __future__ import annotations

import json
from pathlib import Path

SNAPSHOT_DIR = Path(__file__).resolve().parents[1] / ".buildiq"
SNAPSHOT_PATH = SNAPSHOT_DIR / "task-snapshot.json"
SNAPSHOT_PAYLOAD = {
    "schemaVersion": 1,
    "revision": "fixture-baseline",
    "tasks": [
        {
            "id": "delivery",
            "text": "Confirm Friday\u2019s delivery",
            "complete": False,
        },
        {
            "id": "quote",
            "text": "Review the supplier quote",
            "complete": False,
        },
        {
            "id": "receipts",
            "text": "File last month\u2019s receipts",
            "complete": True,
        },
    ],
}


def write_snapshot(snapshot_path: Path = SNAPSHOT_PATH) -> bool:
    """Write the fixture snapshot only when it does not already exist."""
    if snapshot_path.exists():
        return False

    snapshot_path.parent.mkdir(parents=True, exist_ok=True)
    snapshot_path.write_text(
        f"{json.dumps(SNAPSHOT_PAYLOAD, indent=2)}\n",
        encoding="utf-8",
    )

    return True


def main() -> None:
    """Run the seed command entry point."""
    write_snapshot()


if __name__ == "__main__":
    main()
