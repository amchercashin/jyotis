# Changelog

Формат вдохновлён [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/), версии —
semver, даты — ISO 8601. До 2.3.0 история версий не велась; обозначения v2.1/v2.2
встречались в документации и сообщениях коммитов, но не были закреплены тегами.
Ни один тег до 2.3.0, кроме `v1-legacy-backup`, не ставился; предыдущее публичное
состояние v2.2 (`3c3fc51`) закреплено откаточным тегом `v2.2.0-pre-2.3`.

## [Unreleased]

### Changed

- **Инженерный запас и поддерживаемость (`refactor/engineering-headroom`):**
  - Высвобождены бюджеты бандла: `Main CSS` `98.4 → 73.3 / 100 кБ` (−25.1 кБ;
    стили `PrintSheet`, `YogasPanel`, `StorageStatusCard`/`AppVersionCard`,
    `PwaInstallModal`, `CalcSettingsModal`, `ChartsDbDrawer`, `BirthDataDrawer`,
    `DateTimeInputs`, `AskAiModal` вынесены в отдельные ленивые `.css`) и
    `Main entry JS` `442.5 → 383.7 / 450 кБ` (−58.8 кБ; лениво загружаются
    `BirthDataDrawer`, `ChartsDbDrawer`, `StorageStatusCard`, `AppVersionCard`,
    `PwaInstallModal`, `YogasPanel`).
  - `apps/web/src/App.tsx` декомпозирован с `2 606` до `1 564` строк (−40%) с
    выделением 8 модулей (`useToast`, `useTransitState`, `usePediaNavigation`,
    `useChartHydration`, `useAppWindowEffects`, `tzPresentation`, `AppSidebar`,
    `AppOverlays`) и фиксом порядка эффектов ре-локализации при гидратации.
  - Устранены все 110 предупреждений и 38 infos Biome (`pnpm lint` — 0 ошибок,
    0 warnings, 0 infos на 218 файлах).

## [2.3.0] — 2026-12-14

Опорный выпуск (чекпоинт) на `main` и публикация на `/jyotis/` (база `3c3fc51`,
сведены потоки W1–W5b + интеграция + доработки независимого ревью и финальная
стабилизация состояния). Включены исправления расчётов, сохранность состояния,
UX/доступность/печать, документация и лицензии, вывод новых модулей в печать и
ленивый ИИ-паспорт, 12 E2E-сценариев в CI/deploy. Внешние блокеры (пилот с
практиками, независимый эталон JHora, юрист, WTP) остаются открытыми и честно
отражены в UI и документации.

### Added

- **W1 / верификация:** `packages/core/tests/v22-reference.test.ts`,
  `ephemeris-reference.test.ts`, `tools/verify/ephemeris-reference.json` (50 кейсов
  с нативным C-выходом), `tools/verify/README.md`, weekly/manual workflow
  `ephemeris-native-verify.yml`, pinned Swiss Ephemeris 2.10.04 (`255717a`).
- **W2 / состояние:** черновики (`chartDraft.ts`, `chartDraft.test.ts`) с
  восстановлением после reload и закрытия вкладки (TTL 7 дней), синхронизация
  вкладок (`chartSync.test.ts`), `chartRepository.test.ts`, Playwright E2E
  `e2e/state-safety.spec.ts` + `playwright.config.ts` (12 сценариев;
  Chrome/Chromium на выделенном порту `5179`); E2E добавлен в `ci.yml` и
  `deploy-pages.yml`.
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
  issue/PR, индекс `docs/reviews/README.md`, архивный отчёт
  `docs/reviews/v2.3-integration-report.md`; независимый обзор v2.2, план и 11
  скриншотов. `LICENSE`/`NOTICE.md`/`LICENSES/` копируются в `dist/` и
  `dist/pages`; ссылки «Сообщить об ошибке», «Errata», «Лицензии», «Атрибуция» —
  в карточке версии; версия всех пакетов — `2.3.0`.

### Fixed

- **W1, расчёты (C1–C12):** Natonnata Bala по видимому времени от местной
  полуночи; Drig Bala с полным аспектом Меркурия/Юпитера (малефичный Меркурий —
  зафиксированный вариант `−0.25d + 0.75d`); ахаргана до восхода берёт
  предыдущий восход; Чара-АД — направление по 9-му знаку от знака МД;
  Йогини-прятьянтары от теоретического старта; окна Саде-Сати по реальным
  ingress Сатурна; Чандрабала в «Дне» на выбранный момент; `arudhaException` и
  `ketuAspects` проводятся в правила; точная активная цепочка для
  `solar_360_deg` (с обязательным `solarContext`).
- **W2, состояние и надёжность загрузки:** новая карта явно показывает и
  предупреждает о перенесённой локации (включая стойкую микро-подсказку и
  защиту выбора города от долгого нажатия); черновик переживает reload и
  закрытие вкладки (TTL 7 дней) и очищается после Save/отказа; `#chart`
  поглощается, оставляет карту несохранённой до явного Save, учитывает dirty и
  `hashchange`; две вкладки не теряют правки молча; пробный сдвиг времени
  блокирует Save/Share/Print/AI; TZ-провал и невалидная дата снимают boot-сплэш
  и не считаются готовой картой; 15-секундный failsafe на `#jyotish-boot`;
  `folder` входит в `contentKey`.
- **W3, UX/доступность/печать:** видимый переключатель режима; Simple «сегодня»
  не берёт дату события; пометка BPHS 27 в Простом режиме; тост/подтверждение
  выхода из Simple; выбор дома подсвечивает дом и управителя; честный пресет при
  ручной смене; skip-link в печати скрыт; Cmd+P до `printReady` не даёт пустой
  лист; `safetyBufferMm: 22.5` в планировщике печати; «Проверить UTC» доступна и
  фокусирует поле; имена карт в селекторах не обрезаются.
- **W4:** убраны устаревшие «два адреса», «1-в-1», необоснованные обещания;
  docs/01–02 помечены как vision; статусы и чекпоинт приведены к фактическому
  состоянию кода.
- **Финальное независимое ревью W5/W5b и интеграции:** согласована `bhavaDrishti`
  с `drigBalaContribution` для малефичного Меркурия; добавлено кэширование
  60-летнего скана переходов Сатурна в `ephemeris.worker.ts` (плавный скраббинг
  транзитов); исправлены английские порядковые числительные (`1st`/`2nd`/`9th`
  вместо `1-th`/`9-th`), подпись Мулатриконы в Простом режиме, вёрстка кнопки
  `Astrologer` в левой рельсе EN, русская грамматика «вирупы / вируп», отражение
  `arudhaException: 'no_exception'` в ИИ-паспорте/печати/ShadbalaPanel; в печати
  убрана висячая строка `1/7→10/4.` и добавлены даты активного периода
  Йогини-даши; явный bind `127.0.0.1` в `playwright.config.ts` для стабильного
  CI на Ubuntu.

### Changed

- `README.md`, `docs/07-release-plan.md`, `docs/verification.md`, `AGENTS.md`,
  `CONTRIBUTING.md`, `docs/release-checklist.md` и `NOTICE.md` синхронизированы
  с чекпоинтом `2.3.0`; `docs/01–02` — исторический замысел; `docs/reviews`
  оформлены как архив интеграции 2.3.
- ИИ-паспорт вынесен в `@jyotish/core/ai-passport` и лениво загружается (W5b);
  печатный лист дополнен блоком Шадбала/Бхавабала/Джаймини.
- Рабочие ветки и worktrees W1–W6 удалены после слияния в `main`.

### Verification (14.12.2026, чекпоинт 2.3.0)

- `pnpm test`: **43 test files / 361 tests passed**; `pnpm test:e2e`: **12/12**
  в Chrome, bundled Chromium (`PW_CHANNEL=chromium`) и GitHub Actions.
- `node tools/verify/verify-ephemeris.mjs --no-write`: **50/50 PASS**,
  max lon diff `1.117e-6″`, sunrise/sunset `0.000 s`.
- `pnpm lint` exit 0 (110 warnings / 38 infos), `format:check`, `typecheck`,
  `build:web`, `check:bundle` — passed; entry `442.5/450 кБ`, CSS `98.4/100 кБ`,
  geo worker `100.5/120 кБ`, ephemeris worker `84.4/110 кБ`
  (`Шадбала и Бхавабала`: entry = 0, AskAiModal = 1); precache `79 entries / 2851.36 KiB`.
- `pnpm build:pages` и GitHub Actions `Deploy to GitHub Pages` — зелёные;
  `version.json.appVersion = "2.3.0"`; `LICENSE`/`NOTICE.md`/`LICENSES/`
  доступны на `/jyotis/`.
- Реальный A4 PDF-аудит всех 36 карт библиотеки в Chrome: **36/36 PASS**,
  0 расхождений DOM/PDF, 0 переполнений, ≤ 3 листа, max высота **272.2 / 279 мм**.
- Живой визуальный аудит в Chrome (1440/1280/375, обе темы, RU/EN,
  Simple↔Астролог, Шадбала/Джаймини, альт-даши, транзиты, ИИ-паспорт): 0 ошибок
  в консоли, 0 горизонтальных переполнений. Подробно — `docs/verification.md`.

### Not claimed / remaining

- **School-допущения не подтверждены JHora/экспертом:** Natonnata по солнечному
  полудню, Drig и Bhava-drishti для малефичного Меркурия (`−0.25d + 0.75d`),
  Чара-АД по 9-му знаку от МД, окна Саде-Сати, Аяна через `sin δ`. «Паритет с
  JHora» не заявляется; `golden/`-корпуса нет.
- Пилот с 3–5 практиками не проводился; итоги `docs/04` пусты.
- WebKit/iOS Safari и полный WCAG-аудит со скринридером не проверялись;
  унификация вкладок частичная, плотность SVG-слоёв остаётся ограничением;
  запас бюджетов CSS (`98.4/100 кБ`) и entry JS (`442.5/450 кБ`) невелик.

### Known external blockers

Пилот с 3–5 практиками, независимый эталон JHora / экспертная сверка школы,
юридическое заключение по AGPL/CC BY-SA/Swiss Ephemeris и интервью о готовности
платить. Подробнее — `docs/07-release-plan.md`.

## [2.2.0] — 3c3fc51 · 14.12.2026 (откатный тег `v2.2.0-pre-2.3`)

Предыдущее публичное состояние `/jyotis/` до выпуска 2.3.0 (`buildId:
3c3fc51-20261214121115`). В обиходе называлось «v2.2».

### Added (кратко, по сообщению коммита и диффу)

- Интерактивные SVG-слои транзитов, Чара-карак и SAV/BAV, скруббер даты.
- Шадбала/Бхавабала, Джаймини (караки, арудхи, каракамша, раши-дришти),
  Йогини-даша и Чара-даша К.Н. Рао, Саде-Сати/Тарабала/Чандрабала/Какшья/Ведха.
- Рабочие пресеты задач, папки клиентов, поворот карты, «Простой/Астролог» режим.
- 36 карт библиотеки, 111 глав / 4 392 стиха с закреплёнными редакциями Викитеки,
  174 + 29 пересказов, 56 рабочих переводов.

### Verification status

Не являлось проверенным релизом. Независимый обзор от 14.12.2026 зафиксировал
дефекты расчётов, состояния данных, Simple mode, доступности и печати; см.
`docs/reviews/v2-independent-review.md`. Исправления вошли в выпуск `2.3.0` на
`main` (часть расчётных модулей — с явно раскрытыми school-допущениями).
