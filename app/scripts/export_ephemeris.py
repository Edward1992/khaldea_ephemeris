"""Export the verified Khaldea workbooks into small, on-demand annual JSON files."""
from __future__ import annotations

import json
import time
from collections import defaultdict
from pathlib import Path
from typing import Any

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[2]
APP = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "Khaldea_200年分段_含顺逆行"
OUTPUT = APP / "public" / "data"
YEARS = OUTPUT / "years"
BODY_COUNT = 11
STATE_CODES = {"待核对": 0, "顺行": 1, "逆行": 2, "留驻转顺": 3, "留驻转逆": 4}


def clean_number(value: Any) -> float | None:
    if value is None or value == "":
        return None
    return round(float(value), 6)


def main() -> None:
    started = time.time()
    YEARS.mkdir(parents=True, exist_ok=True)
    annual: dict[int, dict[str, Any]] = {}
    summaries: list[dict[str, Any]] = []
    total_records = 0

    for path in sorted(SOURCE.glob("*.xlsx")):
        print(f"读取 {path.name}", flush=True)
        workbook = load_workbook(path, read_only=True, data_only=True)
        rows = workbook["每日星历"].iter_rows(values_only=True)
        next(rows)
        file_records = 0
        for row in rows:
            if not row or row[0] is None:
                continue
            year, month, day = int(row[0]), int(row[2]), int(row[3])
            target = annual.setdefault(year, {"y": year, "e": str(row[1]), "m": {}, "d": {}})
            key = f"{month}-{day}"
            longitudes = [clean_number(row[5 + 3 * index]) for index in range(BODY_COUNT)]
            states = [STATE_CODES.get(str(row[7 + 3 * index]), 0) for index in range(BODY_COUNT)]
            low_confidence = int(row[38] or 0)
            blank = int(row[39] or 0)
            calendar = "G" if row[4] == "格里高利历" else "J" if row[4] == "儒略历" else str(row[4])
            target["d"][key] = [longitudes, states, low_confidence, blank, calendar]
            month_key = str(month)
            if month_key not in target["m"]:
                target["m"][month_key] = {"u": row[41], "i": row[42]}
            file_records += 1
        workbook.close()
        total_records += file_records
        print(f"完成 {path.name}：{file_records:,} 条", flush=True)

    for year in sorted(annual):
        data = annual[year]
        record_count = len(data["d"])
        low_confidence = sum(int(item[2]) for item in data["d"].values())
        blank = sum(int(item[3]) for item in data["d"].values())
        (YEARS / f"{year}.json").write_text(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        summaries.append({"y": year, "n": record_count, "q": low_confidence, "b": blank})

    index = {
        "source": "CyberWorld Khaldea",
        "title": "Khaldea 星历数据",
        "generatedAt": time.strftime("%Y-%m-%d"),
        "totalRecords": total_records,
        "years": summaries,
    }
    (OUTPUT / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    size = sum(path.stat().st_size for path in OUTPUT.rglob("*.json"))
    print(
        f"导出完成：{len(summaries)} 个年份，{total_records:,} 条记录，{size / 1024 / 1024:.1f} MiB，"
        f"耗时 {time.time() - started:.1f} 秒",
        flush=True,
    )


if __name__ == "__main__":
    main()
