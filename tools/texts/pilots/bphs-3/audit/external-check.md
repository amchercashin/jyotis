# БПХШ 3 — внешняя сверка спорных мест

**Задача:** task-19 · **дата:** 2026-12-14 · **область:** стихи 18, 38, 55, 61–64, 71–74 (+ контрольный 3.50).
`adjudication/final.json` не изменялся; ниже — только внешние свидетельства, короткие цитаты и их оценка.

**Оговорка.** Это не критическое издание: рукописных разночтений я не искал. Печатные переводы (S, G, P) независимы как публикации, но, вероятно, восходят к одной традиции/рецензии. Онлайн-переводы (ELS, VP, VD) — современные, местами явно машинные или любительские; их следует проверять, а не принимать за истину. Цитаты даны короткими фрагментами как свидетельство; полные чужие переводы в проект не переносились.

## Источники и надёжность

**Печатные переводы — высокая для традиционного чтения (но не критическое издание):**

- **S** — R. Santhanam, *Brihat Parasara Hora Sastra*, Vol. 1 (Ranjan Publications), англ. перевод с комментарием: [Archive.org](https://archive.org/details/BPHSEnglish), [полный текст](https://archive.org/stream/BPHSEnglish/BPHS%20-%201%20RSanthanam_djvu.txt); копия: [archive.org/details/brihatparasarahorashastrabyr.santhanam](https://archive.org/details/brihatparasarahorashastrabyr.santhanam).
- **G** — Girish Chand Sharma, *Brihat Parasara Hora Sastra*, Vol. 1 (Sagar Publications), англ. перевод с комментарием: [Archive.org](https://archive.org/details/brihatparasarahorasastrawithenglishtranslationgirishchandsharmavolume1_547_G). Номера страниц — книжные (скан распознан OCR, сверено по изображению страницы).
- **P** — *Brihat Parashar Hora Shastram* с хинди-комментарием Падмы Набхи Шармы: [Archive.org](https://archive.org/details/sanskrit-hindi-sahitya-27), [текст](https://archive.org/stream/sanskrit-hindi-sahitya-27/Brihat%20Parashar%20Hora%20Shastram%20-%20Padma%20Nabha%20Sharma_djvu.txt). Нумерация рецензии сдвинута (18→19, 38→39, 55→56, 61–64→66–69, 71–74→76–79); ищем по цитатам.
- **Sjt** — перевод Пандита Ситарама Джхи, цитируемый по: Abhishekha, «A Look into Pranapada Lagna. Part 2» ([kupdf](https://kupdf.net/download/alookintopranapadalagnapart2color_59971aefdc0d60b85b300d19_pdf), [Scribd](https://www.scribd.com/document/365518525/ALookIntoPranapadaLagnaPart2BW)); вторичная цитата — средняя надёжность.
- **FJA** — учебный санскритский комментарий Rashtriya Sanskrit Sansthan, FJA-II-02 ([PDF](https://sanskrit.nic.in/msp/upload/digitized_slm_pdf/Acharya/2nd_year/FJA_II_02_Path_1_5.pdf)); средняя–высокая.

**Онлайн-переводы и пересказы — низкая–средняя (возможна генерация):**

- **ELS** — [enjoylearningsanskrit.com, BPHS 3](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/) (пословные значения + морфология). Есть явные ошибки: 3.50 «nine» вместо 27 у Венеры; 3.63 «subtracted by 180 degrees»; см. ниже.
- **VP** — [vedicpupil.in, BPHS 3](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3); сайт сам предупреждает: «Written by VedicPupil from the Sanskrit alone. It can be wrong». Местами честно помечает неясности (3.71).
- **VD** — [Vlad Das, русский перевод гл. 3](https://www.vladdas.com/istochniki/bphs/3), с пословным разбором; современный любительский перевод.
- **AY** — Renay Oshop, «Ten O'Clock at Röcken» (AyurAstro, 2026), [статья](https://ayurastro.com/writings/ten-oclock-at-rocken-the-birth-hour-of-friedrich-nietzsche.html); обсуждает 3.71–74 и прямо выбирает трактовку `dvikoṇa`.

**Словари:** Monier-Williams/Apte через [Wisdomlib](https://www.wisdomlib.org/definition/visva): [viśva](https://www.wisdomlib.org/definition/visva) — «name of the number thirteen»; [aṣṭi](https://www.wisdomlib.org/definition/ashti) — «the number sixteen»; [tithi](https://www.wisdomlib.org/definition/tithi) — «the number 15»; [dvija](https://www.wisdomlib.org/definition/dvija) — twice-born / Brāhman / bird / tooth; [viḍaujas](https://www.wisdomlib.org/definition/vidaujas) — Indra; [dvikoṇa](https://www.wisdomlib.org/definition/dvikona) — только «2-cornered».

**Не считать независимыми голосами:** [siva.sh](https://www.siva.sh/brihat-parashara-hora-shastra/3/18) дословно воспроизводит перевод S (те же формулировки и опечатки); [varahamihira.blogspot.com](http://varahamihira.blogspot.com/2008/02/planetary-relationships.html) — тот же текст 3.55, что у S; датасет [JDhruv14/Brihat_Parashara_Hora_Shastra](https://huggingface.co/datasets/JDhruv14/Brihat_Parashara_Hora_Shastra) дословно совпадает с ELS (3.71–72).

## Сводка

| Ст. | Чтение `final` (кратко) | Внешние свидетели | Вердикт |
|---|---|---|---|
| 18 | 7 богов; `dvija` = Брахма, не звательное | S, G, P — 7 с Брахмой; ELS, VP, VD — 6, `dvija` = «о брахман» | **подтверждает** (печатные); онлайн противоречат |
| 38 | Śani → Maṅgala → Budha → Guru → Śukra → Candra → Ravi; по возрастанию | S, G, P, ELS, VP; VD расходится | **подтверждает** |
| 55 | 4, 2, 12, 5, 9, 8 от мулатриконы + экзальтация; прочие враги; оба признака — нейтральны | S, G, P, VD; ELS (+1-й дом), VP (дубль 2-го) | **подтверждает по существу** |
| 61 | Солнце + 4 знака + 13°20′ = Дхума (133°20′) | S, G, P, VP, VD, ELS; `viśva` = 13 | **подтверждает** |
| 62 | 360° − Дхума = Вьятипата; +6 знаков = Паривеша | S, G, P, VP, VD, ELS | **подтверждает** |
| 63 | 360° − Паривеша = Индрачапа; +16°40′ = Упакету | S, G, P, VP, VD; ELS ошибается | **подтверждает** |
| 64 | Кету + 1 знак (30°) = Солнце | S, G, P, VD; VP — «в одном знаке [с Солнцем]»; ELS неясно | **подтверждает** (арифметика) |
| 71 | праны = пады бхамши; от знака-триконы Солнца; до конца ишта-калы | все — общий смысл; единица `bhāṃśapāda` не установлена | **неясно** (осторожность `final` оправдана) |
| 72 | палы; «через титхи»; к Солнцу / 9-му / 5-му (движ./неподв./двойн.) | S, G, P, VP, VD; деление на 15; AY путает 9/5 | **подтверждает**, с уточнением про 15 |
| 73 | `dvikoṇa` = 5 и 9; 4; 10; (11 в 74) | ELS, VP, AY — без 2-го; S, G, P, Sjt, VD — с 2-м | **неясно / расхождение** |
| 74 | 11-й благоприятен; прочие — нет | все; зависит от списка 73 | **подтверждает** |

## 3.18 — боги грах

**(a) `final`:** семь богов по порядку: Вахни/Агни, Амбу, Шикхиджа/Сканда, Вишну, Видхауджас/Индра, Шачика, Двиджа = Брахма; `dvija` — имя Брахмы (божества Шани), а не звательное обращение.

**(b) Внешние источники:**
- **S** (с. 28–29): «Fire (Agni), Water (Varuna), Subrahmanya …, Maha Vishnu, Indra, Sachi Devi … and Brahma are the presiding deities of the 7 planets in their order» — [текст](https://archive.org/stream/BPHSEnglish/BPHS%20-%201%20RSanthanam_djvu.txt).
- **G**, с. 21: «Fire (Agni), Water (Varuna), Kartikeya …, Vishnu, Indra, Shachi … and Brahma … seven planets respectively» — [скан](https://archive.org/details/brihatparasarahorasastrawithenglishtranslationgirishchandsharmavolume1_547_G).
- **P** (хинди): «अग्नि, जल, … कार्तिकेय, विष्णु, इन्द्र, इन्द्राणी और ब्रह्मा—… सात ग्रहों के … देवता हैं» — [текст](https://archive.org/stream/sanskrit-hindi-sahitya-27/Brihat%20Parashar%20Hora%20Shastram%20-%20Padma%20Nabha%20Sharma_djvu.txt).
- **ELS 18** ([ссылка](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-18/)): «O Brahmin, Agni (fire), Varuṇa (water), Skanda …, Viṣṇu, Indra …, and Śacī» — шесть; `dvija` в морфологии — «Vocative … O Brahmin».
- **VP 18** ([ссылка](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-18)): «Fire, water, the fire-born one [Skanda], Vishnu, Indra (Vidhaujas), and Shachika [Shachi]» — шесть, Брахмы нет.
- **VD** ([ссылка](https://www.vladdas.com/istochniki/bphs/3)): «Агни, Варуна [воды], Субраманья, Вишну, Индра и Шачи»; `dvija` — «о брахман».
- Словарь: `viḍaujas` = Indra (MW/Apte) — [Wisdomlib](https://www.wisdomlib.org/definition/vidaujas). У `dvija` основные значения в MW/Apte — «twice-born, Brāhman, bird, tooth»; «Brahmā» не первичное значение, т. е. чтение «Брахма» опирается на контекст и традицию, а не на словарь.

**(c) Вердикт: подтверждает `final`.** Три печатных перевода дают ровно семь богов с Брахмой; чтение `dvija` как звательного (ELS, VP, VD) оставляет Шани без бога. Похоже на общую ошибку/упрощение онлайн-переводов, а не на независимую традицию.

**(d) Надёжность:** S, G, P — высокая для традиционного чтения; ELS, VP, VD — низкая–средняя.

## 3.38 — владыки года, месяца, дня и хоры

**(a) `final`:** вторая строка (`śamaṃbuguśucaṃrā…`) развёрнута как Шани → Мангала → Будха → Гуру → Шукра → Чандра → Рави; каждый следующий сильнее «по возрастанию» (`vṛddhitaḥ`).

**(b) Внешние источники:**
- **S**: «…stronger than the other in ascending order. Again stronger than the other in the ascending are: Saturn, Mars, Mercury, Jupiter, Venus, the Moon and the Sun» — [текст](https://archive.org/stream/BPHSEnglish/BPHS%20-%201%20RSanthanam_djvu.txt).
- **G**, с. 34: «Again Saturn, Mars, Mercury, Jupiter, Venus, the Moon and the Sun are also stronger than the other in the ascending order» — [скан](https://archive.org/details/brihatparasarahorasastrawithenglishtranslationgirishchandsharmavolume1_547_G).
- **P** (хинди): «शनि, भौम, बुध, गुरु, शुक्र, चन्द्र और सूर्य भी उत्तरोत्तर बली होते हैं».
- **ELS 38** ([ссылка](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-38/)): разворачивает `śani, maṅgala, budha, guru, śukra, candra, ravi`; **VP 38** ([ссылка](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-38)): «[The planets denoted by the syllables] Sa, Ma, Bu, Gu, Shu, Ca, Ra…», «Natural strength rises from Saturn (least) to Sun (most)».
- **VD** ([ссылка](https://www.vladdas.com/istochniki/bphs/3)): «чем больший [промежуток времени] они возглавляют, тем они сильнее» — без развёртки планет; аббревиатура не распознана. Это расходится с `final`.

**(c) Вердикт: подтверждает** (S, G, P, ELS, VP); VD — единичное расхождение.

**(d) Надёжность:** высокая у печатных; низкая–средняя у онлайн.

## 3.55 — естественные отношения

**(a) `final`:** друзья — владыки 4, 2, 12, 5, 9, 8-го знаков от собственной мулатриконы (`trikoṇāt svāt`) и владыка знака собственной экзальтации; остальные — враги; «обладающие обоими признаками» — нейтральны.

**(b) Внешние источники:**
- **S**: «Note the signs which are the 4th, 2nd, 12th, 5th, 9th and the 8th from the Moolatrikona … friends, apart from the lord of its exaltation sign. Lords other than these are its enemies. If a planet becomes its friend as well as its enemy … then it is neutral» — [текст](https://archive.org/stream/BPHSEnglish/BPHS%20-%201%20RSanthanam_djvu.txt).
- **G**, с. 37–38: «the 4th, 2nd, 12th, 5th, 9th and the 8th from the Mooltrikona sign … and the Lords of the exalted sign … are the friends»; «Lords of the signs other than these are his enemies» — [скан](https://archive.org/details/brihatparasarahorasastrawithenglishtranslationgirishchandsharmavolume1_547_G).
- **P**: «अपने-अपने मूल त्रिकोण से ४, २, १२, ५, ९, ८ स्थान और अपने उच्च राशि के अधिपति मित्र होते हैं…»; в цитате стиха у P — `रिपवश्चान्ये` (см. ниже).
- **VD**: «второго, четвёртого, пятого, восьмого, девятого и двенадцатого»; в пословном разборе `sva-tuṅga-pāḥ` — «владыка своего возвышения», но в самом переводе начало отсчёта смазано: «от знака возвышения [либо мӯла-трикон̣ы]». Набор домов при этом верен.
- **ELS 55** ([ссылка](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-55/)): к списку добавлен **1-й дом** — «the trine houses (5th and 9th), one's own house (1st), and the 2nd, 4th, 8th, and 12th … as well as the lord of its exaltation sign, are considered friends» (`trikoṇa` = 5,9; `svāt` = 1-й). Это расходится с `final`.
- **VP 55** ([ссылка](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-55)): «the 2nd (sva), the 4th (sukha), the 2nd (sva) [again], the 12th, the 5th, the 9th, the 8th…» — дублирует 2-й, но множество то же (2, 4, 5, 8, 9, 12 + экзальтация).
- Блог [vicdicara](https://vicdicara.wordpress.com/2010/06/04/determining-planetary-friendship-and-enmity/) даёт тот же набор и санскрит `ripavaś cānye`.

**(c) Вердикт: подтверждает по существу.** ELS добавляет 1-й дом (спорное членение `trikoṇāt svāt`), VP неаккуратно дублирует 2-й, VD путает начало отсчёта, но множество домов и правило «оба признака → нейтральны» совпадают. `ripavaśvānve` из Wikisource, вероятно, испорчено: у P в цитате стиха — `रिपवश्चान्ये`, и блог vicdicara приводит `ripavaś cānye` («враги и прочие»), что снимает проблему `aśvānve`; санскритская строка у G в OCR нечитаема, но его перевод совпадает с P.

**(d) Надёжность:** S, G, P — высокая; ELS, VP, VD — низкая–средняя.

## 3.61–64 — цепочка Дхума → … → Упакету

**(a) `final`:**
| Ст. | Формула | Результат |
|---|---|---|
| 61 | Солнце + 4 знака + 13°20′ | Дхума = +133°20′ |
| 62 | 360° − Дхума; Вьятипата + 6 знаков | Вьятипата; Паривеша |
| 63 | 360° − Паривеша; Индрачапа + 16°40′ | Индрачапа; Кету-кхага (Упакету) |
| 64 | Упакету + 1 знак (30°) = Солнце; апракаша-грахи злотворны | замыкание цепочки |

**(b) Внешние источники:**
- **S** (с. 43–44): «Add 4 signs 13 degrees and 20 minutes … to get … Dhooma. Reduce Dhooma from 12 signs … Add six signs … Deduct Parivesha from 12 signs … Add 16 degrees 40 minutes … By adding a sign to Upaketu, you get the original longitude of the Sun»; в примере: «Upaketu, if increased by 30 degrees, will reach the Sun’s exact position» — [текст](https://archive.org/stream/BPHSEnglish/BPHS%20-%201%20RSanthanam_djvu.txt).
- **G**, с. 42–43: та же цепочка; «when 1 sign is added to Ketu we arrive at the longitude of the Sun»; числовой пример — [скан](https://archive.org/details/brihatparasarahorasastrawithenglishtranslationgirishchandsharmavolume1_547_G).
- **P** (хинди): «४।१३।२० … १६।४० … केतु में एक जोड़ने से … स्पष्ट सूर्य के समान»; дан пример — [текст](https://archive.org/stream/sanskrit-hindi-sahitya-27/Brihat%20Parashar%20Hora%20Shastram%20-%20Padma%20Nabha%20Sharma_djvu.txt).
- **VP 61–64**: 61 — «four signs, 13 degrees and a third … 133 degrees 20 minutes»; 63 — «16 degrees and two-thirds»; 64 — «Ketu [so found], joined in the same sign [with the Sun], is born equal to the Sun» (см. ниже) — [61](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-61), [62](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-62), [63](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-63), [64](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-64).
- **VD**: «четыре знака и тринадцать градусов [и двадцать минут]»; «шестнадцать градусов и сорок минут»; 64 — «с прибавлением одного знака» — [ссылка](https://www.vladdas.com/istochniki/bphs/3).
- **ELS 61, 62, 64** ([61](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-61/), [62](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-62/), [64](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-64/)): 61 — «four signs, thirteen degrees, and twenty minutes», 62 — «360° − Dhūma … + six signs», 64 — «associated with a single sign» (неясно, но не «с Солнцем в одном знаке»). **ELS 63** ([ссылка](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-63/)) ошибается: «Indracāpa is obtained when Pariveṣa is subtracted by 180 degrees … Ketu, which is an arc endowed with divisions of three parts and eight degrees». Это не поддерживает 16°40′.
- Словари: [viśva](https://www.wisdomlib.org/definition/visva) = 13, [aṣṭi](https://www.wisdomlib.org/definition/ashti) = 16, `tryaṃśa` = треть → 13°20′ и 16°40′ лексически осмысленны.

**(c) Вердикт:** 61 — **подтверждает**; 62 — **подтверждает**; 63 — **подтверждает** (ELS противоречит, но ошибочно); 64 — **подтверждает** печатными переводами и арифметикой (S: 10° + 30° = 40°). VP 64 («в одном знаке [с Солнцем]») — единственное содержательное возражение; оно не согласуется ни с печатными переводами, ни с замыканием цепочки (`Упакету + 30° = Солнце`). ELS 64 двусмысленно, но не говорит «с Солнцем».

**(d) Надёжность:** S, G, P — высокая; ELS, VP — низкая, VD — низкая–средняя.

## 3.71–74 — Пранапада

### 3.71
**(a) `final`:** пранами, равными падам бхамши, отсчитывают от знака-триконы Солнца (начиная с подвижного), от восхода до конца ишта-калы; достигнутый знак — Пранапада. `status: uncertain`; величина `bhāṃśapāda` в стихе не задана.

**(b):**
- **S** отдельно 71 не переводит, а даёт сводную процедуру 71–74 (см. 72).
- **G**, с. 48: «From the Pramana (Mana) of the 1/4th part of 36° or 90 or 15 pala … from the Sun to the signs in the order of Trikona (1,5,9 Houses) from the sunrise to the Ishta Kala, that Lagna is called Pranapada».
- **P** (хинди): «भांश (३६०) के १/४ भाग ९० प्राण अर्थात् १५ पल … चर, स्थिर, द्विस्वभाव राशिस्थित सूर्य के त्रिकोण (१, ९, ५) स्थान …» — конкретная глосса: 90 прана = 15 пала.
- **ELS 71** ([ссылка](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-71/)): «quarters of degrees of signs (bhāṃśapāda) … starting from the sign in trine to the Sun (considering movable, fixed, and dual signs, carādi)».
- **VP 71** ([ссылка](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-71)): «[reading unclear: what one prana equals is not certain from the text] … counting from the Sun's sign or its trine according as [that sign] is movable…».
- **VD**: «отсчитав [праны] от знака триконы Солнца [по правилу подвижных и прочих знаков]».

**(c) Вердикт: неясно.** Общий скелет (праны от восхода до ишта-калы; старт от знака-триконы Солнца; знак на выходе — Пранапада) подтверждают все; единица `bhāṃśapāda` не установлена: ELS — «четверти градусов», P — 90 прана = 15 пала, VP прямо говорит о неясности. Осторожность `final` оправдана; конкретная цифра P — традиционная глосса, а не консенсус.

**(d) Надёжность:** P — средняя–высокая (традиционный комментарий), ELS/VP/VD — низкая–средняя.

### 3.72
**(a) `final`:** ишта-кала → палы; «полученное через титхи»; при Солнце в подвижном/неподвижном/двойном знаке результат присоединяется к знаку Солнца, к 9-му или к 5-му от него.

**(b):**
- **S**: «Convert the given time into vighatikas and divide the same by 15 … added to the Sun if he is in a movable sign … fixed sign, add 240 degrees additionally and if in dual sign add 120 degrees» — [текст](https://archive.org/stream/BPHSEnglish/BPHS%20-%201%20RSanthanam_djvu.txt).
- **G**, с. 49: «…divide it by 15 … if the Sun is in movable sign, be added to the Sun … fixed sign then in the 9th sign from that … dual sign, then in the 5th sign» — [скан](https://archive.org/details/brihatparasarahorasastrawithenglishtranslationgirishchandsharmavolume1_547_G).
- **P**: «…१५ का भाग देने … चर राशि … सूर्य में … स्थिर … ८ में … द्विस्वभाव … ४ राशि …» (деление на 15; неподвижный → +8 знаков = 9-й, двойной → +4 = 5-й).
- **VP 72** ([ссылка](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-72)): «…divide by 15; … added to the Sun, to the 9th from him, or to the 5th [from him], according as the Sun is in a movable, fixed or dual sign».
- **VD**: «Обрати искомый час в пала и раздели на пятнадцать; … к [долготе] Солнца — [прямо], в девятом или в пятом знаке [от него]» — [ссылка](https://www.vladdas.com/istochniki/bphs/3).
- **ELS 72** ([ссылка](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-72/)): «dividing this by the tithi … added to the Sun, and to the ninth and fifth houses» — расплывчато, но не противоречит.
- **AY** ([ссылка](https://ayurastro.com/writings/ten-oclock-at-rocken-the-birth-hour-of-friedrich-nietzsche.html)) — outlier: «Sun + 120° (fixed) or the Sun + 240° (dual)», т. е. меняет 9-й и 5-й местами (приписывая это Santhanam); с S, G, P, VP, VD не совпадает.
- Словари/комментарий: MW `tithi` — «the number 15» ([Wisdomlib](https://www.wisdomlib.org/definition/tithi)); FJA: «तिथिभिः = पञ्चदशिभिः … पञ्चदश संख्या ग्राह्या» ([PDF](https://sanskrit.nic.in/msp/upload/digitized_slm_pdf/Acharya/2nd_year/FJA_II_02_Path_1_5.pdf)) → `tithyāptam` = «разделённое на 15».

**(c) Вердикт: подтверждает**, с уточнением: печатные переводы и словари читают `tithi` как числительное 15 и говорят «разделить на 15»; `final` оставляет «полученное через титхи» без числа — осторожнее, но менее информативно. Порядок «неподвижный → 9-й (+240°), двойной → 5-й (+120°)» подтверждён S, G, P, VP, VD; AY — outlier.

**(d) Надёжность:** S, G, P — высокая; FJA — средняя–высокая; VP/VD — средняя; ELS/AY — низкая–средняя.

### 3.73
**(a) `final`:** `dvikoṇa` = оба трина (5-й и 9-й), 4-й и 10-й (`rājya`); тогда Пранапада благоприятна (продолжение в 3.74).

**(b):**
- **S**: «The birth will be auspicious if Pranapada falls in the **2nd**, 5th, 9th, 4th, 10th or 11th from the natal ascendant».
- **G**, с. 49–50: «If the Pranapada happens to fall in the **2nd**, 5, 9, 4, 10 and 11th from the Natal Ascendant…» — [скан](https://archive.org/details/brihatparasarahorasastrawithenglishtranslationgirishchandsharmavolume1_547_G).
- **P**: «जन्मलग्न से **२**, ५, ९, ४, १० और ११ स्थान में प्राणपद रहने से … शुभ फल».
- **Sjt** (в цитате Abhishekha): «…if Pranapada falls on the **2**, 5, 9, 4, or 10 Bhavas…»; итог: «4, 10-5, 9-2, 11 placements … considered good» — [kupdf](https://kupdf.net/download/alookintopranapadalagnapart2color_59971aefdc0d60b85b300d19_pdf).
- **VD**: «во **втором**, [пятом или девятом] триконах, в четвёртом или в десятом [доме]» — [ссылка](https://www.vladdas.com/istochniki/bphs/3).
- **ELS 73** ([ссылка](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-73/)): «in a trine (5th or 9th), fourth, or tenth house» — без 2-го.
- **VP 73** ([ссылка](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-73)): «5th or 9th from the lagna, or the 4th or 10th» — без 2-го.
- **AY**: «fifth, ninth, fourth, tenth or eleventh»; «I follow the plain sense of dvikoṇa, the fifth and the ninth» — без 2-го; [ссылка](https://ayurastro.com/writings/ten-oclock-at-rocken-the-birth-hour-of-friedrich-nietzsche.html).
- Словарь: [dvikoṇa](https://www.wisdomlib.org/definition/dvikona) — только «2-cornered» (MW/Apte), астрологического значения «оба трина»/«2-й дом» словари не фиксируют.

**(c) Вердикт: неясно / расхождение.** Чтение `final` (5, 9, 4, 10) поддерживают ELS, VP и AY; лексически «двууглый / два трина» правдоподобно. Но **все печатные переводы — S, G, P, Sjt — и VD включают 2-й дом**, т. е. дают 2, 4, 5, 9, 10, 11. Существенно: альтернатива в примечании `final` («2-й дом» → 2, 4, 10, 11) описана неточно — внешне засвидетельствована не замена 5-го и 9-го на 2-й, а **добавление 2-го к 5-му и 9-му**. Рекомендация: пересмотреть примечание/чтение 3.73 (или явно пометить, что печатная традиция включает 2-й дом).

**(d) Надёжность:** S, G, P — высокая для традиции (но общая рецензия); ELS, VP, AY — низкая–средняя; словарь — нейтрален.

### 3.74
**(a) `final`:** 11-й дом тоже благоприятен; в другом месте — неблагоприятное рождение.

**(b):** S, G, P, ELS 74, VP 74, VD — все включают 11-й и «прочие — ашубха» (ELS: «in the eleventh house as well, the birth is auspicious»; VP: «…likewise if it is in the 11th … If it stands in any other place, … inauspicious» — [ELS](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-74/), [VP](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-74)).

**(c) Вердикт: подтверждает**; расхождения только унаследованы из 3.73.

**(d) Надёжность:** высокая (печатные), низкая–средняя (онлайн).

## Контроль: 3.50

`final`: градусы возвышения 10, 3, 28, 15, 5, 27, 20; 7-й знак от возвышения — падение с теми же градусами. Подтверждают **S** (с. 39), **G** (с. 36), **VP 50** ([ссылка](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-3/verse-50)), **P**. **ELS 50** ([ссылка](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-3/verse-50/)) даёт «nine (for Venus)» вместо 27 — наглядный пример ненадёжности онлайн-перевода (у VP в том же стихе — 27).

## Итог для `final`

1. **18, 38, 55, 61–64, 74** — печатная традиция поддерживает чтения `final`; менять их не нужно.
2. **64** — содержательное возражение только у VP («в одном знаке с Солнцем»); печатные S, G, P, VD и замыкание цепочки (`+30° = Солнце`) — за `final`.
3. **55** — набор домов и правило нейтралитета подтверждены; `ripavaśvānve` — вероятно, порча, у P и в цитате vicdicara читается `ripavaś cānye`; ELS ошибочно добавляет 1-й дом.
4. **71–72** — общий смысл и формула подтверждены; `final` напрасно не проговаривает «делить на 15» (титхи = 15), но осторожность в 3.71 оправдана: единица `bhāṃśapāda` внешними источниками не установлена.
5. **73–74** — главное расхождение: печатные переводы (S, G, P, Sjt) и VD включают 2-й дом (2, 4, 5, 9, 10, 11), тогда как ELS, VP и AY — только 4, 5, 9, 10, 11. Альтернативу в примечании `final` стоит исправить: это не «2, 4, 10, 11», а «2-й вместе с 5-м и 9-м».
