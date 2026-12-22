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

Для 91 главы «Брихат Парашара Хора Шастры» (БПХШ) и 14 глав «Мухурта Чинтамани»
использован текст [участников санскритской Викитеки](https://sa.wikisource.org/)
под [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Ссылки на версии и историю правок указаны в `attribution.sanskritSource` каждой главы.
Нумерованные строфы отделены от заголовков, пробелы и разделители нормализованы.
IAST получена с помощью indic-transliteration. В БПХШ 43.18 убрана лишняя вирама,
в 25 исключён оборванный повтор, оба номера 60.12 сохранены.

Главы БПХШ 16, 18, 20, 22, 23 и 35 (181 строфа) набраны для проекта по
[Bṛhatpārāśarahorāśāstram, ред. Sītārāma Jhā, 2-е изд., Бенарес, Master Kheladilal and Sons, 1952](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh),
с. 87–91, 96–101, 104–108, 111–113, 113–115, 205–213.
Оцифровка eGangotri, Sarayu Trust. Использованы нумерованные санскритские строфы.
Сканы, комментарий на хинди и готовые современные переводы в поставку не входят.
Черновые переводы шести глав опирались на [Sanskrit Documents](https://sanskritdocuments.org/doc_z_misc_sociology_astrology/par1120.html)
(набор Ahto Jarve, вычитка Ahto Jarve и Ginda Lass), затем сверены по Джха.
Файлы Sanskrit Documents не распространяются. Применимость условий прежнего
источника к переводам и статус возможного вклада редактора отдельно не установлены.

Заголовки, 203 пересказа, рабочие переводы всех 3 938 записей БПХШ на русский
и английский и 1 281 двуязычное примечание подготовлены для Jyotish Workbench
с помощью ИИ без внешней филологической рецензии. Проект публикует свои
редакционные материалы по [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt) в пределах
прав на них. Указание CC0 на сканах не служит разрешением от издателя.
Участники Викитеки не рецензировали приложение и не подтверждают его выводы.
[Описание источников и преобразований](https://github.com/amchercashin/jyotis/blob/main/tools/texts/README.md)
и [постраничная сверка](https://github.com/amchercashin/jyotis/blob/main/tools/texts/pilots/codex-bphs/full-book/review/jha-1952.sources.md).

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

- Печатные листы используют Roboto, © 2011 The Roboto Project Authors.
  Латиница и кириллица поставляются локально из `@fontsource-variable/roboto`
  под [SIL Open Font License 1.1](LICENSES/OFL-1.1-Roboto.txt).
- Подсказки печати из приложения на iPhone и iPad на русском и английском
  написаны для Jyotish Workbench. Названия системных команд приведены по
  [руководству Apple по AirPrint](https://support.apple.com/ru-ru/109349).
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
