# NOTICE — Jyotish Workbench

**Дата:** 16 декабря 2026 · **Выпуск:** 2.4.0 (`main`, база `v2.3.0`)

Документ фиксирует, какие сторонние материалы и лицензии входят в проект и как они
атрибутированы. Это не юридическое заключение: перед коммерческим запуском нужна
отдельная проверка (см. [docs/07-release-plan.md](docs/07-release-plan.md) → «Внешние
блокеры»). Полные тексты лицензий лежат в [LICENSES/](LICENSES/README.md); краткая
матрица — в [LICENSE](LICENSE).

## 1. Код проекта

© 2026 Alexander Cherkashin и контрибьюторы.

| Часть | Лицензия |
| --- | --- |
| `apps/web`, `packages/core`, `packages/geo`, `packages/rules`, `packages/ephemeris-interface` | MIT |
| `packages/knowledge` (исходный код) | MIT |
| `packages/knowledge/texts/**`, `tools/texts/*.tsv` и `tools/texts/README.md` (тексты, пересказы, рабочие переводы) | CC BY-SA 4.0 |
| `packages/ephemeris-swisseph-wasm` (адаптер, WASM и включённые `.se1`) | AGPL-3.0-only |

Итоговый статический дистрибутив, который собирается с бесплатным
`@jyotish/ephemeris-swisseph-wasm`, включает AGPL-компонент и распространяется с
обязанностями AGPLv3. Условия и последствия для будущего платного слоя **не
проверены юристом** — это внешний блокер.

## 2. Swiss Ephemeris

`packages/ephemeris-swisseph-wasm` собирает и оборачивает свободную версию
[Swiss Ephemeris](https://github.com/aloistr/swisseph) (© Astrodienst AG) в WebAssembly.
Свободная редакция распространяется под **GNU AGPLv3**; коммерческая лицензия
приобретается у Astrodienst отдельно. Полный текст AGPLv3 —
[LICENSES/AGPL-3.0-only.txt](LICENSES/AGPL-3.0-only.txt). Файлы `.se1` входят в
`packages/ephemeris-swisseph-wasm/ephe/`; `.wasm` — в `packages/ephemeris-swisseph-wasm/wasm/`.

## 3. Санскритские тексты и редакционные материалы

Нумерованные строфы «Брихат Парашара Хора Шастры» (97 глав) и «Мухурта Чинтамани»
(14 глав) взяты из [санскритской Викитеки](https://sa.wikisource.org/) с закреплёнными
версиями (`oldid` в [tools/texts/revisions.json](tools/texts/revisions.json) и в
`attribution` глав). Авторы электронной версии — участники Викитеки. Материалы
распространяются на условиях
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (полный текст —
[LICENSES/CC-BY-SA-4.0.txt](LICENSES/CC-BY-SA-4.0.txt)). Участники Викитеки не
рецензировали приложение и не подтверждают его выводы.

Изменения относительно исходных страниц: выделены нумерованные строфы, удалены
служебные заголовки, нормализованы пробелы и знаки конца строк, выполнена машинная
транслитерация IAST (`indic-transliteration`), составлены заголовки, краткие
пересказы (`synopses.tsv`, в том числе с помощью ИИ), 498 «рабочих переводов»
(главы 1–19 полностью: гл. 3 — пилотный AI-перевод; гл. 1–2, 4–19 — Codex-батч
после слепого AI-ревью; `renderings.tsv`) и 176 двуязычных примечаний к спорным
чтениям (`renderings-notes.tsv` → `commentary`). Они **не проходили академическую
филологическую рецензию** и не являются опубликованными переводами. Подробности —
в [tools/texts/README.md](tools/texts/README.md), [отчёте о пилоте гл. 3](docs/reviews/bphs-ch3-translation-pilot.md)
и [отчёте о Codex-батче 1](docs/reviews/bphs-codex-batch-1-review.md). Номера стихов зависят от редакции;
ссылки в приложении проверяются против закреплённой редакции Викитеки, а не против
печатных изданий Сантханама или Шармы.

## 4. Геоданные

### GeoNames

Офлайн-индекс городов (`packages/geo/data/cities.json.gz`) собран из данных
[GeoNames](https://www.geonames.org/), © GeoNames, лицензия
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (полный текст —
[LICENSES/CC-BY-4.0.txt](LICENSES/CC-BY-4.0.txt)). Изменения: отбор населённых
пунктов по порогам населения (РФ/СНГ от 1 000, Индия от 5 000, мир от 15 000),
исключение PPLX-районов, сопоставление административных кодов GeoNames с
ISO 3166-2, сжатие и упаковка. GeoNames не проверял и не одобрял этот продукт.

### OpenStreetMap / Nominatim

Ручной онлайн-поиск редкого города (только по явному действию пользователя)
использует [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/).
Данные: © участники OpenStreetMap, лицензия
[Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/);
см. [copyright OpenStreetMap](https://www.openstreetmap.org/copyright). Запросы
уходят только при нажатии «Искать в OpenStreetMap».

### IANA Time Zone Database

Исторический резолвер часовых поясов использует скомпилированные данные
[IANA Time Zone Database](https://www.iana.org/time-zones) с `PACKRATDATA=backzone`.
Условия распространения исходных данных смотрите в первоисточнике.

## 5. Прочие материалы

- Подборка известных карт (36 карт) основана на публично доступных данных и
  источниках, описанных в [docs/05-famous-charts-research.md](docs/05-famous-charts-research.md);
  рейтинг Родден приведён как учебная/справочная оценка, а не как endorsement
  упомянутых людей. Время рождения у части карт спорное (`DD`, ректификация) —
  это явно помечено в приложении.
- Редакционные пояснения карты простыми словами (`packages/rules/src/simpleReading/`,
  RU/EN) написаны специально для проекта под лицензией MIT и не копируют тексты
  сторонних сайтов; ссылки на стихи трактатов указывают на закреплённую редакцию
  санскритской Викитеки (`sa-wikisource`) и не проходили независимую
  астрологическую рецензию.
- Зависимости npm (React, Vite, Dexie, lucide-react, Workbox и др.) сохраняют
  собственные лицензии; см. `pnpm-lock.yaml` и `node_modules/*/LICENSE`.
- Шрифты и иконки приложения не содержат сторонних проприетарных материалов;
  `lucide-react` распространяется под ISC, React — под MIT, Dexie — под Apache-2.0.

## 6. Ошибки и атрибуция

Нашли неточность в переводе, ссылке, атрибуции или лицензионном уведомлении —
откройте errata-обращение:
[github.com/amchercashin/jyotis/issues/new?template=errata.yml](https://github.com/amchercashin/jyotis/issues/new?template=errata.yml).
Пожалуйста, не публикуйте в обращениях персональные данные и данные рождения
реальных клиентов.

**Повторное использование.** При копировании текстов сохраняйте авторство,
ссылки на закреплённые версии источников, отметку об изменениях и ссылку на
CC BY-SA 4.0. Изменённые версии текстов распространяйте на тех же условиях.
