"""Read the pinned Sanskrit Wikisource Muhurta Cintamani without renumbering it."""
import re
from bs4 import BeautifulSoup

REVISION = 84877
TREATISE = "muhurta_chintamani"

# In these stretches a number *inside* the stanza ended an HTML block.
# Keys and bounds are one-based source block numbers after the chapter heading.
JOINS = {6: {48: 54, 55: 60, 61: 63, 98: 99, 115: 116}, 11: {53: 63}}
CHAPTER_ENDS = [57, 63, 20, 19, 60, 110, 3, 4, 3, 4, 112, 29, 7, 3]


def sections(html):
    root = BeautifulSoup(html, "html.parser").select_one(".mw-parser-output")
    groups = [[]]
    for node in root.children:
        if not node.name:
            continue
        if node.name == 'h2' or node.find('h2'):
            groups.append([])
            continue
        content = node.get_text(separator="\n", strip=True)
        if content:
            groups[-1].append(content)
    if len(groups) != 16 or groups[15] != ['muhurta chintamani.txt']:
        raise ValueError("Check section boundaries or the source attribution")
    # Two introductory verses precede the first heading. Later sections use
    # their own heading and closing formula, separate from the numbered text.
    groups[1] = groups[0][1:] + groups[1][:-1]
    for ch in range(2, 14):
        groups[ch] = groups[ch][1:-1]
    groups[14] = groups[14][:-1]
    groups[14][0] = groups[14][0].removeprefix('अथ ग्रन्थकारवंशवर्णनम्\n')
    for ch, last in enumerate(CHAPTER_ENDS, 1):
        block = groups[ch]
        parts = []
        n = 1
        while n <= len(block):
            stop = JOINS.get(ch, {}).get(n, n)
            text = '\n'.join(block[n-1:stop])
            match = re.fullmatch(r'(.+?)\s+(\d+)', text, flags=re.DOTALL)
            if not match:
                raise ValueError(f"Unnumbered stanza in {ch} at {n}")
            parts.append((int(match[2]), match[1]))
            n = stop + 1
        expected = list(range(1, last + 1))
        if ch == 6:
            expected = [n for n in expected if n not in (23, 61, 82)]
        if ch == 11:
            irregular = {15: 158, 52: 53, 92: 62}
            expected = [irregular.get(n, n) for n in expected if n not in (31, 34, 110)]
        if [n for n, _ in parts] != expected:
            raise ValueError(f"Check Muhurta Cintamani {ch}: {[n for n,_ in parts]}")
        yield ch, parts


def introduction(ch, damaged):
    ru, en = [], []
    if ch == 6:
        ru.append("В этой записи пропущены номера 23, 61 и 82. Переносы внутри числовых перечней объединены. Сверяйте спорные места с изданием.")
        en.append("Numbers 23, 61 and 82 are absent in this text. Line breaks in numerical lists have been joined. Check disputed passages against a printed edition.")
    if ch == 11:
        ru.append("Нумерация сохранена. За 14 следует 158, у 53 и 62 по две записи, отсутствуют номера 31, 34 и 110. Числовой перечень в 55 объединён.")
        en.append("Original numbering preserved. 158 follows 14, 53 and 62 each appear twice, and 31, 34 and 110 are absent. The list in 55 is joined.")
    if ch == 14:
        ru.append("Ненумерованное послесловие в конце источника. Номер 14 служит для навигации.")
        en.append("An unnumbered epilogue in the source. The number 14 is for navigation.")
    if damaged:
        labels = ', '.join(map(str, damaged))
        ru.append(f"В источнике повреждённый знак Þ в строфах {labels}. Мы сохранили его и в транслитерации.")
        en.append(f"The source has a damaged character Þ in {labels}, retained in the transliteration.")
    return {"ru": " ".join(ru), "en": " ".join(en)} if ru else None
