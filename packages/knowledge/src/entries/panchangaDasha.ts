import type { KnowledgeEntry, SourceRef } from '../types.ts';
import { RASHTRIYA_PANCHANG } from '../treatises.ts';

function muhurta(verses: string, ru: string, en: string): SourceRef {
  return {
    treatiseId: 'muhurta_chintamani',
    edition: 'sa-wikisource',
    chapter: 1,
    verses,
    contextOnly: true,
    note: { ru, en },
  };
}

export const PANCHANGA_AND_DASHA_ENTRIES: readonly KnowledgeEntry[] = [
  {
    id: 'panchanga.overview',
    kind: 'panchanga',
    category: 'panchanga',
    level: 'basic',
    reliability: 'heuristic',
    title: { ru: 'Панчанга (пять частей календаря)', en: 'Panchanga (five calendar elements)' },
    sanskrit: { ru: 'Панчанга', en: 'Panchanga', iast: 'Pañcāṅga', devanagari: 'पञ्चाङ्ग' },
    shortDef: {
      ru: 'Пять характеристик момента. Вара показывает день недели от восхода, накшатра — положение Луны. Для титхи и караны важна разность долгот Луны и Солнца, для йоги — их сумма.',
      en: 'Five features of a moment. Vara is the weekday from sunrise. Nakshatra tracks the Moon. Tithi and karana use the difference between the longitudes of the Moon and Sun, and yoga uses their sum.',
    },
    howToRead: {
      ru: 'В карте показаны значения при рождении. В разделе «День» видны все смены за выбранную дату по местным часам.',
      en: 'The chart shows the values at birth. Day shows the changes on a selected date in local time.',
    },
    sources: [
      muhurta(
        '20-21',
        'Примеры совместного чтения дня недели, накшатры и титхи.',
        'Examples of combining weekday, nakshatra and tithi.',
      ),
    ],
    readings: [RASHTRIYA_PANCHANG],
    relatedIds: [
      'panchanga.tithi',
      'panchanga.vara',
      'concept.nakshatra',
      'panchanga.yoga',
      'panchanga.karana',
    ],
    aliases: ['панчанга', 'календарь', 'пять ветвей', 'panchang'],
  },
  {
    id: 'panchanga.tithi',
    kind: 'panchanga',
    category: 'panchanga',
    level: 'basic',
    reliability: 'heuristic',
    title: { ru: 'Титхи (лунные сутки)', en: 'Tithi (lunar day)' },
    sanskrit: { ru: 'Титхи', en: 'Tithi', iast: 'Tithi', devanagari: 'तिथि' },
    shortDef: {
      ru: 'Титхи сменяется, когда Луна отходит от Солнца по долготе ещё на 12°. За лунный месяц проходит 30 титхи. Их продолжительность в часах меняется.',
      en: 'A new tithi begins each time the Moon gains another 12° of longitude on the Sun. A lunar month has 30 tithis of varying duration.',
    },
    details: {
      ru: 'От новолуния до полнолуния идут 15 титхи светлой половины месяца (шукла-пакша), от полнолуния до новолуния — 15 титхи тёмной половины (кришна-пакша). Каждая половина имеет свой отсчёт. Шукла Пратипада и Кришна Пратипада начинаются при разности долгот 0° и 180° соответственно.',
      en: 'The waxing fortnight (Shukla Paksha) runs from new moon to full moon. The waning fortnight (Krishna Paksha) follows until the next new moon. Both count 15 tithis. The first tithi of each starts at an elongation of 0° and 180° respectively.',
    },
    sources: [
      muhurta(
        '3-4',
        'Божества и традиционные группы титхи. Угловой расчёт описан в пояснениях к Национальному календарю Индии.',
        'Deities and traditional groups of tithis. The Rashtriya Panchang explains the angular calculation.',
      ),
    ],
    readings: [RASHTRIYA_PANCHANG],
    relatedIds: ['panchanga.overview', 'panchanga.karana'],
    aliases: ['титхи', 'лунный день', 'шукла', 'кришна', 'пурнима', 'амавасья'],
  },
  {
    id: 'panchanga.vara',
    kind: 'panchanga',
    category: 'panchanga',
    level: 'basic',
    reliability: 'heuristic',
    title: { ru: 'Вара (день недели от восхода)', en: 'Vara (sunrise weekday)' },
    sanskrit: { ru: 'Вара', en: 'Vara', iast: 'Vāra', devanagari: 'वार' },
    shortDef: {
      ru: 'Вара начинается с местного восхода Солнца и длится до следующего восхода. Каждому дню соответствует своя планета.',
      en: 'Vara runs from one local sunrise to the next. Each weekday has its own planetary ruler.',
    },
    howToRead: {
      ru: 'Если во вторник в 02:30 Солнце ещё не взошло, продолжается вара понедельника. Её управитель — Луна.',
      en: 'At 02:30 on Tuesday before sunrise, Monday’s vara is still in effect. Its ruler is the Moon.',
    },
    sources: [
      muhurta(
        '20-21',
        'Применение дней недели в сочетаниях календаря.',
        'Use of weekdays in calendar combinations.',
      ),
    ],
    readings: [RASHTRIYA_PANCHANG],
    relatedIds: ['panchanga.overview', 'panchanga.hora', 'concept.gulika', 'concept.mandi'],
    aliases: ['вара', 'день недели', 'восход', 'weekday'],
  },
  {
    id: 'panchanga.yoga',
    kind: 'panchanga',
    category: 'panchanga',
    level: 'intermediate',
    reliability: 'heuristic',
    title: { ru: 'Нитья-йога (йога панчанги)', en: 'Nitya Yoga (Panchanga Yoga)' },
    sanskrit: { ru: 'Нитья-йога', en: 'Nitya Yoga', iast: 'Nityayoga', devanagari: 'नित्ययोग' },
    shortDef: {
      ru: 'Сложите сидерические долготы Солнца и Луны и отбросьте полные обороты. Полученная точка попадёт в один из 27 секторов по 13°20′. Этот сектор определяет нитья-йогу.',
      en: 'Add the sidereal longitudes of the Sun and Moon and remove full turns. The result falls in one of 27 sectors of 13°20′ each. This sector determines the nitya yoga.',
    },
    details: {
      ru: 'В панчанге йога меняется в течение суток. В разделе «Йоги» на карте тем же словом называют сочетания планет и домов.',
      en: 'A calendar yoga can change during the day. In the natal Yogas section the same word means a combination involving planets and houses.',
    },
    sources: [
      muhurta(
        '34-35',
        'Упоминания отдельных йог, включая Вьятипату, Вайдхрити и Шулу.',
        'Examples of named yogas including Vyatipata, Vaidhriti and Shula.',
      ),
    ],
    readings: [RASHTRIYA_PANCHANG],
    relatedIds: ['panchanga.overview', 'panchanga.tithi'],
    aliases: ['нитья йога', 'йога панчанги', 'nitya yoga'],
  },
  {
    id: 'panchanga.karana',
    kind: 'panchanga',
    category: 'panchanga',
    level: 'intermediate',
    reliability: 'heuristic',
    title: { ru: 'Карана (половина титхи)', en: 'Karana (half a tithi)' },
    sanskrit: { ru: 'Карана', en: 'Karana', iast: 'Karaṇa', devanagari: 'करण' },
    shortDef: {
      ru: 'Половина титхи. Карана меняется через каждые 6° разности долгот Луны и Солнца. Семь названий повторяются по кругу, ещё четыре встречаются раз за лунный месяц.',
      en: 'Half a tithi. Karana changes every 6° of Moon–Sun elongation. Seven names cycle repeatedly, while four occur once per lunar month.',
    },
    sources: [
      muhurta(
        '43-44',
        'Разбор одной из каран — Вишти (Бхадры) — по половинам титхи.',
        'Vishti (Bhadra), one of the karanas, by half-tithi.',
      ),
    ],
    readings: [RASHTRIYA_PANCHANG],
    relatedIds: ['panchanga.tithi', 'panchanga.overview'],
    aliases: ['карана', 'половина титхи', 'karana'],
  },
  {
    id: 'panchanga.hora',
    kind: 'panchanga',
    category: 'panchanga',
    level: 'basic',
    reliability: 'heuristic',
    title: { ru: 'Хора (планетный час)', en: 'Hora (planetary hour)' },
    sanskrit: { ru: 'Хора', en: 'Hora', iast: 'Horā', devanagari: 'होरा' },
    shortDef: {
      ru: 'В разделе «День» хора занимает одну двенадцатую дня или ночи. На восходе первой хорой управляет планета дня. Хора может быть короче или длиннее 60 минут.',
      en: 'In Day, a hora is one twelfth of daylight or of the night. The ruler of the weekday starts the sequence at sunrise. A hora can be shorter or longer than 60 minutes.',
    },
    details: {
      ru: 'Порядок управителей циклический — Сатурн, Юпитер, Марс, Солнце, Венера, Меркурий, Луна. На закате последовательность продолжается. Занятия приведены как примеры традиционных соответствий. В названии дробной карты D-2 слово «хора» обозначает половину знака.',
      en: 'The sequence cycles through Saturn, Jupiter, Mars, Sun, Venus, Mercury and Moon. It continues at sunset. Suggested activities illustrate traditional associations. In the D-2 chart the word hora refers to half a sign.',
    },
    sources: [
      muhurta(
        '55-56',
        'В трактате приведён счёт в гхати. Для календаря выбрана система неравных дневных и ночных часов, из Drik Panchang.',
        'The text counts ghatis. This calendar uses the separate day and night divisions described by Drik Panchang.',
      ),
    ],
    readings: [
      {
        url: 'https://www.drikpanchang.com/muhurat/hora.html',
        title: {
          ru: 'Drik Panchang · расчёт хор и примеры занятий',
          en: 'Drik Panchang · hora calculation and activities',
        },
      },
    ],
    relatedIds: ['panchanga.vara', 'panchanga.rahu_kalam', 'chart.D2'],
    aliases: ['хоры', 'планетный час', 'hora'],
  },
  {
    id: 'panchanga.rahu_kalam',
    kind: 'panchanga',
    category: 'panchanga',
    level: 'basic',
    reliability: 'heuristic',
    title: { ru: 'Раху-кала', en: 'Rahu Kalam' },
    sanskrit: { ru: 'Раху-кала', en: 'Rahu Kala', iast: 'Rāhukāla', devanagari: 'राहुकाल' },
    shortDef: {
      ru: 'Одна восьмая времени между восходом и закатом. По традиции в этот промежуток откладывают начало новых дел. Поэтому он исключён из подбора времени в разделе «День».',
      en: 'One eighth of the interval from sunrise to sunset. Traditionally, new beginnings are deferred during this time. Day excludes it from activity suggestions.',
    },
    details: {
      ru: 'Пронумеруйте восемь равных отрезков с единицы от восхода. В воскресенье берут восьмой, в понедельник второй, во вторник седьмой, в среду пятый, в четверг шестой, в пятницу четвёртый, в субботу третий.',
      en: 'Number the eight equal intervals from one at sunrise. Sunday uses the eighth, Monday the second, Tuesday the seventh, Wednesday the fifth, Thursday the sixth, Friday the fourth and Saturday the third.',
    },
    sources: [],
    standardRef: {
      ru: 'Дневное правило Раху-калы по Drik Panchang',
      en: 'Drik Panchang daytime Rahu Kalam rule',
    },
    readings: [
      {
        url: 'https://www.drikpanchang.com/tutorials/panchang-utilities/rahu-kalam.html?lang=en',
        title: {
          ru: 'Drik Panchang · восемь частей дня',
          en: 'Drik Panchang · eight parts of daylight',
        },
      },
    ],
    relatedIds: ['panchanga.hora', 'panchanga.vara'],
    aliases: ['раху калам', 'раху кала', 'rahukaal', 'rahu kalam'],
  },

  // --- Vimshottari Dasha ---
  {
    id: 'dasha.vimshottari',
    kind: 'dasha',
    category: 'dashas',
    level: 'basic',
    reliability: 'classical_shloka',
    title: { ru: 'Вимшоттари-даша (120-летний цикл)', en: 'Vimshottari Dasha (120-Year Cycle)' },
    sanskrit: {
      ru: 'Вимшоттари-даша',
      en: 'Vimshottari Dasha',
      iast: 'Viṁśottarī Daśā',
      devanagari: 'विंशोत्तरी दशा',
    },
    shortDef: {
      ru: 'Главная предсказательная система времени в джйотиш: делит 120 лет на последовательные периоды 9 планет, начиная с управителя накшатры Луны при рождении.',
      en: 'The foremost predictive timing system in Jyotish: divides 120 years among the 9 grahas in fixed sequence, starting from the Moon’s birth nakshatra lord.',
    },
    howToRead: {
      ru: 'В период планеты (Махадаша → Антардаша → Пратьянтар) «включаются» дома, которыми она владеет, дом, где она стоит, и йоги, в которых она участвует.',
      en: 'During a planet’s period (Mahadasha → Antardasha → Pratyantar), the houses it owns, occupies, and the yogas it forms become actively triggered.',
    },
    sources: [{ treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 46, verses: '12-16' }],
    relatedIds: ['dasha.balance', 'dasha.mahadasha', 'dasha.antardasha', 'concept.nakshatra_lord'],
    aliases: ['вимшоттари', 'даша', 'даши', 'периоды', 'dasha'],
  },
  {
    id: 'dasha.balance',
    kind: 'dasha',
    category: 'dashas',
    level: 'basic',
    reliability: 'classical_shloka',
    title: { ru: 'Баланс даши при рождении', en: 'Dasha Balance at Birth' },
    sanskrit: {
      ru: 'Даша-бхогья',
      en: 'Dasha Bhogya',
      iast: 'Daśā Bhogya',
      devanagari: 'दशा भोग्य',
    },
    shortDef: {
      ru: 'Оставшаяся часть стартовой Махадаши, пропорциональная непройденной доле накшатры Луны в момент рождения.',
      en: 'The remaining portion of the starting Mahadasha at birth, proportional to the untraversed fraction of the Moon’s birth nakshatra.',
    },
    sources: [{ treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 46, verses: '16' }],
    relatedIds: ['dasha.vimshottari', 'concept.nakshatra'],
    aliases: ['баланс при рождении', 'остаток даши', 'balance at birth'],
  },
  {
    id: 'dasha.mahadasha',
    kind: 'dasha',
    category: 'dashas',
    level: 'basic',
    reliability: 'classical_shloka',
    title: {
      ru: 'Махадаша (1-й уровень · Большой период)',
      en: 'Mahadasha (Level 1 · Major Period)',
    },
    sanskrit: { ru: 'Махадаша', en: 'Mahadasha', iast: 'Mahādaśā', devanagari: 'महादशा' },
    shortDef: {
      ru: 'Большой многолетний этап жизни (от 6 лет Солнца до 20 лет Венеры), задающий главную тему и «декорации» целой эпохи.',
      en: 'A major multi-year life chapter (from 6 years for Sun to 20 years for Venus) that sets the overarching theme and backdrop of an era.',
    },
    sources: [{ treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 46, verses: '12-15' }],
    relatedIds: ['dasha.vimshottari', 'dasha.antardasha'],
    aliases: ['махадаша', 'большой период', 'md'],
  },
  {
    id: 'dasha.antardasha',
    kind: 'dasha',
    category: 'dashas',
    level: 'basic',
    reliability: 'classical_shloka',
    title: { ru: 'Антардаша / Бхукти (2-й уровень)', en: 'Antardasha / Bhukti (Level 2)' },
    sanskrit: { ru: 'Антардаша', en: 'Antardasha', iast: 'Antardaśā', devanagari: 'अन्तर्दशा' },
    shortDef: {
      ru: 'Подпериод внутри Махадаши (обычно от нескольких месяцев до ~3 лет). Показывает, какая именно сфера внутри большой эпохи выходит на первый план.',
      en: 'Sub-period inside a Mahadasha (typically months to ~3 years). Focuses which specific facet of the major chapter comes to the forefront.',
    },
    sources: [{ treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 51, verses: '1-2' }],
    relatedIds: ['dasha.mahadasha', 'dasha.pratyantardasha'],
    aliases: ['антардаша', 'бхукти', 'bhukti', 'ad'],
  },
  {
    id: 'dasha.pratyantardasha',
    kind: 'dasha',
    category: 'dashas',
    level: 'intermediate',
    reliability: 'classical_shloka',
    title: { ru: 'Пратьянтардаша (3-й уровень)', en: 'Pratyantardasha (Level 3)' },
    sanskrit: {
      ru: 'Пратьянтардаша',
      en: 'Pratyantardasha',
      iast: 'Pratyantardaśā',
      devanagari: 'प्रत्यन्तर्दशा',
    },
    shortDef: {
      ru: 'Третий уровень детализации даш (от недель до нескольких месяцев). Используется для привязки конкретных событий и проверки времени рождения (ректификации).',
      en: 'Third-level sub-period (weeks to a few months). Commonly used to pinpoint concrete events and cross-check birth-time rectification.',
    },
    sources: [{ treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 51, verses: '1-2' }],
    relatedIds: ['dasha.antardasha', 'dasha.sookshmadasha'],
    aliases: ['пратьянтар', 'пратьянтардаша', 'pd'],
  },
  {
    id: 'dasha.sookshmadasha',
    kind: 'dasha',
    category: 'dashas',
    level: 'advanced',
    reliability: 'classical_shloka',
    title: { ru: 'Сукшмадаша (4-й уровень)', en: 'Sookshmadasha (Level 4)' },
    sanskrit: { ru: 'Сукшмадаша', en: 'Sookshmadasha', iast: 'Sūkṣmadaśā', devanagari: 'सूक्ष्मदशा' },
    shortDef: {
      ru: 'Тонкий подпериод длительностью от нескольких дней до недель. Имеет практический смысл только при точно выверенном времени рождения.',
      en: 'Fine sub-period spanning days to weeks. Meaningful only when birth time is accurately known or rectified.',
    },
    sources: [
      {
        treatiseId: 'bphs',
        edition: 'sa-wikisource',
        chapter: 51,
        verses: '1-2',
        contextOnly: true,
      },
    ],
    relatedIds: ['dasha.pratyantardasha', 'dasha.pranadasha'],
    aliases: ['сукшма', 'сукшмадаша'],
  },
  {
    id: 'dasha.pranadasha',
    kind: 'dasha',
    category: 'dashas',
    level: 'advanced',
    reliability: 'classical_shloka',
    title: { ru: 'Пранадаша (5-й уровень)', en: 'Pranadasha (Level 5)' },
    sanskrit: { ru: 'Пранадаша', en: 'Pranadasha', iast: 'Prāṇadaśā', devanagari: 'प्राणदशा' },
    shortDef: {
      ru: 'Пятый, сверхтонкий уровень Вимшоттари (от часов до нескольких дней). Применяется в прецизионной ректификации и анализе коротких окон.',
      en: 'Fifth ultra-fine Vimshottari tier (hours to days), used only in precision rectification and short-window analysis.',
    },
    sources: [
      {
        treatiseId: 'bphs',
        edition: 'sa-wikisource',
        chapter: 51,
        verses: '1-2',
        contextOnly: true,
      },
    ],
    relatedIds: ['dasha.sookshmadasha'],
    aliases: ['прана', 'пранадаша'],
  },
  {
    id: 'dasha.year_length',
    kind: 'dasha',
    category: 'dashas',
    level: 'advanced',
    reliability: 'school_commentary',
    title: { ru: 'Длина года Вимшоттари', en: 'Vimshottari Year Length' },
    shortDef: {
      ru: 'Календарный стандарт одного «года» даши: григорианский 365.2425 дн. (стандарт Astro.Expert / Vedic-Horo / К.Н. Рао), 360° возврат Солнца (JHora / SJC) или 360 дн. Савана.',
      en: 'Calendar convention for one dasha year: Gregorian 365.2425 days (Astro.Expert / K.N. Rao), 360° solar return (JHora / SJC), or 360-day Savana.',
    },
    sources: [
      {
        treatiseId: 'bphs',
        edition: 'sa-wikisource',
        chapter: 46,
        verses: '14',
        contextOnly: true,
        note: {
          ru: 'В стихе указан 120-летний цикл Вимшоттари; выбор календарной длины года (365.2425 дн., 360° солнечный или 360 дн. Савана) относится к школьным конвенциям.',
          en: 'The verse states the 120-year Vimshottari span; calendar year length (365.2425 days, 360° solar, or 360-day Savana) follows school conventions.',
        },
      },
    ],
    relatedIds: ['dasha.vimshottari', 'concept.preset_classic', 'concept.preset_jhora'],
    aliases: ['савана', 'солнечный год', '365.2425', 'year length'],
  },
];
