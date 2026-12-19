# БПХШ. Завершение рабочего перевода и сверка источников

19 декабря 2026 года · интеграция и редактура — Codex для Jyotish Workbench.

В [корпусе](../../packages/knowledge/texts/manifest.json) 97 глав, 3 938 записей с деванагари, IAST и рабочими переводами на русский и английский. Читатель видит 1 281 двуязычное примечание. Это полный охват нумерованных строф выбранной редакции. Внешней филологической рецензии не было.

## Состав и происхождение

| Часть | Записи RU/EN | Примечания | Основание |
| --- | ---: | ---: | --- |
| Глава 3 | 74 | 6 | [Пилот с арбитражем](bphs-ch3-translation-pilot.md). Сохранён опубликованный текст |
| Главы 1–2, 4–15, 17 и 19 | 366 | 149 | [Первая очередь](bphs-codex-batch-1-review.md) без заменённых глав 16 и 18 |
| Главы 16, 18, 20–97 | 3 498 | 1 126 | [Повторная проверка 80 глав](../../tools/texts/pilots/codex-bphs/full-book/review/SUMMARY-2.md) и [журнал исправлений](../../tools/texts/pilots/codex-bphs/full-book/review/FIX-2.md) |
| **Итого** | **3 938** | **1 281** | [Переводы](../../tools/texts/renderings.tsv) и [примечания](../../tools/texts/renderings-notes.tsv) |

В исходном корпусе было 3 904 записи. В главах 16, 18, 20, 22, 23 и 35 повторялись соответственно главы 15, 17, 19, 21, 21 и 34. [Исходные версии и история восстановления](../../tools/texts/pilots/codex-bphs/full-book/review/duplicate-chapters.sources.md) позволяют проверить исключённые 147 записей. Вместо них включена 181 строфа по [Ситараме Джха, 2-е изд., Бенарес, Master Kheladilal and Sons, 1952](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n4/mode/1up). Для этих шести глав [набор в IAST](../../tools/texts/jha-1952.tsv) и [привязка к печатным страницам](../../tools/texts/pilots/codex-bphs/full-book/review/jha-1952.sources.md) хранятся отдельно. Для остальных 91 главы используются [версии санскритской Викитеки](../../tools/texts/revisions.json). Сохранены 174 пересказа, правила окончания главы 25 и обе записи 60.12 с ключами `v12` и `v12b`.

В рабочие переводы вошли все 3 498 записей второй очереди, включая замену отдельных ранних переводов в главах 32, 46, 51. Итоговые пояснения передают открытые вопросы переводчика и обоснования выбранных чтений. Служебные заметки из промежуточного поля `notes` целиком в читалку не переносились. В корпусе используются `workingTranslation` и `commentary`. Поле `translations` остаётся свободным для переводов читателя.

## Последние три редакционных решения

Нумерация ниже соответствует читалке. Для каждой позиции даны ссылка на итоговую запись, свидетели текста и границы интерпретации. Уверенность относится к выбранному переводу.

### [029.29](../../packages/knowledge/texts/bphs/ch-29.json) · высокая для чтения, средняя для разбора первой строки

[Викитека, oldid 74906](https://sa.wikisource.org/w/index.php?oldid=74906) передаёт *bāṃdhavarjitāḥ*. В санскритском слое эта форма сохранена. Напечатанное **बाधवर्जिताः** (*bādhavarjitāḥ*) видно у [С. Джха, с. 166](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n177/mode/1up), [Г. Ч. Шармы, т. I, с. 428](https://archive.org/details/brihatparasarahorasastrawithenglishtranslationgirishchandsharmavolume1_547_G/page/n433/mode/1up) и [Р. Сантханама, т. I, с. 301](https://storage.yandexcloud.net/j108/library/hr6fkynz/Maharishi_Parashara_-_Brihat_Parasara_Hora_Sastra_%28Vol._1%29.pdf#page=300). *Bandhavarjitāḥ* с кратким первым *a* — **не подтверждено** в проверенных страницах. Для отдельного издания Венкатешвары / Кхемраджа такое чтение также **не подтверждено**.

В [пояснении Джха, с. 167](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n178/mode/1up) пада и лагна разделены союзом «или». Правила распространяются на каракамшу. В нашем переводе *bādhavarjitāḥ* передано как «сохраняют силу», буквальный смысл «свободные от помех» отражён в примечании. [Шарма, с. 428](https://archive.org/details/brihatparasarahorasastrawithenglishtranslationgirishchandsharmavolume1_547_G/page/n433/mode/1up) и [Сантханам, с. 302](https://storage.yandexcloud.net/j108/library/hr6fkynz/Maharishi_Parashara_-_Brihat_Parasara_Hora_Sastra_%28Vol._1%29.pdf#page=301) объединяют *pade lagne* в одно указание на паду лагны. Эта альтернатива остаётся в примечании. Выбор чтения последнего слова сам по себе не разрешает синтаксис первой строки.

### [035.38](../../packages/knowledge/texts/bphs/ch-35.json) · высокая для названия йоги, средняя для оттенка *ātapatrī*

- [Джха, с. 212](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n223/mode/1up) печатает *naraḥ … dīrghāyur ātapatrī syāt*. Форма *ātapatrī* согласуется с *naraḥ*. Под рубрикой «Чхатра» пояснение перечисляет плоды этой йоги, отдельная награда в виде зонта в нём не выделена. [Сантханам, с. 364](https://storage.yandexcloud.net/j108/library/hr6fkynz/Maharishi_Parashara_-_Brihat_Parasara_Hora_Sastra_%28Vol._1%29.pdf#page=363) тоже относит стих к *Chatra yoga* и понимает *svajanāśraya* как помощь своим.
- У [Падманабхи Шармы, с. 182, стих 38](https://archive.org/details/brihatparasharhorashastrampadmanabhasharma/page/n207/mode/1up) в толковании после указания на Чхатра-йогу повторено *ātapatrī* в конце перечня качеств. Это допускает самостоятельный плод. Там же рождённый сам опирается на родных. Прямое указание на намеренную шлешу или именно царский зонт — **не подтверждено**.
- **आतपत्रे** (*ātapatre*) засвидетельствовано в БПХШ, [бомбейское издание, ред. Шридхара, гл. 21, стих 37, с. 145](https://archive.org/details/brihatparasharahorahiniditikagiridharalalsarmaparasurmabhattaed.sridhara_202003_201_s/page/n162/mode/1up), и в параллельной строфе [Балабхадра, «Хораратна», ч. II, 6.42, с. 8](https://archive.org/details/vfay-hora-ratnam-dvitiya-bhag-indumati-murlidhar-chatur/page/n27/mode/1up). В [пояснении к «Хораратне», с. 12](https://archive.org/details/vfay-hora-ratnam-dvitiya-bhag-indumati-murlidhar-chatur/page/n31/mode/1up) это Чхатра-йога. В обоих случаях локатив прямо допускает перевод «при [йоге] Атапатра». Параллельный трактат учитывается отдельно от изданий БПХШ.

**Решение проекта — «йога Чхатра (Зонт)».** Название Чхатра есть в [35.5 и 35.14](../../tools/texts/pilots/codex-bphs/full-book/input/ch-035.json). В 35.39, 42, 43 формы *kārmukayoge*, *udadhisamutthāḥ*, *vīṇāyām* прямо называют йоги или связывают с ними рождение. Эти примеры обосновывают «Кармука», «Удадхи», «Вина», но не требуют замены согласованного с человеком *ātapatrī* на локатив *ātapatre*. Синоним «Атапатра» и возможность второго смысла сохранены в примечании. См. также [терминологический лист, § 035](../../tools/texts/pilots/codex-bphs/full-book/out/terms.md) и [правила перевода, §§ 1–2](../../tools/texts/pilots/codex-bphs/STYLE_GUIDE.md).

### [043.58](../../packages/knowledge/texts/bphs/ch-43.json) · высокая для синтаксиса

В [Викитеке, oldid 85821](https://sa.wikisource.org/w/index.php?oldid=85821) и у [Джха, с. 251](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n262/mode/1up) третья пада читается *gurau siṃhāsanāṃśe ’ṅge*. В [пояснении Джха, с. 252](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n263/mode/1up) нахождение в лагне относится только к Гуру. То же распределение условий даёт [Сантханам, с. 436](https://storage.yandexcloud.net/j108/library/hr6fkynz/Maharishi_Parashara_-_Brihat_Parasara_Hora_Sastra_%28Vol._1%29.pdf#page=435).

Два других текста прямо дают *lagne*. У [Девачандры Джха, «Судха», 44.57, с. 345](https://archive.org/details/dfKT_brihat-parashar-hora-shastra-of-parashar-muni-with-sudha-commentary-by-pt.-dev-c/page/n276/mode/1up) читается *jīve siṃhāsane lagne*, у [Ганеши Датты Патхака, стих 56, с. 276](https://archive.org/details/BrihatParasharHoraShastraGaneshDattPathak/page/n279/mode/1up) — *gurau siṃhāsane lagne*. [Пояснение Патхака, с. 277](https://archive.org/details/BrihatParasharHoraShastraGaneshDattPathak/page/n280/mode/1up) связывает лагну с Гуру и сравнивает со сроком жизни мудреца. Распространение *aṅge* на Манду и Куджу или географическое понимание «в Анге» — **не подтверждено**. В переводе «занимает лагну» относится к Гуру. Сравнение с мудрецом оставлено в общем виде, возможное уточнение о долголетии дано в примечании.

## Остальные исправления

Из 67 замечаний второй очереди в [первом проходе правок](../../tools/texts/pilots/codex-bphs/full-book/review/FIX-2.md) учтены 63, включая все шесть существенных. Это 16.23, 35.27, 43.66, 66.64, 80.34 и 82.12. Три отложенных перевода рассмотрены выше. В оставшемся случае 43.18 [генератор](../../tools/texts/build.py) убирает лишнюю вираму после анусвары в [अथां्शायु](https://sa.wikisource.org/w/index.php?oldid=85821) → अथांशायु. Чтение IAST сохранилось. Правка отражена в примечании.

Дополнительная сверка при интеграции по [листу расхождений](../../tools/texts/pilots/codex-bphs/full-book/review/jha-1952.sources.md) дала следующие уточнения.

- [20.20, с. 106](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n117/mode/1up) и [пояснение, с. 107](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n118/mode/1up) поддерживают число 44 для *vedābdhi*. Сохранён вопрос о точке отсчёта.
- В [23.4, с. 113](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n124/mode/1up) *parārdhyasaṃyuto* передано как «обладающий всем лучшим». Убрано добавленное уточнение о несметном богатстве.
- В [35.4, с. 206](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n217/mode/1up) принято «Вихагама», в 35.9 и 35.25 сохранено «Вихага». В [35.19, с. 209](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n220/mode/1up) передано изобилие трёх названных благ.
- В [35.26–27, с. 210](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n221/mode/1up) восстановлены два отдельных признака «счастливы» и «дороги царю». Для плохо читаемого *saktāḥ* учтено [пояснение на с. 211](https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n222/mode/1up). Оговорка о чтении помещена при 35.27.

## Границы проверки

Открыты разбор *pade lagne*, возможный второй смысл *ātapatrī*, направление зависимости в *svajanāśraya* и точный смысл сравнения *munisamaḥ*. Прямого подтверждения отдельной печатной версии Венкатешвары / Кхемраджа по этим трём местам нет. Полистной колляции всех изданий и независимого заключения специалиста не проводилось.

История черновиков по Sanskrit Documents, набор древних строф по Джха, оговорка издателя и ограничения метки CC0 описаны в [источниках](../../tools/texts/pilots/codex-bphs/full-book/review/jha-1952.sources.md) и [NOTICE.md](../../NOTICE.md). Проект распространяет собственный редакционный вклад в пределах своих прав. Юридическая оценка возможного самостоятельного вклада редактора и условий прежнего источника остаётся открытой.

## Проверка интеграции 19.12.2026

- Два запуска `uv run tools/texts/build.py --cache /tmp/jyotish-bphs` и `python3 -B tools/texts/pilots/codex-bphs/build_inputs.py` дали одинаковые SHA-256 для 112 файлов корпуса и 98 файлов входной выборки с реестром.
- Все 97 контрольных сумм входов совпали с [реестром](../../tools/texts/pilots/codex-bphs/full-book/manifest.json). После нормализации пробелов и разделителей полные последовательности строф у всех глав различны. В сравнении с восстановленным набором до интеграции единственная правка санскрита — деванагари 43.18.
- Локальный `validate.py --all` прошёл 96 из 96 глав очереди, третья глава проверена отдельно. 440 записей из 17 глав сохранены без изменений относительно `d01ac6d`. В 80 остальных главах 3 498 пар RU/EN совпали с итогом рабочего прохода. Все 3 938 пар и 1 281 примечание сверены по ключу с TSV. Промежуточные файлы 20–97 не требуются для сборки из Git.
- Прошли `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` (393 теста в 45 файлах), `pnpm test:e2e` и `pnpm test:e2e:webkit` (по 15 сценариев в Chrome и WebKit на macOS). [Тест корпуса](../../packages/knowledge/tests/corpus.test.ts) проверяет источники, нумерацию, исправления и ссылки. [Тест загрузчика](../../apps/web/tests/chapterEdition.test.tsx) отклоняет несовместимую редакцию. [Браузерный сценарий](../../e2e/bphs-reader.spec.ts) проверяет показ 35.38 и переход к главе 29.
- На ширине 390 и 1 270 пикселей проверены RU и EN в обеих темах. Примеры мобильного экрана — [35.38 на русском](assets/bphs/35-38-ru-paper.png) и [43.58 на английском](assets/bphs/43-58-en-graphite.png).
- Прошли `pnpm build:web`, `pnpm check:bundle`, `pnpm build:pages`. В сборке Pages предварительный кэш занимает 3 385 КиБ при лимите 3 500. Содержимое всех 112 файлов JSON после удаления отступов совпало с исходным. Сверены `LICENSE`, `NOTICE.md` и пять файлов в `LICENSES/`.
- В локальной сборке Pages под управлением service worker проверены шесть восстановленных глав, 29.29, 43.58, 60.12b и 97.25. Старая запись главы 35 в `jyotish-texts-v2` не помешала получить новую. После отключения сети проверены перезагрузка 97.25 и 35.38, переходы к 3.22, 29.29 и 43.58. Для глав вне предварительного кэша требуется первое открытие с доступом к сети.
