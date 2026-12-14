# Jyotish Workbench

Локальное офлайн-приложение (PWA) для ведической астрологии: расчёты Swiss Ephemeris
в браузере, 16 варг, Вимшоттари и альтернативные даши, транзиты, Аштакаварга,
Шадбала/Бхавабала, Джаймини, календарь «День», справочник и первоисточники.

[Приложение](https://amchercashin.github.io/jyotis/) · [Статус и план](docs/07-release-plan.md) ·
[Что проверено](docs/verification.md) · [Отчёт интеграции 2.3](docs/reviews/v2.3-integration-report.md) ·
[CHANGELOG](CHANGELOG.md) ·
[Сообщить об ошибке](https://github.com/amchercashin/jyotis/issues/new?template=bug_report.yml) ·
[Errata](https://github.com/amchercashin/jyotis/issues/new?template=errata.yml)

> **Статус.** Кандидат **2.3.0** — интеграционная ветка `integration/v2.3-review`
> (база `3c3fc51`; интеграционный HEAD `8133c51` + docs-синхронизация W4b).
> W1–W5b влиты: формулы исправлены по W1, состояние/UX/печать доработаны,
> добавлены 50-кейсовая астрономическая сверка и state-safety E2E. Инженерные
> врата и ручной smoke пройдены ([подробности](docs/verification.md)).
> Публичный `/jyotis/` пока обслуживает `3c3fc51`; кандидат **не задеплоен и не
> помечен тегом**. Пилот с практикующими астрологами не проводился; независимого
> эталона JHora нет — school-допущения W1 раскрыты в UI и docs, но не подтверждены
> экспертом. Это кандидат к ревью и решению владельца, а не «проверенный релиз».

## Что умеет (as-built кандидата 2.3.0)

- **Карта и база.** Расчёт в браузере (Swiss Ephemeris WASM в Web Worker), 16
  Шодашаварг, Вимшоттари до 5 уровней, Бхава-чалит, Панчанга, чувствительность
  карты ко времени. Записи и заметки — в IndexedDB; закрепление карт, папки
  клиентов, импорт/экспорт `.jhd`, резервная копия JSON (без шифрования) и
  ссылка на карту через URL-хэш.
- **Сохранность состояния.** Черновики несохранённых правок с восстановлением
  после reload; новая карта явно показывает перенесённую локацию и предупреждает
  о ней; `#chart` поглощается после загрузки, учитывает dirty-состояние и
  `hashchange`; две вкладки синхронизируются и не теряют правки молча; пробный
  сдвиг времени блокирует Save/Share/Print/AI.
- **Углублённый разбор.** BAV/SAV с разложением по восьми источникам, транзиты
  со скруббером даты, Саде-Сати (реальные ingress Сатурна по эфемериде),
  Тарабала, Чандрабала, Какшья и Ведха; Шадбала, Бхавабала, Ишта/Кашта; Джаймини
  (Чара-караки, арудхи, Каракамша, раши-дришти); Йогини-даша и Чара-даша К.Н. Рао.
  Формулы v2.2 исправлены в W1 и проверены по зафиксированным правилам/числам;
  **независимой сверки с JHora нет** — school-допущения перечислены в
  [verification.md](docs/verification.md) и раскрыты в интерфейсе.
- **Визуальный слой.** Северный и Южный стиль, переключаемые слои (градусы,
  статусы, транзиты, Чара-караки, арудхи, SAV/BAV), подсветка аспектов,
  синхронный выбор планеты на всех картах, выбор дома с подсветкой дома и
  управителя в Simple.
- **Режимы и доступность.** Постоянный переключатель «Простой / Астролог»,
  честная «сегодня»-дата в Simple (не дата события), мобильные сегменты
  «Данные / Сохранённые / Библиотека», тост при переходе из Simple в таблицы,
  skip-link, `<main>`, `h1`, `:focus-visible`, `prefers-reduced-motion`.
- **«День».** Отдельный календарь по городу и дате: восход, пять частей панчанги,
  Раху-кала, дневные и ночные хоры, белые ночи и полярный день; Чандрабала — по
  Луне на выбранный момент, а не на восходе. Подбор занятий — иллюстрация
  традиционных соответствий, без гарантии результата.
- **Результат консультации.** В печатный лист A4 и ИИ-паспорт добавлены
  Шадбала/Бхавабала, Джаймини и альтернативные даши с единицами, методикой и
  явной строкой «без независимого JHora-эталона / не паритет». ИИ-паспорт
  вынесен в отдельный subpath `@jyotish/core/ai-passport` и лениво загружается.
- **Справка и первоисточники.** 156 статей «Джйотишпедии», 97 глав / 3 904 стиха
  БПХШ и 14 глав / 488 стихов «Мухурта Чинтамани» с закреплёнными редакциями
  Викитеки, 174 + 29 пересказов, 56 «рабочих переводов» (без академической
  рецензии). Ссылки на встроенные тексты сверены с выбранной редакцией; с
  печатными изданиями — нет.
- **Библиотека и приватность.** 36 известных карт с рейтингом Родден (3 стартовых
  + 33 в библиотеке), 8 рабочих пресетов задач, анонимизация для экспорта.
  Нет сервера, аккаунтов и телеметрии; карты и настройки остаются на устройстве.
  В сеть уходит только ручной поиск редкого города через OpenStreetMap (по
  нажатию). PWA-обновления с очисткой устаревших кэшей.

### Ограничения и остаточные риски

- Нет верстака ректификации и журнала жизненных событий, авто-ректификации.
- Нет шифрованного бэкапа (AES-GCM), E2EE-синхронизации, облака и аккаунтов.
- Нет режима ученика и трёх `WorkspacePreset`; фактически два режима
  (`simple`/`astrologer`) и рабочие пресеты.
- Нет Нараяна-даши, Вимшопака-балы, полных Авастх, шодхан/пинды Аштакаварги,
  Свамши, Аргал/Виродхаргал, совместимости, Варшапхалы, Прашны и 100+ йог
  (в справочнике 24 йоги).
- Нет JHora-эталонов и `golden/`-каталога; «паритет с JHora» не заявляется.
  Астрономическая сверка (50 кейсов) сделана; school-допущения W1 (Natonnata,
  Drig/Mercury, Chara по 9-му знаку, окна Саде-Сати, Аяна) не подтверждены
  независимым экспертом.
- `Fast/Full`-пайплайн как 60 fps-скраббер и перенос правил йог в Web Worker не
  реализованы; `AstroModule Registry`, `RemoteComputeAdapter`, `CloudSyncRepository`
  отсутствуют.
- Платного слоя (Open Core) и работающего `EntitlementProvider` нет — только
  интерфейс-заглушка. Вопросы AGPL/CC BY-SA/Swiss Ephemeris не проверены юристом.
- Переводы и пересказы не проходили академическую филологическую рецензию;
  полные тексты встроены только для 2 из 7 описанных трактатов.
- E2E — только Chrome/Chromium (8/8); WebKit/iOS не проверялись. Полный WCAG-аудит
  со скринридером не проводился; унификация порядка вкладок частичная, плотность
  слоёв остаётся ограничением. E2E и native-verify workflows добавлены, но на
  GitHub ещё не запускались.
- Публичный `/jyotis/` — `3c3fc51` из `main`; `/newver/` — только redirect.
  Устаревшие ветки/worktrees не удалялись (решение владельца).

## Проверка и обратная связь

- [docs/verification.md](docs/verification.md) — матрица «утверждение → артефакт →
  статус → ограничение», school-допущения W1, результаты прогона, остаточные риски.
- [docs/reviews/v2.3-integration-report.md](docs/reviews/v2.3-integration-report.md) —
  порядок веток и мержа, ключевые коммиты, врата, ручной smoke, внешние блокеры.
- [docs/reviews/](docs/reviews/README.md) — независимый обзор v2.2 (с
  [11 скриншотами](docs/reviews/assets/v2-independent/)), план доработок с
  фактическими итогами и исторические ревью v0.1.
- [docs/07-release-plan.md](docs/07-release-plan.md) — что реализовано, что нет,
  что осталось внешним блокером, чек-лист выпуска.
- Ошибки: [шаблон «Баг»](https://github.com/amchercashin/jyotis/issues/new?template=bug_report.yml)
  · идеи: [шаблон «Идея»](https://github.com/amchercashin/jyotis/issues/new?template=feature_request.yml)
  · ошибки в текстах, переводах, ссылках и атрибуции: [шаблон «Errata»](https://github.com/amchercashin/jyotis/issues/new?template=errata.yml).
  Ссылка «Сообщить об ошибке» и «Errata» также есть в карточке «Версия приложения».

**Пожалуйста, не публикуйте персональные данные и данные рождения реальных
клиентов.** Для примеров используйте синтетические данные или публичные карты с
указанным источником. Об уязвимостях не пишите в публичный issue — сначала
свяжитесь с владельцем репозитория.

## Лицензии и атрибуция

- Код `apps/web`, `packages/core`, `packages/geo`, `packages/rules`,
  `packages/ephemeris-interface` и исходники `packages/knowledge` — **MIT**.
- `packages/ephemeris-swisseph-wasm` (Swiss Ephemeris в WASM) — **AGPL-3.0-only**;
  итоговый статический дистрибутив с ним несёт обязанности AGPLv3.
- Тексты `packages/knowledge/texts/**` и `tools/texts/*.tsv` — **CC BY-SA 4.0**
  (участники санскритской Викитеки; пересказы и рабочие переводы — редакционные
  материалы проекта). `packages/knowledge` — смешанный пакет, см.
  [packages/knowledge/LICENSE](packages/knowledge/LICENSE).
- GeoNames — **CC BY 4.0**; OpenStreetMap/Nominatim — **ODbL 1.0**; IANA tzdata —
  по условиям первоисточника.
- Полные тексты: [LICENSES/README.md](LICENSES/README.md). Атрибуция и изменения:
  [NOTICE.md](NOTICE.md). Краткая матрица: [LICENSE](LICENSE). При сборке
  `LICENSE`, `NOTICE.md` и `LICENSES/` попадают в `dist/` и `dist/pages/`.
- Это не юридическое заключение: внешняя проверка AGPL/CC BY-SA/Swiss Ephemeris
  остаётся блокером (см. docs/07).

## Структура монорепозитория

- `packages/ephemeris-interface` (MIT) — чистый контракт эфемеридного провайдера.
- `packages/ephemeris-swisseph-wasm` (AGPL-3.0-only) — минимальный WASM-порт
  Swiss Ephemeris и загрузка `.se1`.
- `packages/core` (MIT) — 16 варг, даши (Вимшоттари, Йогини, Чара), транзиты и
  инсайты, Аштакаварга, Шадбала/Бхавабала, Джаймини, Панчанга, Бхава-чалит,
  чувствительность, `.jhd`; паспорт для ИИ — в subpath `@jyotish/core/ai-passport`.
- `packages/geo` (MIT) — офлайн-индекс ~42k городов GeoNames и исторический
  резолвер IANA tzdata + региональные поправки.
- `packages/knowledge` (MIT + CC BY-SA 4.0 для текстов) — двуязычный справочник,
  указатель источников и встроенные редакции.
- `packages/rules` (MIT) — детекторы йог и самбандх с разделением по линзам и
  модификаторами.
- `apps/web` (MIT) — React/Vite PWA.
- `e2e/` и `playwright.config.ts` — state-safety E2E (Chrome локально, Chromium в CI).
- `tools/pages` — сборка и публикация GitHub Pages; `tools/texts` — сборка
  корпуса; `tools/verify` — 50-кейсовая астрономическая сверка (fixture + native
  oracle) и бюджеты бандла.

## Команды разработки

```bash
pnpm install
pnpm dev:web          # локальный dev-сервер
pnpm lint             # Biome lint
pnpm format:check     # Biome format
pnpm typecheck        # TypeScript (включая worker и тесты)
pnpm test             # Vitest (43 файла / 358 тестов)
pnpm test:e2e         # Playwright state-safety (Chrome; в CI — Chromium)
pnpm build:web        # production PWA-сборка + LICENSE/NOTICE/LICENSES в dist/
pnpm build:pages      # артефакт GitHub Pages по channels.json (проверяет лицензии)
pnpm check:bundle     # бюджеты бандла
node tools/verify/verify-ephemeris.mjs --no-write  # Contour 1: native C vs WASM, 50 кейсов
```

`verify-ephemeris` требует `.tools/swisseph-src` (pinned Swiss Ephemeris 2.10.04
`255717a`) и `clang`; без этого используйте fixture-тест, который входит в
`pnpm test`. Подробности — [tools/verify/README.md](tools/verify/README.md).
Порядок участия, Definition of Done и шаблоны — [CONTRIBUTING.md](CONTRIBUTING.md)
и [AGENTS.md](AGENTS.md). Чек-лист выпуска — [docs/release-checklist.md](docs/release-checklist.md).

## Документация проекта

| Документ | Содержание |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Актуальные правила для агентов: UX-принципы, инженерные границы, DoD, school-допущения и ссылки |
| [docs/07-release-plan.md](docs/07-release-plan.md) | **Текущий статус**: реализовано / не проверено, ветки и интеграция, внешние блокеры, чек-лист |
| [docs/verification.md](docs/verification.md) | Матрица проверок, school-допущения W1, результаты прогона, остаточные риски |
| [docs/reviews/v2.3-integration-report.md](docs/reviews/v2.3-integration-report.md) | Отчёт интеграции: ветки, порядок мержа, коммиты, врата, smoke, риски и блокеры |
| [CHANGELOG.md](CHANGELOG.md) | История изменений: кандидат 2.3.0 (W1–W5b) и фактическое состояние 2.2.0 (`3c3fc51`) |
| [docs/release-checklist.md](docs/release-checklist.md) | Чек-лист: выполненные интеграционные врата и открытые пункты до выпуска |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Как присылать изменения, ошибки и errata; Definition of Done |
| [docs/06-workflows.md](docs/06-workflows.md) | Сценарии консультации, обзор других программ и критерии проверки интерфейса |
| [docs/04-expert-validation-checklist.md](docs/04-expert-validation-checklist.md) | Опросник для пилота с практиками (итоги пока не заполнены) |
| [docs/05-famous-charts-research.md](docs/05-famous-charts-research.md) | Исследование и рейтинг Родден для библиотеки из 36 карт |
| [docs/01-vision-and-product.md](docs/01-vision-and-product.md) | **Историческое видение** (не as-built); пометки о нереализованном внутри |
| [docs/02-architecture.md](docs/02-architecture.md) | **Архитектурный замысел + частично as-built**; см. врезку в начале |
| [docs/03-roadmap.md](docs/03-roadmap.md) | **Архив** исходной дорожной карты v0.1–v1.1 |
| [docs/reviews/README.md](docs/reviews/README.md) | Независимый обзор v2.2, план доработок с итогами, исторические ревью и скриншоты |
| [tools/texts/README.md](tools/texts/README.md) | Санскрит, IAST, пересказы, переводы и условия CC BY-SA 4.0 |
| [docs/printable/expert-validation-checklist.pdf](docs/printable/expert-validation-checklist.pdf) | Печатная версия опросника (A4; исходник — [HTML](docs/printable/expert-validation-checklist.html)) |

## Публикация и откат

Основной адрес `/jyotis/` публикует `main` (сейчас `3c3fc51`) по
`publish: "newver"` в [tools/pages/channels.json](tools/pages/channels.json);
`/newver/` — redirect на основной адрес с сохранением хэша и очисткой прежнего
preview-кэша. v1 закреплён тегом `v1-legacy-backup` (`d96242b`); возврат — через
изменение `channels.json` и деплой. Подробности — [tools/pages/README.md](tools/pages/README.md).
Кандидат 2.3.0 (`integration/v2.3-review`) не задеплоен; теги не ставились,
`main` не изменялся и не пушился.
