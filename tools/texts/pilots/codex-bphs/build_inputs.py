#!/usr/bin/env python3
"""Build source-only inputs for an independent Codex translation pass over BPHS.

Reads `packages/knowledge/texts/bphs/ch-*.json`, removes the existing
`workingTranslation` and `synopses` fields, and writes clean source snapshots to:
  - full-book/input/ch-001.json ... ch-097.json
  - chapter-3/source.json (same source-only snapshot for the pilot chapter)

The generated files contain only Sanskrit (devanagari + IAST), verse numbers and
bibliographic metadata, so that the Codex pass stays blind to existing
translations/synopses.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]  # tools/texts/pilots/codex-bphs -> repo root
BOOK_SRC = ROOT / "packages/knowledge/texts/bphs"

INPUT_DIR = HERE / "full-book" / "input"
MANIFEST_PATH = HERE / "full-book" / "manifest.json"
ORDER_PATH = HERE / "full-book" / "job-order.txt"
CH3_DIR = HERE / "chapter-3"

NOTE = (
    "Source-only snapshot for an independent Codex translation pass. Existing "
    "working translations and synopses are not included; compare against them only "
    "after this blind pass is complete."
)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def build_chapter(chapter: int) -> tuple[dict, str]:
    src = BOOK_SRC / f"ch-{chapter}.json"
    data = json.loads(src.read_text(encoding="utf-8"))
    passages = data["passages"]
    verses = [
        {
            "number": str(p["number"]),
            "id": p.get("id", f"v{p['number']}"),
            "devanagari": p["devanagari"],
            "iast": p["iast"],
        }
        for p in passages
    ]
    out = {
        "schemaVersion": 1,
        "treatiseId": data.get("treatiseId", "bphs"),
        "chapter": str(data["chapter"]),
        "title": data.get("title", {}),
        "edition": data.get("edition", ""),
        "attribution": data.get("attribution", {}),
        "note": NOTE,
        "verses": verses,
    }
    text = json.dumps(out, ensure_ascii=False, indent=2) + "\n"
    return out, text


def main() -> None:
    INPUT_DIR.mkdir(parents=True, exist_ok=True)
    chapters = []
    for src in sorted(BOOK_SRC.glob("ch-*.json"), key=lambda p: int(p.stem.split("-")[1])):
        ch = int(src.stem.split("-")[1])
        out, text = build_chapter(ch)
        dest = INPUT_DIR / f"ch-{ch:03d}.json"
        dest.write_text(text, encoding="utf-8")
        nums = [v["number"] for v in out["verses"]]
        chapters.append(
            {
                "chapter": str(ch),
                "file": f"input/ch-{ch:03d}.json",
                "verseCount": len(nums),
                "title": out["title"],
                "sha256": sha256_bytes(text.encode("utf-8")),
                "numberingNote": (
                    "Number 12 appears twice; preserve the source order and duplicates."
                    if ch == 60
                    else None
                ),
            }
        )

    manifest = {
        "schemaVersion": 1,
        "treatiseId": "bphs",
        "description": "Clean source-only inputs for a blind Codex pass; no working translations or synopses.",
        "totalChapters": len(chapters),
        "totalVerses": sum(c["verseCount"] for c in chapters),
        "chapters": chapters,
        "notes": [
            "Chapter 60 has the number 12 twice; treat the input number sequence as authoritative and do not renumber.",
            "Chapter 3 was translated in the pilot and is excluded from job-order.txt. input/ch-003.json stays in place only for an optional independent cross-check; the default book pass covers the other 96 chapters.",
            "Chapters 16, 18, 20, 22, 23 and 35 follow Jhā (1952). See review/jha-1952.sources.md for page references, review/duplicate-chapters.sources.md for the first restoration and review/SUMMARY-2.md for the subsequent review.",
            "43.18 removes a stray virāma after anusvāra in Wikisource oldid=85821.",
        ],
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Job order: all chapters except chapter 3 (already translated in the pilot), in ascending order.
    order = [f"{c['chapter']:0>3}" for c in chapters if c["chapter"] != "3"]
    ORDER_PATH.write_text("\n".join(order) + "\n", encoding="utf-8")

    # Chapter 3 single-run source: same source-only snapshot as full-book/input/ch-003.json.
    ch3_out, ch3_text = build_chapter(3)
    (CH3_DIR / "source.json").write_text(ch3_text, encoding="utf-8")

    print(f"wrote {len(chapters)} chapter inputs, {manifest['totalVerses']} verses")
    print(f"manifest: {MANIFEST_PATH}")
    print(f"order: {ORDER_PATH}")
    print(f"chapter 3 source: {CH3_DIR / 'source.json'}")


if __name__ == "__main__":
    main()
