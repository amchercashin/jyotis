# Changelog

Формат вдохновлён [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/), версии —
semver, даты — ISO 8601. До 2.3.0 история версий не велась; обозначения v2.1/v2.2
встречались в документации и сообщениях коммитов, но не были закреплены тегами.
Ни один тег, кроме `v1-legacy-backup`, не ставился; `main` не менялся.

## [2.3.0] — КАНДИДАТ, не выпущено · 14.12.2026

Интеграционная ветка `integration/v2.3-review` (база `3c3fc51`, интеграционный
HEAD `8133c51`; поверх — docs-синхронизация W4b). Влиты W1–W5b: исправления
расчётов, сохранность состояния, UX/доступность/печать, документация и лицензии,
вывод новых модулей в печать и ИИ-паспорт, E2E. Кандидат **не выпущен**: теги не
ставились, деплой не выполнялся, публичный `/jyotis/` остаётся `3c3fc51`.

### Added

- **W1 / верификация:** `packages/core/tests/v22-reference.test.ts`,
  `ephemeris-reference.test.ts`, `tools/verify/ephemeris-reference.json` (50 кейсов
  с нативным C-выходом), `tools/verify/README.md`, weekly/manual workflow
  `ephemeris-native-verify.yml`, pinned Swiss Ephemeris 2.10.04 (`255717a`).
- **W2 / состояние:** черновики (`chartDraft.ts`, `chartDraft.test.ts`),
  синхронизация вкладок (`chartSync.test.ts`), `chartRepository.test.ts`,
  Playwright E2E `e2e/state-safety.spec.ts` + `playwright.config.ts`
  (8 сценариев; Chrome/Chromium); E2E добавлен в `ci.yml` и `deploy-pages.yml`.
- **W3 / UX:** `ModeSwitch.tsx`, `simpleToday.ts`, `w3-ux-a11y.test.tsx`;
  постоянный переключатель «Простой / Астролог», мобильные сегменты
  «Данные / Сохранённые / Библиотека», skip-link/`<main>`/`h1`, focus-visible,
  reduced-motion, правки печати и типографики.
- **W5/W5b:** `packages/core/src/aiPassport.ts` и subpath
  `@jyotish/core/ai-passport` (ленивая загрузка); блоки Шадбалы/Бхавабалы и
  Джаймини в печатном листе и ИИ-паспорте с единицами, методикой и явным
  статусом «без независимого JHora-эталона / не паритет».
- **W4 / W4b:** `docs/verification.md`, `LICENSES/` (MIT, AGPL-3.0-only,
  CC BY-SA 4.0, CC BY 4.0), `NOTICE.md`, `packages/knowledge/LICENSE`,
  `CHANGELOG.md`, `CONTRIBUTING.md`, `docs/release-checklist.md`, шаблоны
  issue/PR, INDEX `docs/reviews/README.md`, отчёт
  `docs/reviews/v2.3-integration-report.md`; скопированы независимый обзор
  v2.2, план и 11 скриншотов. `LICENSE`/`NOTICE.md`/`LICENSES/` копируются в
  `dist/` и `dist/pages`; ссылки «Сообщить об ошибке», «Errata», «Лицензии»,
  «Атрибуция» — в карточке версии; версия всех пакетов — `2.3.0`.

### Fixed

- **W1, расчёты (C1–C12):** Natonnata Bala по видимому времени от местной
  полуночи; Drig Bala с полным аспектом Меркурия/Юпитера (малефичный Меркурий —
  зафиксированный вариант); ахаргана до восхода берёт предыдущий восход; Чара-АД —
  направление по 9-му знаку от знака МД; Йогини-прятьянтары от теоретического
  старта; окна Саде-Сати по реальным ingress Сатурна; Чандрабала в «Дне» на
  выбранный момент; `arudhaException` и `ketuAspects` проводятся в правила;
  точная активная цепочка для `solar_360_deg`.
- **W2, состояние:** новая карта явно показывает и предупреждает о перенесённой
  локации; черновик переживает reload и очищается после Save/отказа; `#chart`
  поглощается, учитывает dirty и `hashchange`; две вкладки не теряют правки
  молча; пробный сдвиг времени блокирует Save/Share/Print/AI; TZ-провал не
  считается готовой картой; `folder` входит в `contentKey`.
- **W3, UX/доступность/печать:** видимый переключатель режима; Simple «сегодня»
  не берёт дату события; тост/подтверждение выхода из Simple; выбор дома
  подсвечивает дом и управителя; честный пресет при ручной смене; skip-link в
  печати скрыт; Cmd+P до `printReady` не даёт пустой лист; «Проверить UTC»
  доступна и фокусирует поле; имена карт в селекторах не обрезаются.
- **W4:** убраны устаревшие «два адреса», «1-в-1», необоснованные обещания;
  docs/01–02 помечены как vision; W1-статусы в них обновлены в W4b.

### Changed

- `README.md`, `docs/07-release-plan.md`, `docs/verification.md`, `AGENTS.md`,
  `CONTRIBUTING.md`, `docs/release-checklist.md` синхронизированы с кандидатом
  2.3.0; `docs/01–02` — vision/замысел с актуальными пометками; `docs/reviews`
  получили фактические итоги W1–W5b и отчёт интеграции.
- ИИ-паспорт вынесен в `@jyotish/core/ai-passport` и лениво загружается (W5b);
  печатный лист дополнен блоком Шадбала/Бхавабала/Джаймини.
- `pnpm test:e2e` и `node tools/verify/verify-ephemeris.mjs --no-write` описаны в
  README/CONTRIBUTING/AGENTS как часть проверок кандидата.

### Verification (14.12.2026, `8133c51`)

- `pnpm test`: **43 test files / 358 tests passed**; `pnpm test:e2e`: **8/8** в
  Chrome и **8/8** в bundled Chromium (`PW_CHANNEL=chromium`).
- `node tools/verify/verify-ephemeris.mjs --no-write`: **PASS**, 50 кейсов,
  max diff ≤ 1.2e-6″, sunrise 0 с.
- `pnpm lint` exit 0 (110 warnings / 38 infos), `format:check`, `typecheck`,
  `build:web`, `check:bundle` — passed; entry 441.0/450 кБ, CSS 98.4/100.
- `pnpm build:pages` — passed; `version.json.appVersion` = `2.3.0`;
  `LICENSE`/`NOTICE.md`/`LICENSES/` в `dist/pages`.
- Ручной smoke: 1440/1280/375, обе темы, Simple↔Астролог, «сегодня» 14.12.2026,
  подсветка дома+Луны, мобильные сегменты и тост, печать A4 3 стр. для Путина,
  skip-link скрыт, имена карт не обрезаются. Подробно — `docs/verification.md`.

### Not claimed / remaining

- **School-допущения W1 не подтверждены JHora/экспертом:** Natonnata по солнечному
  полудню, Drig malefic Mercury, Chara по 9-му знаку, окна Саде-Сати, Аяна через
  sin δ. «Паритет с JHora» не заявляется; `golden/`-корпуса нет.
- Пилот с 3–5 практиками не проводился; итоги docs/04 пусты.
- E2E и native-verify workflows на GitHub ещё не запускались (локальные прогоны).
- WebKit/iOS и полный WCAG со скринридером не проверялись; унификация вкладок
  частичная, плотность слоёв остаётся ограничением.
- Устаревшие ветки/worktrees не удалялись; теги и деплой не выполнялись;
  `main` не менялся.

### Known external blockers

Пилот с 3–5 практиками, независимый эталон JHora / экспертная сверка школы,
юридическое заключение по AGPL/CC BY-SA/Swiss Ephemeris и интервью о готовности
платить. Подробнее — `docs/07-release-plan.md`.

## [2.2.0] — 3c3fc51 · 14.12.2026 (без git-тега; публичное состояние на момент обзора)

Фактический `origin/main` на 14.12.2026; публичный `/jyotis/` обслуживал именно
этот коммит (`version.json` → `buildId: 3c3fc51-20261214121115`). В обиходе
назывался «v2.2».

### Added (кратко, по сообщению коммита и диффу)

- Интерактивные SVG-слои транзитов, Чара-карак и SAV/BAV, скруббер даты.
- Шадбала/Бхавабала, Джаймини (караки, арудхи, каракамша, раши-дришти),
  Йогини-даша и Чара-даша К.Н. Рао, Саде-Сати/Тарабала/Чандрабала/Какшья/Ведха.
- Рабочие пресеты задач, папки клиентов, поворот карты, «Простой/Астролог» режим.
- 36 карт библиотеки, 111 глав / 4 392 стиха с закреплёнными редакциями Викитеки,
  174 + 29 пересказов, 56 рабочих переводов.

### Verification status

Не является проверенным релизом. Независимый обзор от 14.12.2026 зафиксировал
дефекты расчётов, состояния данных, Simple mode, доступности и печати; см.
`docs/reviews/v2-independent-review.md`. Исправления — в кандидате 2.3.0
(`integration/v2.3-review`), частично с раскрытыми school-допущениями.
