# Правила разработки Jyotish Workbench

Проектные правила для агентов и контрибьюторов этого репозитория.

## 1. Самообъяснимость неочевидных UI-решений (Discoverable on First Use, Silent for Experts)

Любое неочевидное с первого взгляда решение — цветовое кодирование домов/подсветок/планет, символы и коды (`Su`/`Mo`/…, `℞`, `S`/`^`/`↑`/`↓`/`▫`/`*`, `7↗`, `☾`, `Gk`/`Md`, `✦`), скрытые клики/слои, расчётные сдвиги (Бхава-чалит, исторические TZ, рейтинг Роддена) — обязано объясняться **двухуровнево**:

1. **При первом использовании:** компактная контекстная подсказка в зоне внимания с явным скрытием («Понятно» / `×` в `uiPrefs.dismissedHints` через `apps/web/src/services/uiPrefs.ts`) и упоминанием постоянной справки `ⓘ`.
2. **При постоянной работе — ноль визуального шума:** скрытая подсказка не возвращается и не занимает места; остаётся тихая точка возврата — `ⓘ` (`InfoPopover`) или hover-тултип + нативный `title`. Запрещены постоянные простыни легенд, модальные онбординг-туры и полосы, съедающие высоту 2×2 сетки карт.

Проверять на **мобильных** (без расчёта только на `:hover`), в обеих темах (`paper` / `graphite`) и на обоих языках (`ru` / `en`).

## 2. Инженерные границы

- **Опорные документы:** план и чекпоинты — [docs/07-release-plan.md](docs/07-release-plan.md); что и чем проверено — [docs/verification.md](docs/verification.md); правила участия — [CONTRIBUTING.md](CONTRIBUTING.md).
- [docs/01-vision-and-product.md](docs/01-vision-and-product.md) и [docs/02-architecture.md](docs/02-architecture.md) — **исторические заметки, а не ТЗ текущего кода** (часть описанного — AES-GCM, worker-йоги, ректификация и др. — не реализована). Перед работой сверяться с кодом и `docs/verification.md`.
- Пакеты `@jyotish/core`, `@jyotish/geo`, `@jyotish/knowledge` и `@jyotish/rules` должны оставаться изоморфными (без DOM-зависимостей).
- UI-настройки и `dismissedHints` хранить через `apps/web/src/services/uiPrefs.ts` с безопасным fallback на битый/старый JSON.
- **Никаких неподтверждённых заявлений:** не писать «проверено», «паритет с JHora» или «1-в-1 с Astro.Expert», пока в `docs/verification.md` нет артефакта сверки с настройками и допусками; новые формулы без эталона помечать «beta / не сверено».
- **School-допущения всегда раскрывать явно** (в UI, печати, ИИ-паспорте и docs): Natonnata — по видимому времени от местной полуночи/полдня; Drig/Bhava-drishti — единое правило с вариантом для малефичного Меркурия (`−0.25d + 0.75d`); Чара-АД — по 9-му знаку от МД (К.Н. Рао); Саде-Сати — по реальным ingress с ретроградными возвратами; Аяна — приближение через `sin δ`.
- **Лицензии и тексты:** код — MIT (кроме `packages/ephemeris-swisseph-wasm` — AGPL-3.0-only), тексты — CC BY-SA 4.0. Новые/изменённые тексты и цитаты атрибутировать в `NOTICE.md` / `tools/texts/README.md`. Персональные данные клиентов не публиковать.

## 3. Definition of Done и релизы

- Один вертикальный срез — один PR ([.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md)) с кодом, тестами, обновлёнными доками (`README.md`, `docs/07`, `docs/verification.md`) и записью «что проверено / чем / что не проверено». Статусы в `docs/07` менять только с датой, владельцем и ссылкой на артефакт.
- **Обязательные проверки:** `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build:web`, `pnpm check:bundle`; для state/PWA — `pnpm test:e2e`; для публикации/лицензий — `pnpm build:pages` и проверка `LICENSE`/`NOTICE.md`/`LICENSES/` в `dist/pages`.
- **Для расчётов:** `v22-reference.test.ts`, `ephemeris-reference.test.ts` и `node tools/verify/verify-ephemeris.mjs --no-write` (не путать астрономическую сверку со school-эталоном / JHora).
- **Релизы:** bump версии, [CHANGELOG.md](CHANGELOG.md), тег и деплой — по [docs/release-checklist.md](docs/release-checklist.md) и решению владельца. Не пушить и не деплоить из рабочих веток без явного разрешения.
