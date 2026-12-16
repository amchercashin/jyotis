# /// script
# requires-python = ">=3.11"
# dependencies = ["beautifulsoup4==4.15.0","requests==2.34.2","indic-transliteration==2.3.117"]
# ///
"""Reproduce the Sanskrit reading editions from pinned Wikisource revisions."""
from pathlib import Path
import argparse
import json
import re
import time

from bs4 import BeautifulSoup
from indic_transliteration import sanscript
import requests

import muhurta


HERE = Path(__file__).parent.resolve()
OUT = HERE.parents[1] / "packages/knowledge/texts"
EDITION = "Saṃskṛta Wikisource · CC BY-SA 4.0"
REVISIONS = json.loads((HERE / "revisions.json").read_text())
USER_AGENT = "JyotishWorkbench (https://github.com/amchercashin/jyotis) source verification"


def source(revision):
    return f"https://sa.wikisource.org/w/index.php?oldid={revision}"


def load_html(cache, chapter, revision=None):
    revision = revision or REVISIONS[str(chapter)]
    file = cache / f"{chapter}.html"
    if not file.exists():
        time.sleep(1)
        response = requests.get(source(revision), headers={"User-Agent": USER_AGENT}, timeout=35)
        response.raise_for_status()
        html = response.content.decode("utf-8")
    else:
        html = file.read_text()
    if f'"wgRevisionId":{revision},' not in html or "creativecommons.org/licenses/by-sa/4.0" not in html:
        raise ValueError(f"Unexpected edition or license in chapter {chapter}")
    if not file.exists():
        file.write_text(html)
    return html


def localized(ru, en):
    return {"ru": ru, "en": en}


def parse(html, chapter):
    body = BeautifulSoup(html, "html.parser").select_one(".mw-parser-output")
    for element in body.select("table,.ws-noexport,ol,figure,sup,style"):
        element.decompose()
    text = body.get_text(separator="\n", strip=True).replace("||", "॥").replace("|", "।")
    text = re.sub(r"[\u200b-\u200d\ufeff]", "", text)
    blocks = re.split(r"॥\s*(\d+)\s*॥", text)
    verses = [(int(n), v.strip()) for v, n in zip(blocks[::2], blocks[1::2])]
    if verses[0][0] == chapter and verses[1][0] == 1:
        verses.pop(0)  # heading, not verse 1
    numbers = [num for num, _ in verses]
    expected = list(range(1, len(verses) + 1))
    if chapter == 25:
        if numbers != [*range(1, 88), *range(115, 149)]:
            raise ValueError("Review chapter 25 ending")
        # The broken 115 and continuation repeat the end of ch. 24.
        verses = verses[:87]
    elif chapter == 60:
        if numbers != [*range(1, 13), *range(12, 75)]:
            raise ValueError("Review chapter 60 numbering")
    elif numbers != expected:
        raise ValueError(f"Review verse numbers in chapter {chapter}")
    return verses


def get_notes(name="synopses.tsv"):
    notes = {}
    for row in (HERE / name).read_text().splitlines():
        if not row or row.startswith("#"):
            continue
        key, ru, en = row.split("\t")
        if key in notes or not ru or not en:
            raise ValueError(f"Invalid synopsis at {key}")
        notes[key] = localized(ru, en)
    return notes


def build_muhurta(cache, documents):
    titles = (HERE / "muhurta-titles.tsv").read_text().splitlines()
    notes = get_notes("muhurta-notes.tsv")
    html = load_html(cache, "mc", muhurta.REVISION)
    chapters = []
    for index, parts in muhurta.sections(html):
        seen, damaged, passages = set(), [], []
        for number, dev in parts:
            if "Þ" in dev:
                damaged.append(number)
            dev = "\n".join(" ".join(line.split()) for line in dev.splitlines())
            anchor = str(number) if number not in seen else f"{number}b"
            seen.add(number)
            passage = {
                "id": f"v{anchor}", "number": str(number), "kind": "shloka",
                "devanagari": dev,
                "iast": sanscript.transliterate(dev, sanscript.DEVANAGARI, sanscript.IAST),
            }
            if note := notes.pop(f"{index}.{anchor}", None):
                passage["synopses"] = note
            passages.append(passage)
        heading = {"chapter": str(index), "title": localized(*titles[index-1].split("\t"))}
        asset = f"{muhurta.TREATISE}/ch-{index}.json"
        chapters.append({
            **heading, "assetPath": asset, "hasSanskrit": True, "verseCount": len(passages),
            "synopsisCount": sum("synopses" in v for v in passages),
        })
        doc = {
            "schemaVersion": 1, "treatiseId": muhurta.TREATISE, "edition": EDITION, **heading,
            "attribution": {
                "sanskritSource": source(muhurta.REVISION),
                "translationNote": localized(
                    "Участники Викитеки на санскрите. Электронный источник указан на странице Викитеки. Выделены нумерованные строфы, объединены переносы в списках, нормализованы пробелы. IAST получена автоматически. Заголовки и пояснения подготовлены для Jyotish Workbench.",
                    "Sanskrit Wikisource contributors. Digital source credited on Wikisource. Numbered stanzas extracted, list fragments joined, spacing normalized. Automated IAST. Headings and notes prepared for Jyotish Workbench.",
                ),
            },
            "passages": passages,
        }
        if intro := muhurta.introduction(index, damaged):
            doc["intro"] = intro
        documents[asset] = doc
    if notes or len(titles) != len(chapters):
        raise ValueError(f"Check Muhurta titles or notes: {list(notes.keys())}")
    return {"treatiseId": muhurta.TREATISE, "edition": EDITION, "chapters": chapters}


def get_renderings(name="renderings.tsv"):
    renderings = {}
    path = HERE / name
    if not path.exists():
        return renderings
    for row in path.read_text().splitlines():
        if not row or row.startswith("#"):
            continue
        key, ru, en = row.split("\t")
        if key in renderings or not ru or not en:
            raise ValueError(f"Invalid rendering at {key}")
        renderings[key] = localized(ru, en)
    return renderings


def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    notes = get_notes()
    renderings = get_renderings()
    commentary_notes = get_notes("renderings-notes.tsv")
    titles = (HERE / "titles.tsv").read_text().splitlines()
    if len(titles) != len(REVISIONS):
        raise ValueError("Missing title")
    chapters = []
    documents = {}
    for index, title in enumerate(titles, 1):
        chapter = str(index)
        passages = []
        seen = set()
        for num, dev in parse(load_html(cache, index), index):
            anchor = str(num) if num not in seen else f"{num}b"
            seen.add(num)
            dev = re.sub(r"\s+", " ", dev).replace("। ", "।\n")
            if re.search(r"[a-zA-Z<>]", dev) or not dev:
                raise ValueError(f"Check {chapter}.{num}: {dev[:90]}")
            passage = {
                "id": f"v{anchor}", "number": str(num), "kind": "shloka",
                "devanagari": dev,
                "iast": sanscript.transliterate(dev, sanscript.DEVANAGARI, sanscript.IAST),
            }
            if note := notes.pop(f"{chapter}.{anchor}", None):
                passage["synopses"] = note
            if rendering := renderings.pop(f"bphs.{chapter}.{anchor}", None):
                passage["workingTranslation"] = rendering
            if commentary := commentary_notes.pop(f"{chapter}.{anchor}", None):
                passage["commentary"] = commentary
            passages.append(passage)
        asset = f"bphs/ch-{chapter}.json"
        heading = {"chapter": chapter, "title": localized(*title.split("\t"))}
        working_count = sum("workingTranslation" in v for v in passages)
        chapters.append({
            **heading, "assetPath": asset, "hasSanskrit": True, "verseCount": len(passages),
            "synopsisCount": sum("synopses" in v for v in passages),
            **({"workingTranslationCount": working_count} if working_count else {}),
        })
        doc = {
            "schemaVersion": 1, "treatiseId": "bphs", "edition": EDITION, **heading,
            "attribution": {
                "sanskritSource": source(REVISIONS[chapter]),
                "translationNote": localized(
                    "Участники Викитеки на санскрите. Выделены нумерованные строфы, нормализованы пробелы и разделители. IAST получена автоматически. Краткие пояснения и заголовки подготовлены для Jyotish Workbench.",
                    "Sanskrit Wikisource contributors. Numbered stanzas extracted, spacing and punctuation normalized. Automated IAST. Headings and short explanations prepared for Jyotish Workbench.",
                ),
            },
            "passages": passages,
        }
        if index == 3:
            doc["intro"] = localized(
                "Пилотный AI-перевод главы 3: 74 стиха, без внешней филологической "
                "рецензии. 49 стихов согласованы двумя проходами, 19 расхождений "
                "снято арбитражем, 6 остаются спорными: 22, 55, 71, 72, 73, 74 "
                "(см. примечания). Отчёт: docs/reviews/bphs-ch3-translation-pilot.md.",
                "AI translation pilot for chapter 3: 74 stanzas, no external scholarly "
                "review. 49 passages were agreed by two passes, 19 disagreements were "
                "resolved by arbitration, 6 remain uncertain: 22, 55, 71, 72, 73, 74 "
                "(see notes). Report: docs/reviews/bphs-ch3-translation-pilot.md.",
            )
        if index == 16:
            doc["intro"] = localized(
                "В закреплённой редакции санскритской Викитеки глава 16 дословно повторяет текст главы 15 (14 стихов о 4-м доме); собственного изложения о 5-м доме в этом источнике нет.",
                "In the pinned Sanskrit Wikisource edition, chapter 16 duplicates chapter 15 verbatim (14 stanzas on the 4th house); there is no separate exposition of the 5th house in this source.",
            )
        if index == 18:
            doc["intro"] = localized(
                "В закреплённой редакции санскритской Викитеки глава 18 дословно повторяет текст главы 17 (28 стихов о 6-м доме); собственного изложения о 7-м доме в этом источнике нет.",
                "In the pinned Sanskrit Wikisource edition, chapter 18 duplicates chapter 17 verbatim (28 stanzas on the 6th house); there is no separate exposition of the 7th house in this source.",
            )
        if index == 25:
            doc["intro"] = localized(
                "После 87 в источнике идёт фрагмент 115 и повтор конца главы 24. Здесь глава заканчивается на 87.",
                "In the source, verse 87 is followed by a fragment of 115 and a repeat of the end of chapter 24. This chapter stops at 87.",
            )
        if index == 60:
            doc["intro"] = localized(
                "В источнике две строфы с номером 12. Обе сохранены в исходном порядке.",
                "Two stanzas are numbered 12 in the source. Both are retained in their original order.",
            )
        if index == 66:
            doc["intro"] = localized(
                "В этой главе в Викитеке есть нетипичные написания, в том числе в заголовке. Они сохранены и в автоматической транслитерации. Для сверки числовых правил см. также главу IX «Брихат-джатаки».",
                "Wikisource has unusual spellings in this chapter, including the heading. The automatic transliteration preserves them. Compare chapter IX of the Brihat Jataka for the numeric rules.",
            )
        documents[asset] = doc
    if notes:
        raise ValueError(f"Unknown verses: {list(notes.keys())}")
    if renderings:
        raise ValueError(f"Unknown renderings: {list(renderings.keys())}")
    if commentary_notes:
        raise ValueError(f"Unknown commentary notes: {list(commentary_notes.keys())}")
    treatises = {
        "bphs": {"treatiseId": "bphs", "edition": EDITION, "chapters": chapters},
        muhurta.TREATISE: build_muhurta(cache, documents),
    }
    documents["manifest.json"] = {
        "schemaVersion": 1, "updatedAt": "2026-12-16", "treatises": treatises,
    }
    for asset, content in documents.items():
        (OUT / asset).parent.mkdir(exist_ok=True, parents=True)
        (OUT / asset).write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n")
    for tid, text in treatises.items():
        chs = text["chapters"]
        print(tid, len(chs), "chapters,", sum(ch["verseCount"] for ch in chs),
              "passages,", sum(ch["synopsisCount"] for ch in chs), "bilingual synopses")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True, help="Local HTML cache outside the repository")
    build(parser.parse_args().cache)
