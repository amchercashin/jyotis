# Jyotish Workbench

Локальное офлайн-приложение (PWA) для ведической астрологии: расчёты Swiss Ephemeris
в браузере, 16 варг, Вимшоттари и альтернативные даши, транзиты, Аштакаварга,
Шадбала/Бхавабала, Джаймини, календарь «День», справочник и первоисточники.

[Приложение](https://amchercashin.github.io/jyotis/) · [Статус и план](docs/07-release-plan.md) ·
[Что проверено](docs/verification.md) · [CHANGELOG](CHANGELOG.md) ·
[Сообщить об ошибке](https://github.com/amchercashin/jyotis/issues/new?template=bug_report.yml) ·
[Errata](https://github.com/amchercashin/jyotis/issues/new?template=errata.yml)

> **Статус.** Кандидат **2.3.0** — ветка `docs/v23-release-hygiene` (база `3c3fc51`);
> в ней меняются документация, лицензии/уведомления, версия и каналы обратной связи,
> а не код расчётов. Публичный `/jyotis/` сейчас обслуживает `3c3fc51`; кандидат не
> задеплоен и не помечен тегом. Пилот с практикующими астрологами не проводился,
> а новый слой расчётов v2.2 (Шадбала, Джаймини, альтернативные даши, Саде-Сати)
> **не сверен с независимым эталоном**. Что именно проверено, чем и с какими
> ограничениями — [docs/verification.md](docs/verification.md).

## Что умеет (as-built на `3c3fc51`)

- **Карта и база.** Расчёт в браузере (Swiss Ephemeris WASM в Web Worker), 16
  Шодашаварг, Вимшоттари до 5 уровней, Бхава-чалит, Панчанга, чувствительность
  карты ко времени. Записи и заметки — в IndexedDB; закрепление карт, папки
  клиентов, импорт/экспорт `.jhd`, резервная копия JSON (без шифрования) и
  ссылка на карту через URL-хэш.
- **Углублённый разбор.** BAV/SAV с разложением по восьми источникам, транзиты
  со скруббером даты, Саде-Сати, Тарабала, Чандрабала, Какшья и Ведха; Шадбала,
  Бхавабала, Ишта/Кашта; Джаймини (Чара-караки, арудхи, Каракамша, раши-дришти);
  Йогини-даша и Чара-даша К.Н. Рао. **Новый слой v2.2 не проверен** — см.
  [verification.md](docs/verification.md), не используйте его как доказанный метод
  или «паритет с JHora».
- **Визуальный слой.** Северный и Южный стиль, переключаемые слои (градусы,
  статусы, транзиты, Чара-караки, арудхи, SAV/BAV), подсветка аспектов,
  синхронный выбор планеты на всех картах, печатный лист A4.
- **«День».** Отдельный календарь по городу и дате: восход, пять частей панчанги,
  Раху-кала, дневные и ночные хоры, белые ночи и полярный день. Подбор занятий —
  иллюстрация традиционных соответствий, без гарантии результата.
- **Справка и первоисточники.** 156 статей «Джйотишпедии», 97 глав / 3 904 стиха
  БПХШ и 14 глав / 488 стихов «Мухурта Чинтамани» с закреплёнными редакциями
  Викитеки, 174 + 29 пересказов, 56 «рабочих переводов» (без академической
  рецензии). Ссылки на встроенные тексты сверены с выбранной редакцией; с
  печатными изданиями — нет.
- **Библиотека и сценарии.** 36 известных карт с рейтингом Родден (3 стартовых +
  33 в библиотеке), 8 рабочих пресетов задач, «Простой» и «Астролог» режимы,
  «Задай вопрос ИИ» (копирование паспорта карты), анонимизация для экспорта.
- **Приватность и офлайн.** Нет сервера, аккаунтов и телеметрии; карты и настройки
  остаются на устройстве. В сеть уходит только ручной поиск редкого города через
  OpenStreetMap (по нажатию). PWA-обновления с очисткой устаревших кэшей.

### Ограничения и чего нет

- Нет верстака ректификации и журнала жизненных событий, авто-ректификации.
- Нет шифрованного бэкапа (AES-GCM), E2EE-синхронизации, облака и аккаунтов.
- Нет режима ученика и трёх `WorkspacePreset`; фактически два режима
  (`simple`/`astrologer`) и рабочие пресеты.
- Нет Нараяна-даши, Вимшопака-балы, полных Авастх, шодхан/пинды Аштакаварги,
  Свамши, Аргал/Виродхаргал, совместимости, Варшапхалы, Прашны и 100+ йог
  (в справочнике 24 йоги).
- Нет эталонных `.jhd`-карт JHora и `verify:ephemeris` в CI; `Fast/Full`-пайплайн
  и перенос правил йог в Web Worker не реализованы.
- Платного слоя (Open Core) и работающего `EntitlementProvider` нет — только
  интерфейс-заглушка. Вопросы AGPL/CC BY-SA/Swiss Ephemeris не проверены юристом.
- Переводы и пересказы не проходили академическую филологическую рецензию;
  полные тексты встроены только для 2 из 7 описанных трактатов.
- Публичный `/jyotis/` — текущее состояние из `main`; `/newver/` — только redirect.
  «Двух адресов с раздельными базами», как писал старый README, больше нет.

## Проверка и обратная связь

- [docs/verification.md](docs/verification.md) — матрица «утверждение → артефакт →
  статус → ограничение», результаты прогона, внешние блокеры.
- [docs/reviews/](docs/reviews/README.md) — независимый обзор v2.2 (с
  [11 скриншотами](docs/reviews/assets/v2-independent/)), план доработок W1–W6 и
  исторические ревью v0.1.
- [docs/07-release-plan.md](docs/07-release-plan.md) — что реализовано, что нет,
  что в работе (W1–W4), ветки, внешние блокеры и чек-лист выпуска.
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
  чувствительность, `.jhd`, сериализация паспорта для ИИ.
- `packages/geo` (MIT) — офлайн-индекс ~42k городов GeoNames и исторический
  резолвер IANA tzdata + региональные поправки.
- `packages/knowledge` (MIT + CC BY-SA 4.0 для текстов) — двуязычный справочник,
  указатель источников и встроенные редакции.
- `packages/rules` (MIT) — детекторы йог и самбандх с разделением по линзам и
  модификаторами.
- `apps/web` (MIT) — React/Vite PWA.
- `tools/pages` — сборка и публикация GitHub Pages; `tools/texts` — сборка
  корпуса; `tools/verify` — сверка эфемерид (ручная) и бюджеты бандла.

## Команды разработки

```bash
pnpm install
pnpm dev:web          # локальный dev-сервер
pnpm lint             # Biome lint
pnpm format:check     # Biome format
pnpm typecheck        # TypeScript (включая worker и тесты)
pnpm test             # Vitest
pnpm build:web        # production PWA-сборка + LICENSE/NOTICE/LICENSES в dist/
pnpm build:pages      # артефакт GitHub Pages по channels.json (проверяет лицензии)
pnpm check:bundle     # бюджеты бандла
pnpm verify:ephemeris # ручная сверка с нативной Swiss Ephemeris (нужен .tools/swisseph-src; не в CI)
```

Порядок участия, Definition of Done и шаблоны — [CONTRIBUTING.md](CONTRIBUTING.md)
и [AGENTS.md](AGENTS.md). Чек-лист выпуска — [docs/release-checklist.md](docs/release-checklist.md).

## Документация проекта

| Документ | Содержание |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Актуальные правила для агентов: UX-принципы, инженерные границы, DoD и ссылки |
| [docs/07-release-plan.md](docs/07-release-plan.md) | **Текущий статус**: реализовано / не проверено / в работе, ветки, внешние блокеры, чек-лист |
| [docs/verification.md](docs/verification.md) | Матрица проверок: что, чем и с какими ограничениями подтверждено |
| [CHANGELOG.md](CHANGELOG.md) | История изменений; кандидат 2.3.0; фактическое состояние 2.2.0 (`3c3fc51`) |
| [docs/release-checklist.md](docs/release-checklist.md) | Чек-лист выпуска и отката |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Как присылать изменения, ошибки и errata; Definition of Done |
| [docs/06-workflows.md](docs/06-workflows.md) | Сценарии консультации, обзор других программ и критерии проверки интерфейса |
| [docs/04-expert-validation-checklist.md](docs/04-expert-validation-checklist.md) | Опросник для пилота с практиками (итоги пока не заполнены) |
| [docs/05-famous-charts-research.md](docs/05-famous-charts-research.md) | Исследование и рейтинг Родден для библиотеки из 36 карт |
| [docs/01-vision-and-product.md](docs/01-vision-and-product.md) | **Историческое видение** (не as-built); пометки о нереализованном внутри |
| [docs/02-architecture.md](docs/02-architecture.md) | **Архитектурный замысел + частично as-built**; см. врезку в начале |
| [docs/03-roadmap.md](docs/03-roadmap.md) | **Архив** исходной дорожной карты v0.1–v1.1 |
| [docs/reviews/README.md](docs/reviews/README.md) | Независимый обзор v2.2, план доработок, исторические ревью и скриншоты |
| [tools/texts/README.md](tools/texts/README.md) | Санскрит, IAST, пересказы, переводы и условия CC BY-SA 4.0 |
| [docs/printable/expert-validation-checklist.pdf](docs/printable/expert-validation-checklist.pdf) | Печатная версия опросника (A4; исходник — [HTML](docs/printable/expert-validation-checklist.html)) |

## Публикация и откат

Основной адрес `/jyotis/` публикует состояние `main` (сейчас `3c3fc51`) по
`publish: "newver"` в [tools/pages/channels.json](tools/pages/channels.json);
`/newver/` — redirect на основной адрес с сохранением хэша и очисткой прежнего
preview-кэша. v1 закреплён тегом `v1-legacy-backup` (`d96242b`); возврат — через
изменение `channels.json` и деплой. Подробности — [tools/pages/README.md](tools/pages/README.md).
Кандидат 2.3.0 не задеплоен; теги не ставились.
