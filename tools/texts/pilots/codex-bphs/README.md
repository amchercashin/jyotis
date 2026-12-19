# Codex run: независимый перевод БПХШ

**19 декабря 2026 года.** Рабочие переводы всех 97 глав (3 938 записей) интегрированы. Канонические пары RU/EN хранятся в [renderings.tsv](../../renderings.tsv) и [renderings-notes.tsv](../../renderings-notes.tsv). См. [итоговую сверку](../../../../docs/reviews/bphs-codex-batch-2-review.md).

Ниже приведён протокол независимого прохода. Снимки `full-book/input/` содержат санскрит и метаданные. Промежуточные файлы перевода глав 20–97 и поглавные отчёты локальны. Для проверки готового корпуса из свежего клона достаточно [инструкции по сборке](../../README.md).

## Что подготовлено

```
tools/texts/pilots/codex-bphs/
├── README.md                  ← этот файл
├── STYLE_GUIDE.md             ← единые требования к переводу (общие для всех глав)
├── build_inputs.py            ← пересборка full-book/input из packages/knowledge/texts/bphs
├── validate.py                ← удобная обёртка: запускает full-book/validate.py (--all / --next)
├── schema.json                ← JSON Schema результата (справочно)
├── chapter-3/
│   ├── PROMPT.md              ← промт для Codex: вся глава 3 целиком (74 стиха) — если нужен независимый проход по ней
│   ├── PROMPT_SELF_CONTAINED.md ← тот же промт + STYLE_GUIDE + source.json внутри (для веб-чата без файлового доступа)
│   ├── source.json            ← source-only снимок главы 3 (74 стиха; по санскриту = pilot source.json)
│   ├── schema.json            ← JSON Schema результата (справочно)
│   ├── validate.py            ← валидатор результата
│   └── out/                   ← сюда Codex пишет ch-003.json
└── full-book/
    ├── PROMPT.md              ← промт для Codex (CLI/агент): остальные 96 глав БПХШ (глава 3 уже переведена), по главам
    ├── PROMPT_APP.md          ← короткий человеческий запрос для окна Codex-приложения (можно просто вставить)
    ├── manifest.json          ← список глав, число стихов, sha256
    ├── schema.json            ← JSON Schema результата (справочно)
    ├── job-order.txt          ← порядок: 001, 002, 004…097 (глава 003 пропущена — уже переведена)
    ├── input/ch-001.json … ch-097.json  ← source-only входы (97 файлов; после завершения всех глав можно убрать из git)
    ├── validate.py            ← валидатор (одна глава, --all, --next)
    └── out/                   ← сюда Codex пишет ch-XXX.json (новые ch-020…097 в .gitignore; в git хранится terms.md)
```

## Главный сценарий: остальные 96 глав, глава 3 уже переведена

Для окна **Codex-приложения** (не CLI): открой как рабочую папку `codex-bphs/full-book` (или репозиторий — в запросе указан абсолютный путь), затем вставь текст из `full-book/PROMPT_APP.md`. Он короткий, человеческий и уже учитывает, что глава 3 переведена и пропущена.

Если Codex работает через CLI/агент, можно использовать более подробный `full-book/PROMPT.md`:

```bash
cd /Users/amchercashin/Developer/jyotis/tools/texts/pilots/codex-bphs/full-book
codex -a never exec -C . -s workspace-write "$(cat PROMPT.md)"
```

Проверка и продолжение:

```bash
cd .../codex-bphs/full-book
python3 validate.py --all       # OK / INVALID / MISSING по всем главам из job-order
python3 validate.py --next      # какая глава следующая; или ALL DONE
```

### Про «весь текст» и лимиты

Весь том **не помещается в один запрос/ответ**: только исходники — ~682 тыс. знаков, а перевод на два языка — существенно больше. Поэтому «весь текст» оформлен как последовательный проход **по одной главе**: Codex читает `input/ch-XXX.json`, пишет `out/ch-XXX.json`, валидирует, переходит к следующей; при обрыве запуск продолжается с `python3 validate.py --next`. Порядок — `job-order.txt`: 96 глав без уже переведённой третьей (`001`, `002`, `004`…`097`). Это всё равно один общий проход по всему тексту: единый стайлгайд, единый `out/terms.md`, который Codex ведёт сам.

Обработка 96 глав, скорее всего, займёт несколько запусков/сессий — это нормально, все результаты сохраняются по главам. Если Codex остановился на лимите — просто напиши ему «продолжай»: он начнёт со следующей неготовой главы по `job-order.txt` (проверка — `validate.py --next`).

## Отдельный вариант — глава 3 (если понадобится независимая сверка пилота)

Глава 3 уже переведена (`bphs-3/adjudication/final.json`); по умолчанию в проходе Codex её нет. Если захочешь всё же получить независимый проход именно по ней:

```bash
cd /Users/amchercashin/Developer/jyotis/tools/texts/pilots/codex-bphs/chapter-3
codex -a never exec -C . -s workspace-write "$(cat PROMPT.md)"
python3 validate.py out/ch-003.json
```

Или открой `chapter-3/` в Codex-приложении и вставь `chapter-3/PROMPT.md`; для веб-чата без доступа к файлам есть `chapter-3/PROMPT_SELF_CONTAINED.md` (тот же промт + `STYLE_GUIDE.md` + полный `source.json` 74 стиха внутри). Результат — `chapter-3/out/ch-003.json`; для сверки с C/D его можно положить как `tools/texts/pilots/bphs-3/whole-pass/codex.json` (не перезаписывая `c.json` и `d.json`).

## После прохода Codex: ревью и закрытие

1. **Отдельное независимое ревью** (Gemini, другое окно или DeepSeek — не
   Codex и без истории пилота): промт — [REVIEW_PROMPT.md](REVIEW_PROMPT.md).
   Ревьюер только пишет отчёт, `out/*.json` не меняет.
2. **Правки по замечаниям** — Codex в той же рабочей папке: промт —
   [FIX_PROMPT.md](FIX_PROMPT.md). Codex сам сверяет каждое замечание по
   санскриту, вносит минимальные правки или отклоняет с причиной; после
   правок `validate.py` должен снова дать `OK`.
3. **Финальная интеграция** — интегратор (я): добавить принятые переводы из
   `out/ch-XXX.json` в `tools/texts/renderings.tsv`, а открытые `uncertainties`
   — двуязычно в `tools/texts/renderings-notes.tsv` (`commentary` в читалке),
   запустить `tools/texts/build.py` и тесты, обновить счётчики и документацию.
   Новые `out/ch-*.json` (главы 20–97) и поглавные `review/ch-*.md` находятся в
   `.gitignore` и в git не коммитятся (в git остаются `out/terms.md`,
   `review/SUMMARY.md` и итоговый отчёт в `docs/reviews/`). После завершения
   всего тома (97 глав) можно убрать из git и `full-book/input/` + `out/ch-001..019.json`.
   Последний шаг — не Codex.

## Что важно не делать

- Не давать Codex `tools/texts/pilots/bphs-3/` (там `whole-pass`, `blind-pass-*`, `adjudication`, `glossary.tsv`), `tools/texts/renderings.tsv`, `tools/texts/synopses.tsv`, `packages/knowledge/texts/`, `docs/`. Промт это запрещает, но лучше не подкладывать их и в рабочую папку.
- Не запускать Codex в корне репозитория с заданием «переведи БПХШ»: он может увидеть существующие переводы. Рабочая папка должна быть `codex-bphs/full-book` (или `chapter-3` для отдельного прохода).
- Не давать `full-book/PROMPT_APP.md` сразу на весь том вместе с `chapter-3/PROMPT.md`: у них разные входы.
- Если Codex подхватит корневой `AGENTS.md` репозитория — это правила разработки приложения, они к переводу не относятся; в промтах это оговорено. Для полной изоляции можно скопировать только папку `codex-bphs/` в отдельное место вне репозитория (тогда поправьте абсолютный путь в первой строке промта) — Codex не увидит ни существующих переводов, ни корневого AGENTS.md.

## Проверка среды

`validate.py` проверен на уже существующих `whole-pass/c.json` и `whole-pass/d.json` (оба проходят как 74 валидных стиха). `full-book/input` собран из `packages/knowledge/texts/bphs/ch-*.json` с удалением `workingTranslation` и `synopses`; 97 глав, 3904 стиха; санскритский текст главы 3 совпадает с `bphs-3/source.json` (сверено по всем 74 стихам). В главе 60 номер 12 повторяется — это сохранено, валидатор сверяет фактическую последовательность номеров, а не предполагает 1..N. `job-order.txt` содержит 96 глав (без 003); `validate.py --all` и `--next` работают именно по нему, а `input/ch-003.json` остаётся на случай отдельного прохода по главе 3.
