#!/usr/bin/env python3
"""Structural check for the BPHS 3 translation pilot (standard library only)."""
from __future__ import annotations

import csv
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EXPECTED = [str(n) for n in range(1, 75)]
STATUSES = {"agreed", "resolved", "uncertain"}
FIELDS = {"number", "ru", "en", "status", "note", "alternate"}


def main() -> int:
    source = json.loads((ROOT / "source.json").read_text(encoding="utf-8"))
    final = json.loads((ROOT / "adjudication/final.json").read_text(encoding="utf-8"))
    assert [v["number"] for v in source["verses"]] == EXPECTED, "source numbering"
    verses = final["verses"]
    assert [v["number"] for v in verses] == EXPECTED, "final numbering"
    for v in verses:
        assert set(v) <= FIELDS, f"unexpected field in {v['number']}"
        assert v["status"] in STATUSES, f"bad status in {v['number']}"
        assert v["ru"].strip() and v["en"].strip(), f"empty translation in {v['number']}"
        if v["status"] != "agreed":
            assert v.get("note", "").strip(), f"missing note in {v['number']}"
    with (ROOT / "final.tsv").open(encoding="utf-8", newline="") as fh:
        rows = list(csv.DictReader(fh, delimiter="\t"))
    assert len(rows) == 74, "final.tsv rows"
    assert [r["number"] for r in rows] == EXPECTED, "final.tsv numbering"
    for v, r in zip(verses, rows):
        for key in ("ru", "en", "status"):
            assert r[key] == v[key], f"final.tsv out of sync at {v['number']}: {key}"
    counts = Counter(v["status"] for v in verses)
    print(
        "OK: 74 verses; "
        + ", ".join(f"{key}={counts[key]}" for key in ("agreed", "resolved", "uncertain"))
    )
    print("uncertain:", ", ".join(v["number"] for v in verses if v["status"] == "uncertain"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
