#!/usr/bin/env python3
"""Validate a Codex BPHS translation-pass output against the source snapshot.

Usage (from the directory containing this script):
    python3 validate.py out/ch-003.json
    python3 validate.py --all                 # full-book mode: all chapters in job-order
    python3 validate.py --next                # full-book mode: next unfinished chapter
    python3 validate.py FILE --source SRC     # explicit source path

Exit code 0 = OK, 1 = validation errors / missing outputs.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PLACEHOLDER_RE = re.compile(r"\b(TODO|TBD|FIXME|PLACEHOLDER)\b", re.IGNORECASE)


def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8")), None
    except FileNotFoundError:
        return None, f"файл не найден: {path}"
    except UnicodeDecodeError as e:
        return None, f"не UTF-8: {path}: {e}"
    except json.JSONDecodeError as e:
        return None, f"невалидный JSON: {path}: {e}"


def expected_numbers(source_data: dict) -> list[str]:
    verses = source_data.get("verses")
    if not isinstance(verses, list):
        raise ValueError("в source.json нет списка verses")
    return [str(v["number"]) for v in verses]


def find_source(out_path: Path, explicit: str | None) -> Path:
    if explicit:
        return Path(explicit).expanduser().resolve()
    m = re.search(r"ch-(\d+)\.json$", out_path.name)
    if m and (HERE / "input" / f"ch-{int(m.group(1)):03d}.json").exists():
        return HERE / "input" / f"ch-{int(m.group(1)):03d}.json"
    if (HERE / "source.json").exists():
        return HERE / "source.json"
    raise FileNotFoundError(
        f"не могу определить source для {out_path}: укажи --source или положи файл в input/ рядом с validate.py"
    )


def validate_one(out_path: Path, source_path: Path) -> tuple[bool, list[str], list[str], int]:
    errors: list[str] = []
    warnings: list[str] = []
    out_data, err = load_json(out_path)
    if err:
        return False, [err], [], 0
    src_data, serr = load_json(source_path)
    if serr:
        return False, [f"source: {serr}"], [], 0
    expected = expected_numbers(src_data)
    src_chapter = str(src_data.get("chapter", ""))

    if not isinstance(out_data, dict):
        return False, ["верхний уровень должен быть объектом {range, translator, verses}"], [], 0

    for key in ("range", "translator", "verses"):
        if key not in out_data:
            errors.append(f"нет обязательного поля верхнего уровня: {key}")

    if "range" in out_data and out_data["range"] != f"1-{len(expected)}":
        errors.append(f"range = {out_data['range']!r}, ожидается {f'1-{len(expected)}'!r} (по числу стихов в source)")

    if "translator" in out_data and (not isinstance(out_data["translator"], str) or not out_data["translator"].strip()):
        errors.append("translator должен быть непустой строкой")

    if "chapter" in out_data and src_chapter and str(out_data["chapter"]) != src_chapter:
        errors.append(f"chapter = {out_data['chapter']!r}, ожидается {src_chapter!r}")

    verses = out_data.get("verses")
    if not isinstance(verses, list):
        errors.append("verses должен быть списком")
        return False, errors, warnings, 0

    if len(verses) != len(expected):
        errors.append(f"в verses {len(verses)} элементов, а в source {len(expected)}")

    got_numbers: list[str] = []
    for i, v in enumerate(verses):
        if not isinstance(v, dict):
            errors.append(f"стих #{i + 1}: элемент не объект")
            got_numbers.append("<bad>")
            continue
        got_numbers.append(str(v.get("number", "<missing>")))
        n = str(v.get("number", f"#{i + 1}"))
        for field in ("number", "ru", "en", "notes", "uncertainties"):
            if field not in v:
                errors.append(f"стих {n}: нет поля {field}")
        for field in ("ru", "en"):
            val = v.get(field)
            if not isinstance(val, str) or not val.strip():
                errors.append(f"стих {n}: {field} должен быть непустой строкой")
            elif "```" in val:
                errors.append(f"стих {n}: {field} содержит Markdown-обёртку ```")
            elif PLACEHOLDER_RE.search(val):
                errors.append(f"стих {n}: {field} содержит TODO/TBD/FIXME")
            elif len(val.strip()) < 4:
                warnings.append(f"стих {n}: {field} подозрительно короткий")
        if "notes" in v and not isinstance(v.get("notes"), str):
            errors.append(f"стих {n}: notes должен быть строкой (может быть пустой)")
        if "uncertainties" in v:
            u = v["uncertainties"]
            if not isinstance(u, list) or any(not isinstance(x, str) for x in u):
                errors.append(f"стих {n}: uncertainties должен быть списком строк (может быть [])")
        if isinstance(v.get("ru"), str) and isinstance(v.get("en"), str):
            if v["ru"].strip() == v["en"].strip():
                warnings.append(f"стих {n}: ru и en совпадают дословно")

    if len(got_numbers) == len(expected):
        if got_numbers != expected:
            for i, (g, e) in enumerate(zip(got_numbers, expected)):
                if g != e:
                    errors.append(
                        f"номера не совпадают с source: позиция {i + 1}: {g!r} != {e!r} "
                        f"(ожидается последовательность {expected[:10]}...)"
                    )
                    break
    elif got_numbers:
        for i, (g, e) in enumerate(zip(got_numbers, expected)):
            if g != e:
                errors.append(f"позиция {i + 1}: номер {g!r}, ожидается {e!r}")
                break
        missing = expected[len(got_numbers):]
        if missing:
            errors.append(f"не хватает стихов, ожидаются номера: {missing[:20]}{'...' if len(missing) > 20 else ''}")

    return (len(errors) == 0), errors, warnings, len(expected)


def all_chapters() -> list[tuple[str, Path, Path]]:
    """Return (chapter, input path, output path) using job-order.txt when present."""
    order_file = HERE / "job-order.txt"
    if order_file.exists():
        order = [x.strip() for x in order_file.read_text(encoding="utf-8").splitlines() if x.strip()]
    else:
        order = sorted(re.search(r"ch-(\d+)", p.name).group(1) for p in (HERE / "input").glob("ch-*.json"))
    return [(ch, HERE / "input" / f"ch-{ch}.json", HERE / "out" / f"ch-{ch}.json") for ch in order]


def main() -> int:
    ap = argparse.ArgumentParser(description="Валидатор результата перевода Codex (BPHS).")
    ap.add_argument("files", nargs="*", help="файлы результата (например out/ch-003.json)")
    ap.add_argument("--source", help="путь к source.json (иначе определяется автоматически)")
    ap.add_argument("--all", action="store_true", help="проверить все out/ch-*.json из job-order (full-book)")
    ap.add_argument("--next", action="store_true", help="напечатать следующую неготовую главу (full-book)")
    ap.add_argument("--allow-missing", action="store_true", help="для --all: не считать отсутствующие главы ошибкой")
    args = ap.parse_args()

    if args.next:
        if not (HERE / "job-order.txt").exists():
            print("job-order.txt не найден (этот режим для full-book)", file=sys.stderr)
            return 2
        for ch, inp, out in all_chapters():
            if not inp.exists():
                print(f"ERROR: нет входа {inp}", file=sys.stderr)
                return 2
            if not out.exists():
                print(f"NEXT: ch-{ch} (нет out/ch-{ch}.json)")
                return 0
            ok, _, _, _ = validate_one(out, inp)
            if not ok:
                print(f"NEXT: ch-{ch} (out/ch-{ch}.json не проходит валидацию — исправь его)")
                return 0
        print("ALL DONE: все главы из job-order.txt готовы и валидны")
        return 0

    if args.all:
        chapters = all_chapters()
        if not chapters:
            print("input/ch-*.json не найдены (этот режим для full-book)", file=sys.stderr)
            return 2
        order_file = HERE / "job-order.txt"
        if order_file.exists():
            all_inputs = sorted((HERE / "input").glob("ch-*.json"))
            in_order = {inp for _, inp, _ in chapters}
            skipped = sorted(p.name for p in all_inputs if p not in in_order)
            if skipped:
                print(f"Вне job-order (не входят в этот проход): {', '.join(skipped)}")
        n_ok = n_missing = n_bad = 0
        for ch, inp, out in chapters:
            if not out.exists():
                n_missing += 1
                print(f"[MISSING] ch-{ch}")
                continue
            ok, errors, warnings, n = validate_one(out, inp)
            if ok:
                n_ok += 1
                print(f"[OK] {out.name}: {n} стихов" + (f" ({len(warnings)} предупр.)" if warnings else ""))
            else:
                n_bad += 1
                print(f"[INVALID] {out.name}:")
                for e in errors[:30]:
                    print(f"    - {e}")
        print(f"\nИтого по job-order: OK {n_ok}, INVALID {n_bad}, MISSING {n_missing} из {len(chapters)} глав")
        return 0 if (n_bad == 0 and (n_missing == 0 or args.allow_missing)) else 1

    if not args.files:
        ap.print_help()
        return 2

    all_ok = True
    for f in args.files:
        out_path = Path(f).expanduser()
        if not out_path.is_absolute():
            out_path = (Path.cwd() / out_path).resolve()
        try:
            src_path = find_source(out_path, args.source)
        except FileNotFoundError as e:
            print(f"ERROR: {e}", file=sys.stderr)
            all_ok = False
            continue
        ok, errors, warnings, n = validate_one(out_path, src_path)
        if ok:
            print(f"OK: {out_path.name} — {n} стихов, структура валидна." + (f" Предупреждений: {len(warnings)}" if warnings else ""))
            for w in warnings[:10]:
                print(f"  warning: {w}")
        else:
            all_ok = False
            print(f"ERROR: {out_path.name} — {len(errors)} ошибок:")
            for e in errors:
                print(f"  - {e}")
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
