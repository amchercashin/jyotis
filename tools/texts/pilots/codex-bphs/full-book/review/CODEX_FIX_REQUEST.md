# Готовый запрос Codex: исправления после ревью батча 1

Скопировать целиком в Codex (та же рабочая папка
`tools/texts/pilots/codex-bphs/full-book`). Codex должен проверить каждое
замечание по санскриту и либо внести минимальную правку, либо отклонить с
причиной; затем снова прогнать `validate.py`.

~~~~text
По главам 004, 007, 012, 013 пришло независимое ревью (файлы
review/ch-004.review.md, review/ch-007.review.md, review/ch-012.review.md,
review/ch-013.review.md; сводка — review/SUMMARY.md).

Проверь каждое замечание сам по санскриту и либо внеси минимальную правку в
out/ch-XXX.json, либо отклони с причиной. Не переписывай стихи без замечаний.

1) 004.4 — kroḍa сейчас «живот / belly»; словарно это «грудь, лоно, пазуха».
   В hṛt-kroḍa-kaṭi-basti лучше «сердце, грудь, поясница…» /
   “heart, chest, waist…”.
2) 004.6 — tridhātvaikya (aikya = единство/соединение) передано «равновесие
   трёх дхату» / “the balance of the three dhātus”; «равновесие» добавляет
   смысл. Лучше «соединение (единство) трёх дхату» /
   “the union (combination) of the three dhātus”.
3) 007.19 — sthūlaṃ phalaṃ / sūkṣmaṃ phalaṃ сейчас «общий результат» /
   «точный» и “broad result” / “precise”. Это парные термины «грубый
   (приблизительный) — тонкий», plus потерян повтор tatas tataḥ. Предложено:
   «Установив грубый [приблизительный] результат, затем [выведи] из него
   тонкий — и так последовательно»; “Having established the gross result,
   then the subtle one from it — and so on.”
4) 012.13 — kroḍe сейчас «живот / belly»; в перечне частей тела —
   «две стороны груди» / “the two sides of the breast”.
5) 013.10 — в EN перепутаны дополнения: janapoṣakaḥ — «питающий людей»,
   paropakārī — «благодетель других»; в EN сейчас “supports others, does good
   to people”. Исправить EN: “nourishes people, benefits others and is
   renowned”. Русский верен.

Для каждой главы после правок:
- запусти python3 validate.py out/ch-XXX.json и добейся OK;
- запиши review/ch-XXX.fixes.md: принято/отклонено с причиной, статус
  “chapter fixed” или “no changes needed”;
- в конце коротко перечисли результат. Не переноси в renderings.tsv.
~~~~
