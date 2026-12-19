# /// script
# requires-python = ">=3.11"
# dependencies = ["beautifulsoup4==4.15.0","requests==2.34.2","indic-transliteration==2.3.117"]
# ///
"""Reproduce the Sanskrit reading editions from pinned Wikisource revisions and the Jhā transcription."""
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
BPHS_EDITION = "Saṃskṛta Wikisource · Sītārāma Jhā (1952)"
JHA_SCAN = "https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh"
# Verse count, first and last printed pages, chapter repeated on Wikisource.
JHA_CHAPTERS = {
    16: (32, 87, 91, 15), 18: (42, 96, 101, 17), 20: (32, 104, 108, 19),
    22: (11, 111, 113, 21), 23: (14, 113, 115, 21), 35: (50, 205, 213, 34),
}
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
        if key in notes or not ru.strip() or not en.strip():
            raise ValueError(f"Invalid row in {name} at {key}")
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


def read_jha():
    verses = {chapter: [] for chapter in JHA_CHAPTERS}
    for line in (HERE / "jha-1952.tsv").read_text().splitlines():
        if line.startswith("#"):
            continue
        key, iast = line.split("\t")
        chapter, number = map(int, key.split("."))
        if number != len(verses[chapter]) + 1 or iast.count("|") != 1:
            raise ValueError(f"Check numbering or line break at {key}")
        iast = iast.replace("|", "|\n")
        dev = sanscript.transliterate(iast, sanscript.IAST, sanscript.DEVANAGARI)
        if sanscript.transliterate(dev, sanscript.DEVANAGARI, sanscript.IAST) != iast:
            raise ValueError(f"Check transliteration at {key}")
        verses[chapter].append((number, dev, iast))
    for chapter, (count, *_) in JHA_CHAPTERS.items():
        if len(verses[chapter]) != count:
            raise ValueError(f"Check verse count for Jhā chapter {chapter}")
    return verses


def bphs_verses(cache, index, jha):
    if index in jha:
        yield from jha[index]
        return
    for num, dev in parse(load_html(cache, index), index):
        dev = re.sub(r"\s+", " ", dev).replace("। ", "।\n")
        if (index, num) == (43, 18):
            # A virāma immediately after anusvāra in oldid=85821.
            if not dev.startswith("अथां्शायु"):
                raise ValueError("Review the correction at 43.18")
            dev = dev.replace("अथां्शायु", "अथांशायु", 1)
        yield num, dev, sanscript.transliterate(dev, sanscript.DEVANAGARI, sanscript.IAST)


def jha_metadata(index):
    _, first, last, duplicate = JHA_CHAPTERS[index]
    return {
        "edition": f"Bṛhatpārāśarahorāśāstram · ed. Sītārāma Jhā · 2nd ed. · Banaras, Master Kheladilal and Sons, 1952 · pp. {first}–{last}",
        "attribution": {
            "sanskritSource": f"{JHA_SCAN}/page/n{first + 11}/mode/1up",
            "translationNote": localized(
                f"Ситарама Джха, 2-е изд., Бенарес, 1952, с. {first}–{last}. Санскритские строфы набраны по скану eGangotri. Деванагари восстановлена из IAST. Рабочие переводы на русский и английский сверены с этим текстом в ходе внутренней ИИ-проверки.",
                f"Sītārāma Jhā, 2nd ed., Banaras, 1952, pp. {first}–{last}. Sanskrit stanzas transcribed from the eGangotri scan. Devanagari generated from IAST. The Russian and English working translations were checked against this text in an internal AI review.",
            ),
        },
        "intro": localized(
            f"В Викитеке здесь повторяется текст главы {duplicate}. Глава {index} приведена по изданию Ситарамы Джха 1952 года.",
            f"Wikisource repeats chapter {duplicate} here. Chapter {index} follows Sītārāma Jhā’s 1952 edition.",
        ),
    }


def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    notes = get_notes()
    renderings = get_notes("renderings.tsv")
    jha = read_jha()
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
        for num, dev, iast in bphs_verses(cache, index, jha):
            anchor = str(num) if num not in seen else f"{num}b"
            seen.add(num)
            if re.search(r"[a-zA-Z<>]", dev) or not dev:
                raise ValueError(f"Check {chapter}.{num}: {dev[:90]}")
            passage = {
                "id": f"v{anchor}", "number": str(num), "kind": "shloka",
                "devanagari": dev,
                "iast": iast,
            }
            if note := notes.pop(f"{chapter}.{anchor}", None):
                passage["synopses"] = note
            passage["workingTranslation"] = renderings.pop(f"bphs.{chapter}.{anchor}")
            if commentary := commentary_notes.pop(f"{chapter}.{anchor}", None):
                passage["commentary"] = commentary
            passages.append(passage)
        asset = f"bphs/ch-{chapter}.json"
        heading = {"chapter": chapter, "title": localized(*title.split("\t"))}
        metadata = jha_metadata(index) if index in jha else {
            "edition": EDITION,
            "attribution": {
                "sanskritSource": source(REVISIONS[chapter]),
                "translationNote": localized(
                    "Участники Викитеки на санскрите. Выделены нумерованные строфы, нормализованы пробелы и разделители. IAST получена автоматически. Краткие пояснения и заголовки подготовлены для Jyotish Workbench.",
                    "Sanskrit Wikisource contributors. Numbered stanzas extracted, spacing and punctuation normalized. Automated IAST. Headings and short explanations prepared for Jyotish Workbench.",
                ),
            },
        }
        edition = metadata.pop("edition")
        chapters.append({
            **heading, "assetPath": asset, "edition": edition,
            "hasSanskrit": True, "verseCount": len(passages),
            "synopsisCount": sum("synopses" in v for v in passages),
            "workingTranslationCount": len(passages),
        })
        doc = {
            "schemaVersion": 1, "treatiseId": "bphs", "edition": edition, **heading, **metadata,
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
        "bphs": {"treatiseId": "bphs", "edition": BPHS_EDITION, "chapters": chapters},
        muhurta.TREATISE: build_muhurta(cache, documents),
    }
    documents["manifest.json"] = {
        "schemaVersion": 1, "updatedAt": "2026-12-19", "treatises": treatises,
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
