"""Validate the exported annual JSON against the export contract and known records."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public" / "data"


def main() -> None:
    index = json.loads((DATA / "index.json").read_text(encoding="utf-8"))
    files = list((DATA / "years").glob("*.json"))
    assert len(files) == len(index["years"]) == 2107
    total = 0
    low_confidence = 0
    blank = 0
    for summary in index["years"]:
        path = DATA / "years" / f"{summary['y']}.json"
        assert path.exists(), path
        year = json.loads(path.read_text(encoding="utf-8"))
        assert year["y"] == summary["y"]
        assert len(year["d"]) == summary["n"]
        assert sum(row[2] for row in year["d"].values()) == summary["q"]
        assert sum(row[3] for row in year["d"].values()) == summary["b"]
        for key, row in year["d"].items():
            month, day = (int(value) for value in key.split("-"))
            assert 1 <= month <= 12 and 1 <= day <= 31
            assert len(row[0]) == len(row[1]) == 11
            assert all(value is None or 0 <= value < 360 for value in row[0])
            assert all(value in {0, 1, 2, 3, 4} for value in row[1])
        total += summary["n"]
        low_confidence += summary["q"]
        blank += summary["b"]
    assert total == index["totalRecords"] == 772723

    sample_2026 = json.loads((DATA / "years" / "2026.json").read_text(encoding="utf-8"))
    sun = sample_2026["d"]["12-27"][0][0]
    assert abs(sun - 275.225833) < 0.000001, sun
    sample_bce = json.loads((DATA / "years" / "-600.json").read_text(encoding="utf-8"))
    assert sample_bce["d"]["1-1"][4] == "J"
    assert abs(sample_bce["d"]["1-1"][0][0] - 275.107222) < 0.000001
    print(json.dumps({
        "years": len(files),
        "records": total,
        "lowConfidence": low_confidence,
        "blank": blank,
        "sample2026Sun": sun,
        "sampleBceCalendar": sample_bce["d"]["1-1"][4],
        "status": "passed",
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
