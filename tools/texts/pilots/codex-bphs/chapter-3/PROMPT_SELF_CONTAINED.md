> **Самодостаточная версия промта для веб-чата.** Если у Codex есть доступ к папке `chapter-3/`, он может читать файлы по путям из задания. Если доступа к файлам нет — используй приложения в конце этого сообщения (`STYLE_GUIDE.md` и `source.json`); результат всё равно оформи как JSON по схеме и, если можешь, запиши в `out/ch-003.json`, а если нет — верни его одним JSON-блоком в ответе (без Markdown вокруг всего ответа).

---

# Задание для Codex: независимый цельный перевод БПХШ, глава 3

Ты — переводчик-санскритолог и литературный редактор. Твоя рабочая папка:

`/Users/amchercashin/Developer/jyotis/tools/texts/pilots/codex-bphs/chapter-3/`

Работай только внутри неё. Все нужные файлы уже здесь.

Если Codex автоматически подгрузил корневой `AGENTS.md` репозитория — это правила разработки приложения, к этой задаче они не относятся. Не редактируй код, документацию или другие файлы проекта, не запускай сборку/тесты; твой единственный результат — `out/ch-003.json`.

## Входные файлы

- `source.json` — **74 стиха главы 3** «Брихат Парашара Хора Шастры»: номер, деванагари, IAST. Это твой единственный источник санскрита.
- `../STYLE_GUIDE.md` — обязательный стайлгайд (термины, имена, оформление, работа с тёмными местами).
- `validate.py` — валидатор результата.
- `out/` — сюда записывается результат.

## Жёсткие ограничения: это слепой независимый проход

- **Не читай ничего за пределами папки `codex-bphs/`.** В частности, запрещены: `tools/texts/pilots/bphs-3/whole-pass/`, `.../blind-pass-a/`, `.../blind-pass-b/`, `.../adjudication/`, `.../glossary.tsv`, `tools/texts/renderings.tsv`, `tools/texts/synopses.tsv`, `packages/knowledge/texts/`, `docs/` и любые другие готовые переводы, синопсисы и прошлые прогоны.
- **Не пользуйся веб-поиском, интернетом и внешними готовыми переводами.** Опирайся на `source.json` и собственное знание санскрита.
- Не изменяй `source.json`, `STYLE_GUIDE.md`, `validate.py`. Не создавай лишних файлов, кроме результата.

## Что нужно сделать

1. Прочитай `../STYLE_GUIDE.md` и `source.json` целиком (все 74 стиха).
2. Сделай **один цельный рабочий перевод всей главы** на русский и английский: не подстрочник, а связный литературный перевод, точный по смыслу, с единым голосом и единой терминологией. Если место тёмное, испорченное или допускает несколько чтений — не исправляй источник молча: дай наиболее допустимое чтение и отметь сомнение в `notes`/`uncertainties`.
3. Запиши результат **одним файлом** `out/ch-003.json` (UTF-8, без BOM, без Markdown-обёрток и без комментариев вне JSON):

```json
{
  "range": "1-74",
  "translator": "codex-whole",
  "verses": [
    {"number": "1", "ru": "...", "en": "...", "notes": "...", "uncertainties": []}
  ]
}
```

Требования к `out/ch-003.json`:

- ровно **74** элемента в `verses`;
- `number` — строка, ровно `"1"`…`"74"`, в порядке `source.json`;
- `ru` и `en` — непустые готовые переводы (без пометок и без Markdown);
- `notes` — строка на русском (может быть `""`), коротко о выборе/пояснении;
- `uncertainties` — список коротких строк на русском (может быть `[]`);
- сохраняй числа, отрицания, имена, эпитеты; не добавляй толкований, которых нет в тексте;
- квадратные скобки `[...]` — только для слов, добавленных для связности.

4. Проверь результат командой из рабочей папки:

```bash
python3 validate.py out/ch-003.json
```

Она должна вывести `OK: ch-003.json — 74 стихов, структура валидна.` Если есть ошибки — исправь файл и повтори проверку до `OK`.

5. В финальном ответе — только короткий отчёт: путь к файлу, число стихов, 5–10 главных спорных мест (номера + одна строка каждое) и что осталось нерешённым. **Полный текст перевода в чат не выводи.**

## Критерий готовности

`out/ch-003.json` существует, проходит `python3 validate.py out/ch-003.json` с кодом 0, содержит полный перевод всех 74 стихов, а `notes`/`uncertainties` честно отражают тёмные места.


---

# Приложение A. STYLE_GUIDE.md

# Style guide: независимый перевод БПХШ для Codex

Это общий стайлгайд для слепого прохода Codex по «Брихат Парашара Хора Шастре» (глава 3 и, при bulk-запуске, остальные главы). Он не содержит готовых переводов и не подсказывает трактовки конкретных стихов.

## 1. Что требуется

- **Два полноценных текста — русский и английский.** Не подстрочник и не межстрочник: готовый рабочий перевод, который можно читать в приложении. При этом точный: не добавляй смысл, которого нет в санскрите, и не убирай то, что в нём есть.
- **Единый голос и единая терминология** внутри главы (а при bulk-проходе — по возможности и между главами; веди собственный список терминов).
- **Сохраняй всё содержательное:** числа, отрицания, имена, эпитеты, порядок перечислений, повторы, указания на «по порядку», «без сомнения» и т. п.
- **Не добавляй астрологических толкований, выводов или примеров**, которых нет в стихе. Пояснение термина в скобках при первом употреблении допустимо; полноценный комментарий — в `notes`, не в `ru`/`en`.

## 2. Имена, эпитеты, термины

- **Имена и эпитеты** сохраняй так, как они даны в санскрите: Рави, Сурья, Арка, Бхану, Чандра, Инду, Шашин, Мангала, Бхаума, Куджа, Будха, Саумья, Гуру, Джива, Деведжья, Шукра, Бхригу, Бхаскара, Шани, Шаури, Саура, Манда, Пангу, Раху, Сварбхану, Кету, Шикхи, Пуччака и т. д.
- При **первом** появлении неочевидного эпитета можно коротко пояснить его в скобках: «Рави (Солнце)», «Бхаума (Мангала)». Дальше можно использовать тот же эпитет; не нужно каждый раз повторять пояснение.
- **Технические термины** передавай транслитерацией и держи единообразно: `graha` — граха, `kheṭa` — кхета, `rāśi` — раши, `lagna` — лагна, `nakṣatra` — накшатра, `bhacakra` — бха-чакра, `sphuṭa` — сфута (точный), `ucca` — учча (возвышение), `nīca` — нича (падение), `mūlatrikoṇa` — мулатрикона и т. п. В английском — IAST с диакритиками; в русском — кириллическая транслитерация, при первом употреблении можно дать IAST в скобках.
- **Не смешивай омонимы и омоформы.** Одно и то же слово может выступать как технический термин, имя или обычное слово; выбирай значение по контексту и, если выбор неочевиден, фиксируй его в `notes`. Не подставляй автоматически привычное значение только потому, что оно первым приходит в голову.
- Не заменяй сознательно выбранный в тексте эпитет «удобным» именем планеты, если эпитет несёт смысл; но и не перегружай текст пояснениями.

## 3. Работа с тёмными и повреждёнными местами

- Источник — электронная редакция «Викитеки»; в ней есть **испорченные/стянутые формы, тёмные сложные слова, числовые загадки и возможные лакуны**.
- **Не исправляй источник молча.** Переведи наиболее допустимое чтение; если форма ненормативна или допускает несколько разборов, отметь это в `notes` и/или `uncertainties`.
- Если нужно добавить слово, которого нет в санскрите (для связности русского/английского), ставь его в квадратные скобки `[...]` и не злоупотребляй этим.
- Если стих обрывается или синтаксис продолжается в следующем стихе, сохраняй обрыв/многоточие и продолжение; не сшивай стихи в один.
- Числа и числовые загадки передавай как в тексте; предполагаемое числовое значение можно коротко пояснить в `notes`, но не подменяй им сказанное в стихе.

## 4. Русский и английский

- Русский: полноценная литературная норма, единообразная типографика (кавычки «», тире —, ё), без канцелярита и без излишней архаики. Санскритские термины — в кириллической транслитерации; при первом употреблении можно дать IAST в скобках.
- English: natural working English, same meaning and structure as the Russian; IAST diacritics for Sanskrit terms and names. Avoid pseudo-archaic English ("thou", "verily") unless the source itself has a matching register.
- Русский и английский должны быть **эквивалентны по смыслу** (не обязательно дословно совпадать по порядку слов).
- Не оставляй в `ru`/`en` непереведённых английских/русских служебных помет, ссылок на номера других стихов и т. п. — для этого есть `notes`.

## 5. Поля результата

Для каждого стиха:

- `number` — строка, точно как в `source.json` (порядок и повторы номеров сохраняются; не перенумеровывай).
- `ru` — готовый русский перевод, одна строка/абзац без Markdown.
- `en` — готовый английский перевод.
- `notes` — строка на русском: короткое (1–3 предложения) пояснение к грамматическому/лексическому выбору, раскрытию эпитета, подразумеваемому слову или спорному месту. Может быть пустой строкой, если пояснять нечего. Не превращай `notes` в большой комментарий.
- `uncertainties` — список коротких строк на русском; пустой список `[]`, если существенных сомнений нет. Честно отмечай места, где чтение/смысл остаются неясными.

Верхний уровень одного файла:

```json
{
  "range": "1-74",
  "translator": "codex-whole",
  "verses": [
    {"number": "1", "ru": "...", "en": "...", "notes": "...", "uncertainties": []}
  ]
}
```

`range` — `"1-N"`, где N — число стихов в соответствующем `source.json`/`input`-файле (не обязательно совпадает с последним номером, если в источнике есть повторы). Для главы 3 это `"1-74"`.


---

# Приложение B. source.json (74 стиха, деванагари + IAST)

```json
{
  "schemaVersion": 1,
  "treatiseId": "bphs",
  "chapter": "3",
  "title": {
    "ru": "Природа и свойства грах",
    "en": "Nature and qualities of the grahas"
  },
  "edition": "Saṃskṛta Wikisource · CC BY-SA 4.0",
  "attribution": {
    "sanskritSource": "https://sa.wikisource.org/w/index.php?oldid=371563",
    "translationNote": {
      "ru": "Участники Викитеки на санскрите. Выделены нумерованные строфы, нормализованы пробелы и разделители. IAST получена автоматически. Краткие пояснения и заголовки подготовлены для Jyotish Workbench.",
      "en": "Sanskrit Wikisource contributors. Numbered stanzas extracted, spacing and punctuation normalized. Automated IAST. Headings and short explanations prepared for Jyotish Workbench."
    }
  },
  "note": "Source-only snapshot for an independent Codex translation pass. Existing working translations and synopses are not included; compare against them only after this blind pass is complete.",
  "verses": [
    {
      "number": "1",
      "id": "v1",
      "devanagari": "कथितं भवता प्रेम्णा ग्रहावतरणं मुने।\nतेषं गुणस्वरूपाद्यं कृपया कथ्यतां पुनः",
      "iast": "kathitaṃ bhavatā premṇā grahāvataraṇaṃ mune|\nteṣaṃ guṇasvarūpādyaṃ kṛpayā kathyatāṃ punaḥ"
    },
    {
      "number": "2",
      "id": "v2",
      "devanagari": "शृणु विप्र प्रवक्ष्यामि भग्रहाणां परिस्थितिम्।\nआकाशे यानि दृश्यन्ते ज्योतिर्बिम्बात्यनेकशः",
      "iast": "śṛṇu vipra pravakṣyāmi bhagrahāṇāṃ paristhitim|\nākāśe yāni dṛśyante jyotirbimbātyanekaśaḥ"
    },
    {
      "number": "3",
      "id": "v3",
      "devanagari": "तेषु नक्षत्रसंज्ञानि ग्रहसंज्ञानि कानिचित्।\nतानि नक्षत्रनामानि स्थिरस्थानानि यानि चै",
      "iast": "teṣu nakṣatrasaṃjñāni grahasaṃjñāni kānicit|\ntāni nakṣatranāmāni sthirasthānāni yāni cai"
    },
    {
      "number": "4",
      "id": "v4",
      "devanagari": "गच्छन्तो भानि गृह्णन्ति सततं ये तु ते ग्रहः।\nभचक्रस्य नगश्व्यंशा अश्विन्यादिसमाह्वयाः",
      "iast": "gacchanto bhāni gṛhṇanti satataṃ ye tu te grahaḥ|\nbhacakrasya nagaśvyaṃśā aśvinyādisamāhvayāḥ"
    },
    {
      "number": "5",
      "id": "v5",
      "devanagari": "तद्द्वादशविभागास्तु तुल्य मेषादिसंज्ञकाः।\nप्रसिद्धा राशयः सन्ति ग्रहास्त्वर्कादिसंज्ञकाः",
      "iast": "taddvādaśavibhāgāstu tulya meṣādisaṃjñakāḥ|\nprasiddhā rāśayaḥ santi grahāstvarkādisaṃjñakāḥ"
    },
    {
      "number": "6",
      "id": "v6",
      "devanagari": "राशीनामुदयो लग्नं तद्वशादेव जन्मिनाम्।\nग्रहयोग्वियोगाभ्यां फलं चिन्त्यं शुभाशुभम्",
      "iast": "rāśīnāmudayo lagnaṃ tadvaśādeva janminām|\ngrahayogviyogābhyāṃ phalaṃ cintyaṃ śubhāśubham"
    },
    {
      "number": "7",
      "id": "v7",
      "devanagari": "संज्ञा नक्षत्रवृन्दानां ज्ञेयाः सामान्यशास्त्रतः।\nएतच्छास्त्रानुसारेण राशिखेटफलं ब्रुवे",
      "iast": "saṃjñā nakṣatravṛndānāṃ jñeyāḥ sāmānyaśāstrataḥ|\netacchāstrānusāreṇa rāśikheṭaphalaṃ bruve"
    },
    {
      "number": "8",
      "id": "v8",
      "devanagari": "यस्मिन् काले यतः खेटा यान्ति दृग्गणितैकताम्।\nतत एव स्फुटाः कार्याः दिक्कालौ च स्फुटौ विद",
      "iast": "yasmin kāle yataḥ kheṭā yānti dṛggaṇitaikatām|\ntata eva sphuṭāḥ kāryāḥ dikkālau ca sphuṭau vida"
    },
    {
      "number": "9",
      "id": "v9",
      "devanagari": "स्वस्वदेशोद्भवैः साध्यं लग्नं राश्युदयैः स्फुटम्।\nअथादौ वच्मि खेटानां जातिरूपगुणानहम्",
      "iast": "svasvadeśodbhavaiḥ sādhyaṃ lagnaṃ rāśyudayaiḥ sphuṭam|\nathādau vacmi kheṭānāṃ jātirūpaguṇānaham"
    },
    {
      "number": "10",
      "id": "v10",
      "devanagari": "अथ खेटा रविश्चन्द्रो मङ्गलश्च बुधस्तथा।\nगुरुः शुक्रः शनी राहुः केतुश्चैते यथाक्रमम्",
      "iast": "atha kheṭā raviścandro maṅgalaśca budhastathā|\nguruḥ śukraḥ śanī rāhuḥ ketuścaite yathākramam"
    },
    {
      "number": "11",
      "id": "v11",
      "devanagari": "तत्रार्कशनिभूपुत्राः क्षीणेन्दुराहुकेतवः।\nक्रूराः शेषग्रहा सौम्याः क्रूरः क्रूरयुतो बुधः",
      "iast": "tatrārkaśanibhūputrāḥ kṣīṇendurāhuketavaḥ|\nkrūrāḥ śeṣagrahā saumyāḥ krūraḥ krūrayuto budhaḥ"
    },
    {
      "number": "12",
      "id": "v12",
      "devanagari": "सर्वात्मा च दिवानाथो मनः कुमुदबान्धवः।\nसत्त्वं कुजो बुधैः प्रोक्तो बुधो वाणीप्रदायकः",
      "iast": "sarvātmā ca divānātho manaḥ kumudabāndhavaḥ|\nsattvaṃ kujo budhaiḥ prokto budho vāṇīpradāyakaḥ"
    },
    {
      "number": "13",
      "id": "v13",
      "devanagari": "देवेज्यो ज्ञानसुखदो भृगुर्वीर्यप्रदयकः।\nऋषिभिः प्राक्तनैः प्रोक्तश्छायासूनुश्च दुःखदः",
      "iast": "devejyo jñānasukhado bhṛgurvīryapradayakaḥ|\nṛṣibhiḥ prāktanaiḥ proktaśchāyāsūnuśca duḥkhadaḥ"
    },
    {
      "number": "14",
      "id": "v14",
      "devanagari": "रविचन्द्रौ तु राजानौ नेता ज्ञेयो धरात्मजः।\nबुधो राजकुमारश्च सचिवौ गुरुभार्गवौ",
      "iast": "ravicandrau tu rājānau netā jñeyo dharātmajaḥ|\nbudho rājakumāraśca sacivau gurubhārgavau"
    },
    {
      "number": "15",
      "id": "v15",
      "devanagari": "प्रेष्यको रविपुत्रश्च सेना स्वर्भानुपुच्छकौ।\nएवं क्रमेण वै विप्र सूर्यादीन् प्रविचिन्तयेत्",
      "iast": "preṣyako raviputraśca senā svarbhānupucchakau|\nevaṃ krameṇa vai vipra sūryādīn pravicintayet"
    },
    {
      "number": "16",
      "id": "v16",
      "devanagari": "रक्तश्यामो दिवाधीशो गौरगात्रो निशाकरः।\nनात्युच्चाङ्गः कुजो रक्तो दूर्वाश्यामो बुधस्तथा",
      "iast": "raktaśyāmo divādhīśo gauragātro niśākaraḥ|\nnātyuccāṅgaḥ kujo rakto dūrvāśyāmo budhastathā"
    },
    {
      "number": "17",
      "id": "v17",
      "devanagari": "गौरगात्रो गुरुर्ज्ञेयः शुक्रः श्यावस्तथैव च।\nकृष्णदेहो रवेः पुत्रो ज्ञायते द्विजसत्तम",
      "iast": "gauragātro gururjñeyaḥ śukraḥ śyāvastathaiva ca|\nkṛṣṇadeho raveḥ putro jñāyate dvijasattama"
    },
    {
      "number": "18",
      "id": "v18",
      "devanagari": "वह्न्यम्बुशिखिजा विष्णुविढौजः शचिका द्विज।\nसूर्यादीनां खगानां च देवा ज्ञेयाः क्रमेण च",
      "iast": "vahnyambuśikhijā viṣṇuviḍhaujaḥ śacikā dvija|\nsūryādīnāṃ khagānāṃ ca devā jñeyāḥ krameṇa ca"
    },
    {
      "number": "19",
      "id": "v19",
      "devanagari": "क्लीवौ द्वौ सौम्यसौरी च युवतीन्दुभृगू द्विज।\nनराः शेषाश्च विज्ञेया भानुर्भौमो गुरुस्तथा",
      "iast": "klīvau dvau saumyasaurī ca yuvatīndubhṛgū dvija|\nnarāḥ śeṣāśca vijñeyā bhānurbhaumo gurustathā"
    },
    {
      "number": "20",
      "id": "v20",
      "devanagari": "अग्निभूमिनभस्तोयवायवः क्रमतो द्विज।\nभौमादीनां ग्रहाणां च तत्त्वानीति यथाक्रमम्",
      "iast": "agnibhūminabhastoyavāyavaḥ kramato dvija|\nbhaumādīnāṃ grahāṇāṃ ca tattvānīti yathākramam"
    },
    {
      "number": "21",
      "id": "v21",
      "devanagari": "गुरुशुक्रौ विप्रवर्णौ कुजार्कौ क्षत्रियौ द्विज।\nशशिसोम्यौ वैश्यवर्णौ शनिः शूद्रो द्विजोत्तम्",
      "iast": "guruśukrau vipravarṇau kujārkau kṣatriyau dvija|\nśaśisomyau vaiśyavarṇau śaniḥ śūdro dvijottam"
    },
    {
      "number": "22",
      "id": "v22",
      "devanagari": "जीवसूर्येन्द्रवः सत्त्वं बुधशुक्रौ रजस्तथा।\nसूर्यपुत्रभरापुत्रौ तमःप्रकृतिकौ द्विज",
      "iast": "jīvasūryendravaḥ sattvaṃ budhaśukrau rajastathā|\nsūryaputrabharāputrau tamaḥprakṛtikau dvija"
    },
    {
      "number": "23",
      "id": "v23",
      "devanagari": "मधुपिङ्गलदृक्सूर्यश्चतुरस्रः शुचिर्द्विज।\nपित्तप्रकृतिको धीमान् पुमानल्पकचो द्विज",
      "iast": "madhupiṅgaladṛksūryaścaturasraḥ śucirdvija|\npittaprakṛtiko dhīmān pumānalpakaco dvija"
    },
    {
      "number": "24",
      "id": "v24",
      "devanagari": "बहुवातकफः प्राज्ञश्चन्द्रो वृत्ततनुर्द्विज।\nशुभदृङ्मधुवाक्यश्च चञ्चलो मदनातुरः",
      "iast": "bahuvātakaphaḥ prājñaścandro vṛttatanurdvija|\nśubhadṛṅmadhuvākyaśca cañcalo madanāturaḥ"
    },
    {
      "number": "25",
      "id": "v25",
      "devanagari": "क्रूरो रक्तेक्षणो भौमश्चपलोदारमूर्तिकः।\nपित्तप्रकृतिकः क्रोधी कृशमध्यतनुर्द्विज",
      "iast": "krūro raktekṣaṇo bhaumaścapalodāramūrtikaḥ|\npittaprakṛtikaḥ krodhī kṛśamadhyatanurdvija"
    },
    {
      "number": "26",
      "id": "v26",
      "devanagari": "वपुःश्रेष्ठः श्लिष्टवाक्च ह्यतिहास्यरुचिर्बुधः।\nपित्तवान् कफवान् विप्र मारुतप्रकृतिस्तथा",
      "iast": "vapuḥśreṣṭhaḥ śliṣṭavākca hyatihāsyarucirbudhaḥ|\npittavān kaphavān vipra mārutaprakṛtistathā"
    },
    {
      "number": "27",
      "id": "v27",
      "devanagari": "बृहद्गात्रो गुरुश्चैव पिङ्गलो मूर्द्धजेक्षणे।\nकफप्रकृतिको धीमान् सर्वशास्त्रविशारदः",
      "iast": "bṛhadgātro guruścaiva piṅgalo mūrddhajekṣaṇe|\nkaphaprakṛtiko dhīmān sarvaśāstraviśāradaḥ"
    },
    {
      "number": "28",
      "id": "v28",
      "devanagari": "सुखि कान्तवपु श्रेष्ठः सुलोचनो भृगोः सुतः।\nकाव्यकर्ता कफाधिक्योऽनिलात्मा वक्रमूर्धजः",
      "iast": "sukhi kāntavapu śreṣṭhaḥ sulocano bhṛgoḥ sutaḥ|\nkāvyakartā kaphādhikyo'nilātmā vakramūrdhajaḥ"
    },
    {
      "number": "29",
      "id": "v29",
      "devanagari": "कृश्दीर्घतनुः शौरिः पिङ्गदृष्ट्यनिलात्मकः।\nस्थूलदन्तोऽलसः पंगुः खररोमकचो द्विज",
      "iast": "kṛśdīrghatanuḥ śauriḥ piṅgadṛṣṭyanilātmakaḥ|\nsthūladanto'lasaḥ paṃguḥ khararomakaco dvija"
    },
    {
      "number": "30",
      "id": "v30",
      "devanagari": "धूम्राकारो नीलतनुर्वनस्थोऽपि भयंकरः।\nवातप्रकृतिको धीमान् स्वर्भानुस्तत्समः शिखी",
      "iast": "dhūmrākāro nīlatanurvanastho'pi bhayaṃkaraḥ|\nvātaprakṛtiko dhīmān svarbhānustatsamaḥ śikhī"
    },
    {
      "number": "31",
      "id": "v31",
      "devanagari": "अस्थि रक्तस्तथा मज्जा त्वग् वसा वीर्यमेव च।\nस्नायुरेषामधीशाश्च क्रमात् सूर्यादयो द्विज",
      "iast": "asthi raktastathā majjā tvag vasā vīryameva ca|\nsnāyureṣāmadhīśāśca kramāt sūryādayo dvija"
    },
    {
      "number": "32",
      "id": "v32",
      "devanagari": "देवालयजलं वह्निक्रीडादीनां तथैव च।\nकोशशय्योत्कराणां तु नाथां सूर्यादयः क्रमात्",
      "iast": "devālayajalaṃ vahnikrīḍādīnāṃ tathaiva ca|\nkośaśayyotkarāṇāṃ tu nāthāṃ sūryādayaḥ kramāt"
    },
    {
      "number": "33",
      "id": "v33",
      "devanagari": "अयनक्षणवारर्तुमासपक्षसमा द्विज।\nसूर्यादीनां क्रमाज्ज्ञेया निर्विशंकं द्विजोत्तम",
      "iast": "ayanakṣaṇavārartumāsapakṣasamā dvija|\nsūryādīnāṃ kramājjñeyā nirviśaṃkaṃ dvijottama"
    },
    {
      "number": "34",
      "id": "v34",
      "devanagari": "कटुक्षारतिक्तमिश्रमधुराम्लकषायकाः।\nक्रमेण सर्वे विज्ञेयाः सूर्यादीनां रसा इति",
      "iast": "kaṭukṣāratiktamiśramadhurāmlakaṣāyakāḥ|\nkrameṇa sarve vijñeyāḥ sūryādīnāṃ rasā iti"
    },
    {
      "number": "35",
      "id": "v35",
      "devanagari": "बुधेज्यौ बलिनौ पूर्वे रविभौमौ च दक्षिणे।\nपश्चिमे सूर्यपुत्रश्च सितचन्द्रौ तथोत्तरे",
      "iast": "budhejyau balinau pūrve ravibhaumau ca dakṣiṇe|\npaścime sūryaputraśca sitacandrau tathottare"
    },
    {
      "number": "36",
      "id": "v36",
      "devanagari": "निशायां बलिनश्चन्द्रकुजसौरा भवन्ति हि।\nसर्वदा ज्ञो बली ज्ञेयो दिने शेषा द्विजोत्तम",
      "iast": "niśāyāṃ balinaścandrakujasaurā bhavanti hi|\nsarvadā jño balī jñeyo dine śeṣā dvijottama"
    },
    {
      "number": "37",
      "id": "v37",
      "devanagari": "कृष्णे च बलिनः क्रूराः सौम्या वीर्ययुताः सिते।\nसौम्यायने सौम्यखेटो बली याम्यायनेऽपरः",
      "iast": "kṛṣṇe ca balinaḥ krūrāḥ saumyā vīryayutāḥ site|\nsaumyāyane saumyakheṭo balī yāmyāyane'paraḥ"
    },
    {
      "number": "38",
      "id": "v38",
      "devanagari": "वर्षमासाहहोराणां पतयो बलिनस्तथा।\nशमंबुगुशुचंराद्या वृद्धितो वीर्यवत्तरः",
      "iast": "varṣamāsāhahorāṇāṃ patayo balinastathā|\nśamaṃbuguśucaṃrādyā vṛddhito vīryavattaraḥ"
    },
    {
      "number": "39",
      "id": "v39",
      "devanagari": "सूर्ये जनयति स्थूलान् दुर्भगान् सूर्यपुत्रकः।\nक्षीरोपेतांस्तथा चन्द्रः कटुकाद्यान् धरासुतः",
      "iast": "sūrye janayati sthūlān durbhagān sūryaputrakaḥ|\nkṣīropetāṃstathā candraḥ kaṭukādyān dharāsutaḥ"
    },
    {
      "number": "40",
      "id": "v40",
      "devanagari": "पुष्पवृक्षं भृगोः पुत्रे गुरुज्ञौ सफलाफलौ।\nनीरसान् सूर्यपुत्रश्च एवं ज्ञेयाः खगा द्विज",
      "iast": "puṣpavṛkṣaṃ bhṛgoḥ putre gurujñau saphalāphalau|\nnīrasān sūryaputraśca evaṃ jñeyāḥ khagā dvija"
    },
    {
      "number": "41",
      "id": "v41",
      "devanagari": "राहुश्चाण्डालजातिश्च केतुर्जात्यन्तरस्तथा।\nशिखिस्वर्भानुमन्दानां वल्मीकः स्थानमुच्यते",
      "iast": "rāhuścāṇḍālajātiśca keturjātyantarastathā|\nśikhisvarbhānumandānāṃ valmīkaḥ sthānamucyate"
    },
    {
      "number": "42",
      "id": "v42",
      "devanagari": "चित्रकन्था फनीन्द्रस्य केतुश्छिद्रयुतो द्विज।\nसीसं रहोर्नीलमणिः केतोर्ज्ञेयो द्विजोत्तम",
      "iast": "citrakanthā phanīndrasya ketuśchidrayuto dvija|\nsīsaṃ rahornīlamaṇiḥ ketorjñeyo dvijottama"
    },
    {
      "number": "43",
      "id": "v43",
      "devanagari": "गुरोः पीताम्बरं विप्र भृगोः क्षौमं तथैव च।\nरक्तक्षौमं भास्करस्य इन्दोः क्षौमं सितं द्विज",
      "iast": "guroḥ pītāmbaraṃ vipra bhṛgoḥ kṣaumaṃ tathaiva ca|\nraktakṣaumaṃ bhāskarasya indoḥ kṣaumaṃ sitaṃ dvija"
    },
    {
      "number": "44",
      "id": "v44",
      "devanagari": "बुधस्य कृष्णक्षौमं तु रक्तवस्त्रं कुजस्य च।\nवस्त्रं चित्रं शनेर्विप्र पट्तवस्त्रं तथैव च",
      "iast": "budhasya kṛṣṇakṣaumaṃ tu raktavastraṃ kujasya ca|\nvastraṃ citraṃ śanervipra paṭtavastraṃ tathaiva ca"
    },
    {
      "number": "45",
      "id": "v45",
      "devanagari": "भृगोरृतुर्वसन्तश्च कुजभान्वोश्च ग्रीष्मकः।\nचन्द्रस्य वर्षा विज्ञेया शरच्चैव तथा विदः",
      "iast": "bhṛgorṛturvasantaśca kujabhānvośca grīṣmakaḥ|\ncandrasya varṣā vijñeyā śaraccaiva tathā vidaḥ"
    },
    {
      "number": "46",
      "id": "v46",
      "devanagari": "हेमन्तोऽपि गुरोर्ज्ञेयः शनेस्तु शिशिरो द्विज।\nअष्टौ मासाश्च स्वर्भानोः केतोर्मासत्रयं द्विज",
      "iast": "hemanto'pi gurorjñeyaḥ śanestu śiśiro dvija|\naṣṭau māsāśca svarbhānoḥ ketormāsatrayaṃ dvija"
    },
    {
      "number": "47",
      "id": "v47",
      "devanagari": "राह्वारपंगुचन्द्रश्च विज्ञेया धातुखेचराः।\nमूलग्रहौ सूर्यशुक्रौ अपरा जीवसंज्ञकाः",
      "iast": "rāhvārapaṃgucandraśca vijñeyā dhātukhecarāḥ|\nmūlagrahau sūryaśukrau aparā jīvasaṃjñakāḥ"
    },
    {
      "number": "48",
      "id": "v48",
      "devanagari": "ग्रहेषु मन्दो वृद्धोऽस्ति आयुर्वृद्धिप्रदायकः।\nनैसर्गिके बहुसमान् ददाति द्विजसत्तम",
      "iast": "graheṣu mando vṛddho'sti āyurvṛddhipradāyakaḥ|\nnaisargike bahusamān dadāti dvijasattama"
    },
    {
      "number": "49",
      "id": "v49",
      "devanagari": "मेषो वृषो मृगः कन्या कर्को मीनस्तथा तुला।\nसूर्यादीनां क्रमादेते कथिता उच्चराश्यः",
      "iast": "meṣo vṛṣo mṛgaḥ kanyā karko mīnastathā tulā|\nsūryādīnāṃ kramādete kathitā uccarāśyaḥ"
    },
    {
      "number": "50",
      "id": "v50",
      "devanagari": "भागा दश त्रयोऽष्टाश्व्यस्तिथ्योऽक्षा भमिता नखाः।\nउच्चात् सप्तमभं नीचं तैरेवांशैः प्रकीर्तितम्",
      "iast": "bhāgā daśa trayo'ṣṭāśvyastithyo'kṣā bhamitā nakhāḥ|\nuccāt saptamabhaṃ nīcaṃ tairevāṃśaiḥ prakīrtitam"
    },
    {
      "number": "51",
      "id": "v51",
      "devanagari": "रवेः सिंहे नखांशाश्च त्रिकोणमपरे स्वभम्।\nउच्चमिन्दोर्वृषे त्र्यंशास्त्रिकोणमपरेंऽशकाः",
      "iast": "raveḥ siṃhe nakhāṃśāśca trikoṇamapare svabham|\nuccamindorvṛṣe tryaṃśāstrikoṇamapareṃ'śakāḥ"
    },
    {
      "number": "52",
      "id": "v52",
      "devanagari": "मेषेऽर्कांशास्तु भौमस्य त्रिकोणमपरे स्वभम्।\nउच्चं बुधस्य कन्यायामुक्तं पञ्चदशांशकाः",
      "iast": "meṣe'rkāṃśāstu bhaumasya trikoṇamapare svabham|\nuccaṃ budhasya kanyāyāmuktaṃ pañcadaśāṃśakāḥ"
    },
    {
      "number": "53",
      "id": "v53",
      "devanagari": "ततः पञ्चांशकाः प्रोक्तं त्रिकोणमपरे स्वभम्।\nचापे दशांशा जीवस्य त्रिकोणमपरे स्वभम्",
      "iast": "tataḥ pañcāṃśakāḥ proktaṃ trikoṇamapare svabham|\ncāpe daśāṃśā jīvasya trikoṇamapare svabham"
    },
    {
      "number": "54",
      "id": "v54",
      "devanagari": "तुले शुक्रस्य तिथ्यंशास्त्रिकोणमपरे स्वभम्।\nशनेः कुम्भे नखांशाश्च त्रिकोणमपरे स्वभम्",
      "iast": "tule śukrasya tithyaṃśāstrikoṇamapare svabham|\nśaneḥ kumbhe nakhāṃśāśca trikoṇamapare svabham"
    },
    {
      "number": "55",
      "id": "v55",
      "devanagari": "त्रिकोणात् स्वात्सुखस्वाऽन्त्यधीधर्मायुःस्वतुङ्गपाः।\nसुहृदो रिपवश्वान्वे समाश्चोभयलक्षणाः",
      "iast": "trikoṇāt svātsukhasvā'ntyadhīdharmāyuḥsvatuṅgapāḥ|\nsuhṛdo ripavaśvānve samāścobhayalakṣaṇāḥ"
    },
    {
      "number": "56",
      "id": "v56",
      "devanagari": "दशवन्ध्वायसहजस्वान्त्यस्थास्तु परस्परम्।\nतत्काले मित्रतां यान्ति रिपवोऽन्यत्र संस्थिताः",
      "iast": "daśavandhvāyasahajasvāntyasthāstu parasparam|\ntatkāle mitratāṃ yānti ripavo'nyatra saṃsthitāḥ"
    },
    {
      "number": "57",
      "id": "v57",
      "devanagari": "तत्काले च निसर्गे च मित्रं चेदधिमित्रकम्।\nमित्रं मित्रसमत्वे तु शत्रुः शत्रुसमत्वके",
      "iast": "tatkāle ca nisarge ca mitraṃ cedadhimitrakam|\nmitraṃ mitrasamatve tu śatruḥ śatrusamatvake"
    },
    {
      "number": "58",
      "id": "v58",
      "devanagari": "समो मित्ररिपुत्वे तु शत्रुत्वे त्वधिशत्रुता।\nएवं विविच्य दैवज्ञो जातकस्य फलं वदेत्",
      "iast": "samo mitrariputve tu śatrutve tvadhiśatrutā|\nevaṃ vivicya daivajño jātakasya phalaṃ vadet"
    },
    {
      "number": "59",
      "id": "v59",
      "devanagari": "स्वोच्चे शुभं फलं पूर्ण त्रिकोणे पादवर्जितम्।\nस्वर्क्षेऽर्धं मित्रगेहे तु पादमात्रं प्रकीर्तितम्",
      "iast": "svocce śubhaṃ phalaṃ pūrṇa trikoṇe pādavarjitam|\nsvarkṣe'rdhaṃ mitragehe tu pādamātraṃ prakīrtitam"
    },
    {
      "number": "60",
      "id": "v60",
      "devanagari": "पादार्धं समभे प्रोक्तं शून्यं नीचास्तशत्रुभे।\nतद्वद्दुष्टफलं ब्रूयाद् व्यत्ययेन विचक्षणः",
      "iast": "pādārdhaṃ samabhe proktaṃ śūnyaṃ nīcāstaśatrubhe|\ntadvadduṣṭaphalaṃ brūyād vyatyayena vicakṣaṇaḥ"
    },
    {
      "number": "61",
      "id": "v61",
      "devanagari": "त्र्यंशाढ्यविश्वभागैश्च चतुर्भैः सहितो रविः।\nधूमो नाम महादोषः सर्वकर्मविनाशकः",
      "iast": "tryaṃśāḍhyaviśvabhāgaiśca caturbhaiḥ sahito raviḥ|\ndhūmo nāma mahādoṣaḥ sarvakarmavināśakaḥ"
    },
    {
      "number": "62",
      "id": "v62",
      "devanagari": "धूमो मण्डलतः शुद्धो व्यतीपातोऽत्र दोषदः।\nसषद्भोऽत्र व्यतीपातः परिवेषोऽतिदोषकृत्",
      "iast": "dhūmo maṇḍalataḥ śuddho vyatīpāto'tra doṣadaḥ|\nsaṣadbho'tra vyatīpātaḥ pariveṣo'tidoṣakṛt"
    },
    {
      "number": "63",
      "id": "v63",
      "devanagari": "परिवेषश्च्युतश्चक्रादिन्द्रचापस्तु दोषदः।\nवित्र्यंशास्यष्टिभागाध्यश्चापः केतुखगोऽशुभः",
      "iast": "pariveṣaścyutaścakrādindracāpastu doṣadaḥ|\nvitryaṃśāsyaṣṭibhāgādhyaścāpaḥ ketukhago'śubhaḥ"
    },
    {
      "number": "64",
      "id": "v64",
      "devanagari": "एकराशियुतः केतुः सूर्यतुल्यः प्रजायते।\nअप्रकाशग्रहाश्चैते पापा दोषप्रदाः स्मृताः",
      "iast": "ekarāśiyutaḥ ketuḥ sūryatulyaḥ prajāyate|\naprakāśagrahāścaite pāpā doṣapradāḥ smṛtāḥ"
    },
    {
      "number": "65",
      "id": "v65",
      "devanagari": "सूर्येन्दुलग्नगेष्वेषु वंशायुर्ज्ञाननाशनम्।\nइति धूमादिदोषाणां स्थितिः पद्मासनोदिता",
      "iast": "sūryendulagnageṣveṣu vaṃśāyurjñānanāśanam|\niti dhūmādidoṣāṇāṃ sthitiḥ padmāsanoditā"
    },
    {
      "number": "66",
      "id": "v66",
      "devanagari": "रविवारादिशन्यन्तं गुलिकादि निरूप्यते।\nदिवसानष्टधा भक्त्वा वारेशाद् गणेयत् क्रमात्",
      "iast": "ravivārādiśanyantaṃ gulikādi nirūpyate|\ndivasānaṣṭadhā bhaktvā vāreśād gaṇeyat kramāt"
    },
    {
      "number": "67",
      "id": "v67",
      "devanagari": "अष्ट्मोंऽशो निरीशः स्याच्छन्यंशो गुलिकःस्मृतः।\nरात्रिमप्यष्टधा कृत्वा वारेशात् पञ्चमादितः",
      "iast": "aṣṭmoṃ'śo nirīśaḥ syācchanyaṃśo gulikaḥsmṛtaḥ|\nrātrimapyaṣṭadhā kṛtvā vāreśāt pañcamāditaḥ"
    },
    {
      "number": "68",
      "id": "v68",
      "devanagari": "गणयेदष्टमः खण्डो निष्यतिः परिकीर्तितः।\nश्न्यंशो गुलिकः प्रोक्तो रव्यंशः कालसंज्ञकः",
      "iast": "gaṇayedaṣṭamaḥ khaṇḍo niṣyatiḥ parikīrtitaḥ|\nśnyaṃśo gulikaḥ prokto ravyaṃśaḥ kālasaṃjñakaḥ"
    },
    {
      "number": "69",
      "id": "v69",
      "devanagari": "भौमांशो मृत्युरादिष्टो गुर्वंशो यमघण्ट्कः।\nसोम्यांशोऽर्धप्रहरकः स्वस्वदेशोद्भवः स्फुटः",
      "iast": "bhaumāṃśo mṛtyurādiṣṭo gurvaṃśo yamaghaṇṭkaḥ|\nsomyāṃśo'rdhapraharakaḥ svasvadeśodbhavaḥ sphuṭaḥ"
    },
    {
      "number": "70",
      "id": "v70",
      "devanagari": "गुलिकेष्टवशाल्लग्नं स्फुटं यत् स्वस्वदेशजम्।\nगुलिकं प्रोच्यते तस्माज्जातकस्य फलं वदेत्",
      "iast": "gulikeṣṭavaśāllagnaṃ sphuṭaṃ yat svasvadeśajam|\ngulikaṃ procyate tasmājjātakasya phalaṃ vadet"
    },
    {
      "number": "71",
      "id": "v71",
      "devanagari": "भांशपादसमैः प्राणैश्चराद्यर्कत्रिकोणभात्।\nउदयादिष्टकालान्तं यद्भं प्राणपदं हि तत्",
      "iast": "bhāṃśapādasamaiḥ prāṇaiścarādyarkatrikoṇabhāt|\nudayādiṣṭakālāntaṃ yadbhaṃ prāṇapadaṃ hi tat"
    },
    {
      "number": "72",
      "id": "v72",
      "devanagari": "स्वेष्टकालं पलीकृत्य तिथ्याप्तं भादिकं च यत्।\nचरागद्विभसंस्थेऽर्के भनौ युङ् नवमे सुते",
      "iast": "sveṣṭakālaṃ palīkṛtya tithyāptaṃ bhādikaṃ ca yat|\ncarāgadvibhasaṃsthe'rke bhanau yuṅ navame sute"
    },
    {
      "number": "73",
      "id": "v73",
      "devanagari": "स्फुटं प्राणपदाख्यं तल्लग्नं ज्ञेयं द्विजोत्तम।\nलग्नाद् द्विकोणे तुर्ये च राज्ये प्राणपदं तदा",
      "iast": "sphuṭaṃ prāṇapadākhyaṃ tallagnaṃ jñeyaṃ dvijottama|\nlagnād dvikoṇe turye ca rājye prāṇapadaṃ tadā"
    },
    {
      "number": "74",
      "id": "v74",
      "devanagari": "शुभं जन्म विजानीयात्तथैवैकादशेऽपि च।\nअन्यस्थाने स्थितं चेत् स्यात् तदा जन्माशुभं वदेत्",
      "iast": "śubhaṃ janma vijānīyāttathaivaikādaśe'pi ca|\nanyasthāne sthitaṃ cet syāt tadā janmāśubhaṃ vadet"
    }
  ]
}
```
