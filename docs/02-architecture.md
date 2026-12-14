# 02. Техническая архитектура и инженерные контракты

> [!WARNING]
> **Статус (14.12.2026): архитектурный замысел + частично as-built; это не ТЗ текущего кода.**
> Документ сохраняет исходный проект устройства. В выпуске **2.3.0** (`main`)
> **не реализованы**: `AES-GCM`/шифрованный бэкап,
> `Fast/Full`-пайплайн как 60 fps-скраббер, перенос правил йог в Web Worker,
> `AstroModule Registry`, `ChartRepository`, `RemoteComputeAdapter`,
> `CloudSyncRepository`, ректификация, второй контур (JHora-golden) в CI,
> `golden/`-тесты JHora, `tools/build-swisseph-wasm/`.
> Не используйте этот текст как описание as-built — сверяйтесь с [README](../README.md),
> [docs/07-release-plan.md](07-release-plan.md) и [docs/verification.md](verification.md).
> Ниже такие места помечены `[замысел]`; что подтверждено — только в verification.md.

## 1. Общая архитектура и слои

Приложение строится как **local-first статическое PWA** с чистым разделением на независимые пакеты внутри монорепы (`pnpm workspaces`). Эфемеридные расчёты, транзиты и «День» выполняются в Web Worker на устройстве пользователя; правила йог в выпуске 2.3.0 считаются в основном потоке. Обязательного бэкенда нет.

```mermaid
flowchart TB
    subgraph UI["apps/web — React + TypeScript + Vite + PWA (MIT)"]
        Shell["Workspace Shell (as-built: Простой / Астролог)"]
        Charts["SVG Chart Engine (North / South + Safe-Box + @media print)"]
        Views["Модули UI (Натал, Даши, Силы, Транзиты, День, Проверка времени)"]
        Inspector["Инспектор + Заметки + Задай вопрос ИИ (Clipboard / Share)"]
        I18N["i18n (RU/EN × Terminology: Sanskrit/Localized/Dual)"]
    end

    subgraph Storage["Слой хранения и обмена"]
        Repo["chartDb.ts + Dexie (ChartRepository — замысел)"]
        IDB["IndexedDB (Dexie.js)"]
        Codecs["Кодеки: .jhd / JSON (без шифрования) / URL-hash / Anonymizer"]
        Sync["CloudSyncRepository — не реализовано"]
    end

    subgraph Worker["Web Worker (as-built: полный расчёт, транзиты, День; Fast/Full — замысел)"]
        Core["@jyotish/core (Pure TS: варги, даши, Аштакаварга, Джаймини)"]
        Rules["@jyotish/rules — считается в основном потоке, не в Worker"]
        Knowledge["@jyotish/knowledge (TS-справочник: 156 статей, 7 трактатов)"]
        Mods["AstroModule Registry — не реализовано"]
        Iface["@jyotish/ephemeris-interface (MIT)"]
        SweWasm["@jyotish/ephemeris-swisseph-wasm (Emscripten-билд, AGPLv3)"]
        JplAlt["JplDe440Provider / LicensedSwe — не реализовано"]
    end

    subgraph GeoLayer["Офлайн-геокодинг (@jyotish/geo)"]
        GeoBundle["Единый сжатый GeoNames (cities.json.gz ~1.1 МБ, 42 799 городов) → индекс в IndexedDB"]
        TzBackzone["Сборка IANA tzdata с PACKRATDATA=backzone (~41 КБ gzip)"]
        OsmFallback["OSM Nominatim + tz-lookup (онлайн-фолбэк)"]
    end

    UI --> Storage
    UI --> GeoLayer
    UI <--> Worker
    Repo --> IDB
    Repo --> Codecs
    Repo -.-> Sync
    Core --> Iface
    Mods --> Core
    Rules --> Core
    Iface --> SweWasm
    Iface -.-> JplAlt
```

---

## 2. Структура монорепы и матрица лицензий (чистый Open Core)

Чтобы избежать юридической ловушки AGPL при развитии будущих PRO-модулей, лицензии строго разделены **по границам пакетов с первого коммита**:

```text
jyotis/
├── docs/                           # Спецификации, архитектура, дорожная карта, чеклист экспертов
├── packages/
│   ├── ephemeris-interface/        # [MIT] Чистый TS-контракт EphemerisProvider
│   ├── ephemeris-swisseph-wasm/    # [AGPLv3] Свой минимальный Emscripten-билд swisseph + .se1
│   ├── core/                       # [MIT/Apache-2.0] Всё расчётное ядро (0 зависимостей от браузера и swisseph)
│   │   ├── src/
│   │   │   ├── config/             # CalculationConfig и JSON-пресеты школ
│   │   │   ├── astronomy/          # Грахи, восходы (+ полярный fallback), Панчанга, Упаграхи, Граха-юддха
│   │   │   ├── vargas/             # Все 16 Шодашаварг (с вариантами расчёта)
│   │   │   ├── dashas/             # Вимшоттари, Йогини, Чара (v1.0); Нараяна (v1.1)
│   │   │   ├── strength/           # Аштакаварга BAV/SAV/Какшьи (v1.0); Шадбала/Бхавабала/Шодханы (v1.1)
│   │   │   ├── jaimini/            # Чара-караки, Арудхи, Аргалы, Каракамша
│   │   │   ├── transits/           # Гочара, Саде-Сати, двойной транзит
│   │   │   ├── rectification/      # Карта границ варг (v1.0) + движок скоринга (PRO)
│   │   │   ├── formats/            # Парсер/сериализатор .jhd (JHora) и URL-хэш
│   │   │   └── serializer/         # ChartContextSerializer (паспорт карты для ИИ и печати)
│   │   └── tests/
│   │       └── golden/             # Золотые тесты против JHora и pyswisseph
│   ├── knowledge/                  # [MIT] Двуязычный TS-справочник терминов, шкал и трактатов (Джйотишпедия)
│   ├── rules/                      # [MIT] TS-детекторы йог и самбандх с модификаторами бханга/усиление
│   └── geo/                        # [MIT] Сборщик чанков GeoNames (42k городов) + IANA tzdata (backzone)
├── apps/
│   └── web/                        # [MIT/Apache-2.0] React + TS + Vite + PWA + Dexie
└── tools/
    ├── build-swisseph-wasm/        # Воспроизводимый Docker/Emscripten-скрипт сборки WASM из C-исходников
    └── verify/                     # Скрипты перекрёстной сверки с pyswisseph и дампами JHora
```

**Как работает лицензирование на практике (кратко; полный текст — [NOTICE.md](../NOTICE.md) и [LICENSES/README.md](../LICENSES/README.md)):**
- Пока публичный сайт собирается с бесплатным `ephemeris-swisseph-wasm`, *собранный дистрибутив* включает AGPL-компонент и распространяется с обязанностями **AGPLv3**. «Требования полностью соблюдены» — не проверялось юристом; это внешний блокер.
- Исходный код `core`, `rules`, `geo`, `apps/web` и код `knowledge` — **MIT**; тексты `packages/knowledge/texts/**` и `tools/texts/*.tsv` — **CC BY-SA 4.0** (смешанный пакет, см. `packages/knowledge/LICENSE`). GeoNames — CC BY 4.0, OSM/Nominatim — ODbL 1.0.
- **Замысел [требует юридической проверки]:** запуск коммерческого PRO-слоя в «отдельном приватном репозитории плагинов» якобы снимает AGPL-обязанности. Это не подтверждено; возможные варианты — коммерческая лицензия Swiss Ephemeris у Astrodienst или провайдер без AGPL (например, JPL DE440). Условия AGPL для платного слоя не проверены.

**As-built (2.3.0) фактическое дерево:** `packages/core/src/*.ts` — плоский набор
(`chart`, `vargas`, `dasha`, `altDashas`, `ashtakavarga`, `shadbala`, `jaimini`,
`transits`, `transitInsights`, `panchanga`, `chalit`, `day`, `sensitivity`,
`zodiac`, `config`, `formats`, `aiPassport`, `index`; паспорт для ИИ вынесен в
subpath `@jyotish/core/ai-passport`); подкаталогов `config/`, `dashas/`,
`strength/`, `jaimini/`, `rectification/`, `formats/`, `serializer/` и
`tests/golden/` нет. `tools/build-swisseph-wasm/` отсутствует: сборка WASM —
`packages/ephemeris-swisseph-wasm/scripts/build-wasm.sh` (требует внешние
`.tools/swisseph-src` и emsdk). `AstroModule Registry`, `RemoteComputeAdapter`,
`CloudSyncRepository` и JHora-golden-набор не реализованы.

---

## 3. Собственная сборка Swiss Ephemeris в WASM

> **As-built:** `packages/ephemeris-swisseph-wasm/wasm/swisseph.wasm` — 403 КБ
> (≈198 КБ gzip); `.se1` 1800–2400 — 2,1 МБ распакованных (`sepl_18.se1` + `semo_18.se1`,
> без ленивых `sepl_12/24`). Скрипт сборки лежит в
> `packages/ephemeris-swisseph-wasm/scripts/build-wasm.sh`, а не в
> `tools/build-swisseph-wasm/`; Docker-образа и закреплённых исходников в репозитории
> нет — воспроизводимость сборки не подтверждена. Числа ниже — замысел/ориентир.

Вместо зависимости от сторонних/устаревших npm-обёрток `swisseph-wasm` собираем **собственный минимальный и воспроизводимый WASM-модуль** через Docker + Emscripten напрямую из официального C-репозитория Swiss Ephemeris:
- Экспортируем только ~8 нужных C-функций (`swe_julday`, `swe_calc_ut`, `swe_houses_ex`, `swe_get_ayanamsa_ut`, `swe_rise_trans`, `swe_set_sid_mode`, `swe_set_ephe_path`, `swe_set_topo`).
- **Строго однопоточная сборка (без `pthreads` и `SharedArrayBuffer`):** не требует HTTP-заголовков `COOP/COEP`, поэтому работает на любом статическом хостинге (включая GitHub Pages) без костылей.
- Размер WASM-бинарника: **~350–500 КБ gzip** (~1 МБ в памяти), стабильная работа в Chrome, Firefox и iOS Safari внутри Web Worker.
- Файлы эфемерид `.se1`: базовый диапазон 1800–2400 гг. (`sepl_18.se1` + `semo_18.se1`, **~1.8 МБ**) кэшируется навсегда; исторические/дальние века (`sepl_12.se1`, `sepl_24.se1`) загружаются **лениво по запросу**.

---

## 4. Ключевые контракты данных (TypeScript)

### 4.1. Входные данные рождения, версионирование и исторический контроль

```ts
export const STORAGE_SCHEMA_VERSION = 1;

export interface BirthData {
  id: string;
  schemaVersion: number;
  name: string;
  gender?: 'male' | 'female' | 'other';
  /** Локальная дата/время в ISO без смещения: "1986-07-14T14:25:00" */
  localDateTime: string;
  calendar: 'auto' | 'gregorian' | 'julian'; // автопереход для исторических дат
  location: GeoLocation;
  timezone: TimezoneMeta;
  timeAccuracy?: 'exact' | 'approximate' | 'rectified' | 'unknown';
  uncertaintyMinutes?: number;
  /** Если карта ректифицирована — фиксируем пресет, при котором получено это время */
  rectifiedWithConfig?: Partial<CalculationConfig>;
  tags: string[];
  notes: string;
  lifeEvents: LifeEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface TimezoneMeta {
  ianaId: string;               // например, "Europe/Moscow"
  utcOffsetMinutes: number;     // фактическое смещение, использованное в расчёте
  isDst: boolean;
  isManualOverride: boolean;
  historicalConfidence: 'high' | 'review_recommended' | 'lmt_fallback';
  historicalNote?: string;      // например: "СССР 1981: введение летнего времени — уточните по бирке"
}
```

### 4.2. Конфигурация расчётов (`CalculationConfig`)

Никаких «магических констант» в коде: каждая функция `@jyotish/core` принимает `CalculationConfig`.

```ts
export interface CalculationConfig {
  /** 'classic_ru' (совпадает с Astro.Expert / Vedic-Horo, по умолчанию) | 'jhora_sjc' | 'custom' */
  presetId: string;
  ayanamsha:
    | 'lahiri_standard'
    | 'lahiri_true_chitrapaksha'
    | 'raman'
    | 'krishnamurti'
    | 'pushya_paksha'
    | 'fagan_bradley';
  nodeType: 'true' | 'mean';
  coordinateFrame: 'geocentric' | 'topocentric';
  sunriseMode:
    | 'upper_limb_refraction'
    | 'center_refraction'
    | 'center_no_refraction';
  polarFallback: 'lmt_6am' | 'nearest_latitude' | 'none'; // для широт > 66.5°
  houseSystem: 'whole_sign' | 'sripati' | 'equal_mid';
  charaKarakaScheme: 7 | 8;
  arudhaException: 'parashara_standard' | 'no_exception';
  dashaYearLength: 'tropical_365_2425' | 'solar_360_deg' | 'savana_360_days' | 'sidereal_365_25636';
  vargaVariants: {
    D2: 'parashara' | 'kashinatha' | 'somanatha';
    D3: 'parashara' | 'jagannatha' | 'somanatha';
    D24: 'parashara_direct' | 'even_reverse'; // известный спор по Сиддхамше для чётных знаков
    D30: 'parashara' | 'parivritti';          // классические неравные доли vs равные 1° доли
  };
  gulikaMandiRule: 'parashara_end' | 'middle_of_part' | 'start_of_part';
}

/** Целевой дефолт ('classic_ru'; совпадение 1-в-1 с Astro.Expert / Vedic-Horo НЕ подтверждено):
 *  ayanamsha: 'lahiri_standard', nodeType: 'true', coordinateFrame: 'geocentric',
 *  sunriseMode: 'upper_limb_refraction', houseSystem: 'whole_sign' (+ Шрипати в Бхава-чалит),
 *  charaKarakaScheme: 7, arudhaException: 'parashara_standard',
 *  dashaYearLength: 'tropical_365_2425', все варги по БПХШ.
 */
```

### 4.3. Интерфейс эфемерид (`EphemerisProvider`)

```ts
export interface EphemerisProvider {
  readonly id: string;
  readonly precisionArcsec: number;
  init(): Promise<void>;
  calcPlanet(jdUt: number, body: CelestialBody, config: CalculationConfig): PlanetPosition;
  calcHouses(jdUt: number, lat: number, lon: number, config: CalculationConfig): HousesResult;
  calcAyanamsha(jdUt: number, type: CalculationConfig['ayanamsha']): number;
  /** Возвращает null-поля и флаг polarCondition при полярном дне/ночи, никогда не NaN */
  calcSunRiseSet(jdUtMidnight: number, lat: number, lon: number, mode: CalculationConfig['sunriseMode']): SunRiseSet;
}
```

---

## 5. Критические краевые случаи джйотиш (обязательно в `@jyotish/core`)

1. **Полярные широты (Мурманск, Норильск, Якутия, Скандинавия):** при полярном дне/ночи Солнце не пересекает горизонт. Ядро никогда не падает в `NaN`: возвращает `polarCondition: 'polar_day' | 'polar_night'`, применяет выбранный `polarFallback` (по умолчанию как в JHora) и выводит в UI явный предупреждающий бейдж для зависимых полей (Вара, Гулика/Манди, Пранапада, Кала-бала).
2. **Астрологические сутки от восхода Солнца:** для всех рождений до момента локального восхода (например, 02:30 ночи во вторник) астрологическим днём (*Вара*, управитель дня, дневная/ночная часть для Гулики/Манди) считается **предыдущий календарный день**.
3. **Стационарность, Ганданта, Панчадха-майтри, функциональная природа и Граха-юддха:**
   - Стационарность (`S`) фиксируется при падении абсолютной скорости планеты ниже порога (разворот в ретро/директ).
   - Ганданта (стыки водных и огненных знаков/накшатр, последние/первые `3°20'`) помечается отдельным флагом.
   - **Панчадха-майтри** (5-кратные отношения планет: естественные *Найсаргика* + временные *Таткхалика* → Большой друг / Друг / Нейтрал / Враг / Большой враг) и **функциональная природа для Лагны** (*Йогакарака*, *Марака*, *Бадхакеша*) рассчитываются в базовом `ChartSnapshot` и используются инспектором, движком йог и будущей Шадбалой.
   - Планетная война (*Граха-юддха*) проверяется только для 5 тара-грах (Марс, Меркурий, Юпитер, Венера, Сатурн) при сближении `< 1°`; победитель определяется по **северной эклиптической широте** (с фиксацией дельты и широты в данных).
4. **Юлианский ↔ Григорианский календарь:** автоматическое и ручное переключение флага `SE_JUL_CAL` / `SE_GREG_CAL` для исторических карт.
5. **Специфика формата `.jhd` (Jagannatha Hora):** парсер поддерживает старые и новые ревизии файла (разное число строк), формат времени `HH.MMSS`, и корректно инвертирует знак долготы (в `.jhd` восточная долгота записывается отрицательной, например `-37.37` для Москвы).

---

## 6. Модульная архитектура `@jyotish/knowledge` и `@jyotish/rules` (строгий TypeScript)

Вместо хрупкого DSL логика детекции и структурированная база знаний строго разделены по двум изоморфным пакетам без DOM-зависимостей:
- **`@jyotish/rules`** (`packages/rules/src/detectors/d1Yogas.ts`, `chandraYogas.ts`, `d9Features.ts`) — детекция йог и связей с жёстким разделением по линзам (`D-1`, `CHANDRA`, `D-9`), расчётом модификаторов (*бханга* / *усиление*) и поддержкой терминологии (`localized` / `sanskrit`).
- **`@jyotish/knowledge`** (`packages/knowledge/src/entries/*`, `treatises.ts`, `texts/`) — типобезопасный двуязычный каталог (**156 статей** на 14.12.2026, 7 классических трактатов, шкалы достоинств, Панчадха-майтри и Родден) и встроенные санскритские тексты БПХШ (97 глав / 3 904 стиха) и «Мухурта Чинтамани» (14 глав / 488 стихов) из `sa.wikisource.org` (CC BY-SA 4.0) с автоматическим IAST, 174 + 29 пересказами и 498 рабочими переводами (главы 1–19 полностью: гл. 3 — [AI-пилот](reviews/bphs-ch3-translation-pilot.md), гл. 1–2, 4–19 — [Codex-батч после слепого ревью](reviews/bphs-codex-batch-1-review.md); остальные — ключевые строфы; `workingTranslation`, отделено от пользовательских `translations`). Лениво подгружается в браузере. **100 % встроенных ссылок разрешаются в закреплённой редакции Викитеки** (`oldid`, тест `corpus.test.ts`); это не сверка с печатными изданиями Сантханама/Шармы и не филологическая рецензия. Смешанная лицензия пакета — см. `packages/knowledge/LICENSE`.

Пример структуры метаданных (исходный концепт, реализованный в `packages/knowledge/src/entries/yogas.ts`):

```yaml
id: gajakesari_yoga
category: chandra_yoga
reliability: classical_shloka # classical_shloka | school_commentary | heuristic
detectorId: gajakesari        # ссылка на TS-функцию в detectors/gajakesari.ts
names:
  ru: "Гаджакесари-йога"
  en: "Gajakesari Yoga"
  sanskrit_iast: "Gajakesarī Yoga"
sources:
  - treatise: "BPHS"
    edition: "R. Santhanam (1984)"
    chapter: 41
    verses: "28-29"
    sanskrit_ref: "bphs_41_28"
  - treatise: "Phaladeepika"
    edition: "G.S. Kapoor / Gopesh Kumar Ojha"
    chapter: 6
    verses: "4"
summary:
  ru: "Юпитер в кендре (1, 4, 7, 10) от Луны. Классически связывается с мудростью, репутацией и устойчивым влиянием; реализация зависит от достоинства Юпитера и Луны, отсутствия сожжения и поражений."
  en: "Jupiter in a kendra (1, 4, 7, 10) from the Moon. Classically associated with wisdom, lasting reputation, and steady influence; actual strength depends on Jupiter/Moon dignity, non-combustion, and lack of affliction."
modifierLabels:
  bhanga_combust:
    ru: "Ослаблено: Юпитер сожжён Солнцем"
    en: "Weakened: Jupiter is combust"
```

---

## 7. Офлайн-геокодинг и историческая IANA `tzdata` с `backzone`

1. **Единый сжатый пакет GeoNames + индексация в IndexedDB (`@jyotish/geo`):**
   - Из открытого датасета GeoNames (РФ/СНГ от 1 000, Индия от 5 000, мир от 15 000, `alternateNamesV2` для кириллицы) собирается **один компактный сжатый файл** (`cities.json.gz` ≈ 1,1 МБ, 42 799 городов на 14.12.2026, 1 HTTP-запрос при установке PWA).
   - При первом запуске файл в фоне распаковывается Web Worker'ом и записывается в `IndexedDB` с префиксным индексом. **Ориентир (не измерялся независимо в этой ветке):** города доступны офлайн, поиск `< 5 мс`, потребление RAM `~0 МБ` (без загрузки массива в память).
2. **Онлайн-фолбэк:** при отсутствии мелкого села в локальном индексе и наличии сети — запрос к OpenStreetMap Nominatim + локальное определение IANA-таймзоны по координатам (`tz-lookup`).
3. **Собственная сборка IANA `tzdata` с `backzone`:**
   - Стандартные npm-сборки tzdb часто теряют часть исторических отличий до 1970 года. Наш билд-скрипт компилирует официальную `tzdata` с флагом **`PACKRATDATA=backzone`** (`tz-transitions.json.gz` ≈ 41 КБ на 14.12.2026), не завися от ICU браузера.
   - Встроенная таблица «зон повышенного внимания» (СССР 1919–1991, реформы РФ 2011/2014, Индия до 1947, LMT до введения поясного времени) выводит явный индикатор с возможностью ручной правки `UTC±` / `LMT`.

---

## 8. Производительность, Web Worker и память (замысел; as-built — см. врезку)

> **As-built v2.2:** интерфейс вызывает `calcFullChart` в Web Worker с debounce ~120 мс;
> `calcBasicChart` в UI не используется. `Fast/Full`-пайплайна для 60 fps и
> сканирования ректификации нет. `evaluateChartYogas` считается в основном потоке
> после динамического импорта `@jyotish/rules`. Шифрованного бэкапа нет. Задержки
> ниже не измерены и не подтверждены.

- **Замысел:** все тяжёлые вычисления — в Web Worker (WASM-эфемериды, 16 варг, даши, Аштакаварга, правила йог, сканирование ректификации). **Факт:** эфемериды, транзиты и «День» — в Worker; йоги — в основном потоке; ректификации нет.
- **Двухуровневый пересчёт (для плавных 60 fps на скруббере времени):**
  - **`Fast` (~1–3 мс):** запускается при каждом сдвиге ползунка (throttled к `requestAnimationFrame`) — пересчитывает грахи, Лагну, видимые варги и 2 верхних уровня даш;
   - **`Full` (debounce 150 мс):** запускается после остановки ползунка — догружает 5 уровней даш, все йоги, Аштакаваргу (и с v1.1 — Шадбалу). **Фактически в UI — только полный расчёт после debounce ~120 мс; `Fast` не подключён.**
- **Алгоритмическая ректификация (Уровень 2, PRO):** вместо перебора по секундам сканирует только **точки смены Лагн варг** (`D-1`, `D-9`, `D-10`, `D-60`) внутри коридора неопределённости (~80–150 окон на 2 часа → **~0.2–0.4 с** в WASM прямо на телефоне).
- **Хранение и обмен:** `IndexedDB` (`Dexie.js`) с `schemaVersion`, **открытый** JSON-бэкап, URL-шаринг карты через `#chart=...` (base64url без сервера). **Шифрованный бэкап (`AES-GCM` + `PBKDF2`) — не реализован.**

---

## 9. Спецификация SVG-движка карт и печати

Отрисовка диаграмм проектируется сразу под реальные сложные карты (стеллиумы, узкие экраны iPhone, печать):

1. **Система переключаемых слоёв и проблема стеллиума (5–7 планет в одном доме):**
   - Карта поддерживает независимые слои поверх чистой базы (`Градусы`, `Статусы R/S/^/↑↓`, `От Луны ☾`, `Чара-караки AK…DK`, `Аштакаварга SAV / BAV`, `Транзиты Гочара` со скруббером даты), включаемые в 1 клик через поповер «Слои» в шапке D-1, а также отдельный «Простой режим» (`SimpleReadingWorkspace`, ленивый чанк) для чтения карты без перегрузки инструментами астролога.
   - Для каждого из 12 полигонов Северного стиля (особенно узких треугольников 2, 3, 5, 6, 8, 9, 11, 12 домов) заранее определена **безопасная внутренняя зона (*safe bounding box*)**.
   - **Динамическая раскладка по количеству элементов в доме:**
     - `1–2` объекта → крупный шрифт + градусы (`Su 14°`);
     - `3–4` объекта → 2 колонки, средний шрифт;
     - `5+` объектов → компактная сетка без минут дуги (подробности по клику на дом или в таблице рядом).
   - На мобильном (`< 420px`) по умолчанию режим `compact` (коды планет + символы статусов); переключение на `detailed` в 1 тап.
2. **Визуальное разделение номеров знаков и градусов:**
   - Номер знака (`1`–`12`) в Северном стиле приглушён и прижат к внутреннему углу вершины; градусы всегда содержат знак `°` и табличные цифры (`tabular-nums`).
3. **Интерактивность без «паутины стрелок»:**
   - В покое карта абсолютно чистая. При наведении или клике на планету мягкой заливкой подсвечиваются дома, на которые падают её *граха-дришти* (или *раши-дришти* в режиме Джаймини), плюс аккуратный бейдж аспекта (`7`, `4`, `8`, `10`).
4. **Статусы без зависимости от цвета:**
   - `↑` экзальтация, `↓` падение, `R` ретроградность, `S` стационарность, `^` сожжение, `▫` варготтама — читаемо в светлой/тёмной теме, для дальтоников и на чёрно-белой печати.
5. **Векторная чёткость и бесплатный PDF:**
   - Чистый SVG с `vector-effect="non-scaling-stroke"` (никакого Canvas).
   - В v1.0 встроен чистый **`@media print` стиль** на 1–2 листа A4 (D-1 + D-9 + таблица грах/накшатр + Вимшоттари) — бесплатная печать и сохранение в PDF средствами браузера.

---

## 10. Готовность к будущему серверу (Server-Ready Boundaries)

> **As-built v2.2:** из «четырёх границ» реально есть `ComputeService` (локальный
> Worker) и изоморфность пакетов. `RemoteComputeAdapter`, `CloudSyncRepository`,
> `ChartRepository` и серверные подписки **не реализованы**. `EntitlementProvider`
> существует только как интерфейс + `LocalOpenEntitlementProvider` (заглушка), в
> приложении не подключён; гейтов и оплаты нет. Всё ниже про JWT/подписки — замысел.

Хотя v0.1–v1.5 работают полностью как статическое offline-first PWA без сервера, в архитектуру с первого коммита заложены **четыре чистые границы**, позволяющие в любой момент добавить лёгкий бэкенд (Node.js / Cloudflare Workers / Supabase) для проверки подписок, разблокировки PRO-фич, серверных вычислений или облачной синхронизации — **без переписывания ядра и UI**:

1. **Строгая изоморфность `@jyotish/core` и `@jyotish/rules`:**
   - В `tsconfig.json` этих пакетов **отключена библиотека `DOM`** (`"lib": ["ES2023"]`). Никаких `window`, `document`, `localStorage` или `IndexedDB`.
   - Любой расчётный модуль можно перенести из браузера на сервер (или запускать и там, и там) простым импортом пакета — например, для серверного скоринга ректификации, серверной генерации PDF или защиты алгоритмов PRO.
2. **Абстракция `ComputeService` (Local Worker ↔ Remote API):**
   - UI никогда не вызывает `swisseph.wasm` напрямую, а обращается к `ComputeService`.
   - Для открытых модулей `ComputeService` исполняет вызов в локальном Web Worker; для будущих серверных PRO-модулей (авто-ректификация, встроенный ИИ-прокси, PDF-рендер) прозрачно маршрутизирует запрос в `RemoteComputeAdapter` с проверкой подписки на сервере.
3. **`EntitlementProvider` (подписки с поддержкой офлайна):**
   ```ts
   export type FeatureKey =
     | 'core'
     | 'pro.auto_rectification'
     | 'pro.cloud_sync'
     | 'pro.pdf_reports'
     | 'pro.student_courses'
     | 'pro.ai_assistant';

   export interface EntitlementProvider {
     getTier(): 'open' | 'pro';
     hasFeature(feature: FeatureKey): boolean;
     refresh(): Promise<void>;
   }
   ```
   - На старте подключён `LocalOpenEntitlementProvider` (ноль сетевых запросов).
   - При появлении подписок сервер выдаёт короткоживущий криптографически подписанный токен прав (`JWT / Ed25519`), который кэшируется в PWA и проверяется офлайн в течение grace-периода (например, 7–14 дней), а серверные PRO-эндпоинты всегда перепроверяют подписку на бэкенде.
4. **Абстракция `ChartRepository` (`IndexedDB` → `SyncingRepository`):**
   - Все сущности (`BirthData`, заметки, события) имеют стабильные `id` (UUID), `schemaVersion` и временны́е метки `createdAt` / `updatedAt` (и мягкое удаление `deletedAt`), что позволяет позже добавить фоновую E2EE-синхронизацию между ноутбуком и телефоном без ломки локальной схемы данных.

---

## 11. Верификация точности: фактическое состояние (2.3.0)

**Контур 1 — астрономия — реализован (W1, C11) и проверен локально.** В
репозитории есть 50-кейсовый fixture `tools/verify/ephemeris-reference.json` с
нативным C-выходом (pinned Swiss Ephemeris 2.10.04, commit
`255717a309b3f14d1c7610baa1810b1d74510437`). `ephemeris-reference.test.ts` входит
в каждый `pnpm test`; допуски: аянамша/долгота/широта/асцендент ≤ 0.1″, скорость
≤ 0.001°/день, восход/закат ≤ 1 с. `node tools/verify/verify-ephemeris.mjs
--no-write` на 50 кейсах — PASS (max diff ≤ 1.2e-6″, sunrise 0 с). Нативный
прогон идёт вручную или в workflow `ephemeris-native-verify.yml`
(weekly/manual); **на GitHub он ещё не наблюдался**. Сравниваются аянамша,
долгота/широта/скорость 7 грах + истинный Раху, whole-sign Лагна/MC, восход и
закат; не сравниваются mean node, topocentric, другие системы домов, куспиды
кроме Asc/MC, а вне 1800–2399 используется Moshier-fallback вне допусков (см.
`tools/verify/README.md`). Астрономия ≠ астрологическая школа.

**Контур 2 — астрология / JHora — не реализован.** `packages/core/tests/golden/`
отсутствует; 15–20 контрольных `.jhd`-карт и эталонных таблиц JHora нет.
Reference-тесты W1 (`v22-reference.test.ts`) проверяют выбранные правила и
school-допущения (Natonnata по солнечному полудню, Drig с малефичным Меркурием,
Чара по 9-му знаку, окна Саде-Сати, Аяна через sin δ), но не являются
независимой сверкой с JHora. Никакие «100 %» и «паритет с JHora» не заявляются;
подробности — [docs/verification.md](verification.md).

**Целевой контур 2 (не подтверждён):** 15–20 контрольных `.jhd`-карт
(пограничные Лагны, ночные рождения до рассвета, реформы часовых поясов СССР,
стеллиумы, затмения) с эталонными таблицами из JHora. Сверка: 16 варг (100 %),
даши (`≤ 1 ч`, целевой `≤ 1 мин`), BAV/SAV (100 %), Джаймини и Панчанга (100 %),
а с v1.1 — Шадбала (`≤ 0.5` шаштиамши) и Нараяна-даша. Это внешний блокер, а не
текущее состояние.
