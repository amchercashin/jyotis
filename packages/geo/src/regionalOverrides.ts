/**
 * Открытый региональный слой уточнения часовых поясов по кодам ISO 3166-2 (например, RU-TA, RU-KO).
 *
 * Разделён на два класса достоверности:
 * - Класс A ('override'): документально подтверждённые постановления Совмина СССР (№ 925/1980, № 126/1982, № 5/1988),
 *   применяются автоматически с явной ссылкой на акт и кнопкой сравнения с базовой IANA-зоной.
 * - Класс B ('advisory'): спорные переходные периоды (Удмуртия 1982–1991, Поволжье 1991–1992),
 *   где источники расходятся — базовое значение IANA сохраняется, а пользователю предлагаются кнопки-кандидаты в 1 клик.
 */

export const SINGLE_ZONE_RU_ISO_TO_IANA: Readonly<Record<string, string>> = {
  'RU-KGD': 'Europe/Kaliningrad',
  'RU-AD': 'Europe/Moscow', 'RU-ARK': 'Europe/Moscow', 'RU-BEL': 'Europe/Moscow',
  'RU-BRY': 'Europe/Moscow', 'RU-CE': 'Europe/Moscow', 'RU-CU': 'Europe/Moscow',
  'RU-DA': 'Europe/Moscow', 'RU-IN': 'Europe/Moscow', 'RU-IVA': 'Europe/Moscow',
  'RU-KB': 'Europe/Moscow', 'RU-KC': 'Europe/Moscow', 'RU-KDA': 'Europe/Moscow',
  'RU-KL': 'Europe/Moscow', 'RU-KLU': 'Europe/Moscow', 'RU-KO': 'Europe/Moscow',
  'RU-KOS': 'Europe/Moscow', 'RU-KR': 'Europe/Moscow', 'RU-KRS': 'Europe/Moscow',
  'RU-LEN': 'Europe/Moscow', 'RU-LIP': 'Europe/Moscow', 'RU-ME': 'Europe/Moscow',
  'RU-MO': 'Europe/Moscow', 'RU-MOS': 'Europe/Moscow', 'RU-MOW': 'Europe/Moscow',
  'RU-MUR': 'Europe/Moscow', 'RU-NEN': 'Europe/Moscow', 'RU-NGR': 'Europe/Moscow',
  'RU-NIZ': 'Europe/Moscow', 'RU-ORL': 'Europe/Moscow', 'RU-PNZ': 'Europe/Moscow',
  'RU-PSK': 'Europe/Moscow', 'RU-ROS': 'Europe/Moscow', 'RU-RYA': 'Europe/Moscow',
  'RU-SE': 'Europe/Moscow', 'RU-SMO': 'Europe/Moscow', 'RU-SPE': 'Europe/Moscow',
  'RU-STA': 'Europe/Moscow', 'RU-TA': 'Europe/Moscow', 'RU-TAM': 'Europe/Moscow',
  'RU-TUL': 'Europe/Moscow', 'RU-TVE': 'Europe/Moscow', 'RU-VLA': 'Europe/Moscow',
  'RU-VLG': 'Europe/Moscow', 'RU-VOR': 'Europe/Moscow', 'RU-YAR': 'Europe/Moscow',
  'RU-KIR': 'Europe/Kirov',
  'RU-VGG': 'Europe/Volgograd',
  'RU-AST': 'Europe/Astrakhan',
  'RU-SAM': 'Europe/Samara',
  'RU-UD': 'Europe/Samara',
  'RU-SAR': 'Europe/Saratov',
  'RU-ULY': 'Europe/Ulyanovsk',
  'RU-BA': 'Asia/Yekaterinburg', 'RU-CHE': 'Asia/Yekaterinburg',
  'RU-KGN': 'Asia/Yekaterinburg', 'RU-KHM': 'Asia/Yekaterinburg',
  'RU-ORE': 'Asia/Yekaterinburg', 'RU-PER': 'Asia/Yekaterinburg',
  'RU-SVE': 'Asia/Yekaterinburg', 'RU-TYU': 'Asia/Yekaterinburg',
  'RU-YAN': 'Asia/Yekaterinburg',
  'RU-OMS': 'Asia/Omsk',
  'RU-NVS': 'Asia/Novosibirsk',
  'RU-AL': 'Asia/Barnaul', 'RU-ALT': 'Asia/Barnaul',
  'RU-TOM': 'Asia/Tomsk',
  'RU-KEM': 'Asia/Novokuznetsk',
  'RU-KK': 'Asia/Krasnoyarsk', 'RU-KYA': 'Asia/Krasnoyarsk', 'RU-TY': 'Asia/Krasnoyarsk',
  'RU-BU': 'Asia/Irkutsk', 'RU-IRK': 'Asia/Irkutsk',
  'RU-ZAB': 'Asia/Chita',
  'RU-AMU': 'Asia/Yakutsk',
  'RU-KHA': 'Asia/Vladivostok', 'RU-PRI': 'Asia/Vladivostok', 'RU-YEV': 'Asia/Vladivostok',
  'RU-MAG': 'Asia/Magadan',
  'RU-KAM': 'Asia/Kamchatka',
  'RU-CHU': 'Asia/Anadyr',
};

export const RU_REGION_NAMES: Readonly<Record<string, { ru: string; en: string }>> = {
  'RU-AD': { ru: 'Адыгея', en: 'Adygea' },
  'RU-ARK': { ru: 'Архангельская обл.', en: 'Arkhangelsk Oblast' },
  'RU-AST': { ru: 'Астраханская обл.', en: 'Astrakhan Oblast' },
  'RU-CE': { ru: 'Чечня', en: 'Chechnya' },
  'RU-CU': { ru: 'Чувашия', en: 'Chuvashia' },
  'RU-DA': { ru: 'Дагестан', en: 'Dagestan' },
  'RU-IN': { ru: 'Ингушетия', en: 'Ingushetia' },
  'RU-IVA': { ru: 'Ивановская обл.', en: 'Ivanovo Oblast' },
  'RU-KB': { ru: 'Кабардино-Балкария', en: 'Kabardino-Balkaria' },
  'RU-KC': { ru: 'Карачаево-Черкесия', en: 'Karachay-Cherkessia' },
  'RU-KDA': { ru: 'Краснодарский край', en: 'Krasnodar Krai' },
  'RU-KHM': { ru: 'ХМАО — Югра', en: 'Khanty-Mansi AO' },
  'RU-KIR': { ru: 'Кировская обл.', en: 'Kirov Oblast' },
  'RU-KL': { ru: 'Калмыкия', en: 'Kalmykia' },
  'RU-KO': { ru: 'Республика Коми', en: 'Komi Republic' },
  'RU-KOS': { ru: 'Костромская обл.', en: 'Kostroma Oblast' },
  'RU-LIP': { ru: 'Липецкая обл.', en: 'Lipetsk Oblast' },
  'RU-ME': { ru: 'Марий Эл', en: 'Mari El' },
  'RU-MO': { ru: 'Мордовия', en: 'Mordovia' },
  'RU-NEN': { ru: 'Ненецкий АО', en: 'Nenets AO' },
  'RU-NIZ': { ru: 'Нижегородская обл.', en: 'Nizhny Novgorod Oblast' },
  'RU-PNZ': { ru: 'Пензенская обл.', en: 'Penza Oblast' },
  'RU-ROS': { ru: 'Ростовская обл.', en: 'Rostov Oblast' },
  'RU-RYA': { ru: 'Рязанская обл.', en: 'Ryazan Oblast' },
  'RU-SAM': { ru: 'Самарская обл.', en: 'Samara Oblast' },
  'RU-SAR': { ru: 'Саратовская обл.', en: 'Saratov Oblast' },
  'RU-SE': { ru: 'Северная Осетия', en: 'North Ossetia' },
  'RU-STA': { ru: 'Ставропольский край', en: 'Stavropol Krai' },
  'RU-TA': { ru: 'Татарстан', en: 'Tatarstan' },
  'RU-TAM': { ru: 'Тамбовская обл.', en: 'Tambov Oblast' },
  'RU-TYU': { ru: 'Тюменская обл.', en: 'Tyumen Oblast' },
  'RU-UD': { ru: 'Удмуртия', en: 'Udmurtia' },
  'RU-VGG': { ru: 'Волгоградская обл.', en: 'Volgograd Oblast' },
  'RU-VLA': { ru: 'Владимирская обл.', en: 'Vladimir Oblast' },
  'RU-VLG': { ru: 'Вологодская обл.', en: 'Vologda Oblast' },
  'RU-VOR': { ru: 'Воронежская обл.', en: 'Voronezh Oblast' },
  'RU-YAN': { ru: 'ЯНАО', en: 'Yamalo-Nenets AO' },
  'RU-YAR': { ru: 'Ярославская обл.', en: 'Yaroslavl Oblast' },
};

// 28 субъектов европейской части РСФСР, не переводивших стрелки назад с 01.10.1981 до 01.04.1982
// (Постановление Совмина СССР № 925 от 24.10.1980 и № 126 от 18.02.1982)
const RU_1981_1982_NO_FALLBACK_MSK = new Set([
  'RU-AD', 'RU-ARK', 'RU-CE', 'RU-CU', 'RU-DA', 'RU-IN', 'RU-IVA', 'RU-KB',
  'RU-KC', 'RU-KDA', 'RU-KL', 'RU-KOS', 'RU-LIP', 'RU-ME', 'RU-MO', 'RU-NEN',
  'RU-NIZ', 'RU-PNZ', 'RU-ROS', 'RU-RYA', 'RU-SE', 'RU-STA', 'RU-TA', 'RU-TAM',
  'RU-VLA', 'RU-VLG', 'RU-VOR', 'RU-YAR',
]);

// Тюменская область (+ ХМАО, ЯНАО): 01.10.1981 — 01.04.1982 на UTC+06:00 (МСК+3), возврат на МСК+2 с 01.04.1982
const RU_1981_1982_NO_FALLBACK_TYU = new Set(['RU-TYU', 'RU-KHM', 'RU-YAN']);

// Поволжье и регионы с локальными исключениями при отмене/возврате декретного времени (1991–1992)
const RU_1991_1992_DISPUTED = new Set([
  'RU-SAM', 'RU-SAR', 'RU-AST', 'RU-VGG', 'RU-KIR', 'RU-TA', 'RU-UD', 'RU-CE',
]);

export interface RegionalRuleEvaluation {
  readonly kind: 'override' | 'advisory';
  readonly offsetSeconds?: number;
  readonly stdOffsetSeconds?: number;
  readonly dstSaveSeconds?: number;
  readonly validFrom?: string;
  readonly validUntil?: string;
  readonly sourceLabelRu: string;
  readonly sourceLabelEn: string;
  readonly noteRu: string;
  readonly noteEn: string;
  readonly alternativeOffsetSeconds: number;
  readonly alternativeLabelRu: string;
  readonly alternativeLabelEn: string;
}

export function resolveIanaByIsoRegion(regionCode?: string): string | undefined {
  if (!regionCode) return undefined;
  return SINGLE_ZONE_RU_ISO_TO_IANA[regionCode.toUpperCase()];
}

export function evaluateRegionalRule(
  regionCode: string | undefined,
  canonicalIanaId: string,
  localDateStr: string, // YYYY-MM-DD
  baseOffsetSec: number,
  baseStdSec: number,
  baseDstSaveSec: number,
): RegionalRuleEvaluation | null {
  if (!regionCode) return null;
  const rc = regionCode.toUpperCase();
  const rName = RU_REGION_NAMES[rc] ?? { ru: rc, en: rc };

  // === КЛАСС A: Бесспорные постановления Совмина СССР ===

  // 1. Республика Коми (RU-KO): до 27.03.1988 жила в поясе МСК+1 (Пост. Совмина СССР № 5 от 04.01.1988)
  if (rc === 'RU-KO' && canonicalIanaId === 'Europe/Moscow') {
    if (localDateStr >= '1981-10-01' && localDateStr < '1982-04-01') {
      return {
        kind: 'override',
        offsetSeconds: 5 * 3600,
        stdOffsetSeconds: 5 * 3600,
        dstSaveSeconds: 0,
        validFrom: '1981-10-01',
        validUntil: '1982-04-01',
        sourceLabelRu: `Пост. Совмина СССР № 126 · ${rName.ru}`,
        sourceLabelEn: `USSR Act No. 126 · ${rName.en}`,
        noteRu: `${rName.ru}: осенью 1981 стрелки не переводились (действовало UTC+05:00 до 01.04.1982; Пост. Совмина СССР № 925 и № 126).`,
        noteEn: `${rName.en}: clocks stayed at UTC+05:00 from 1981-10-01 until 1982-04-01 (USSR Acts No. 925 & 126).`,
        alternativeOffsetSeconds: baseOffsetSec,
        alternativeLabelRu: 'Базовая IANA (МСК)',
        alternativeLabelEn: 'Base IANA (MSK)',
      };
    }
    if (localDateStr >= '1930-06-21' && localDateStr < '1988-03-27') {
      return {
        kind: 'override',
        offsetSeconds: baseOffsetSec + 3600,
        stdOffsetSeconds: baseStdSec + 3600,
        dstSaveSeconds: baseDstSaveSec,
        validFrom: localDateStr >= '1982-04-01' ? '1982-04-01' : '1930-06-21',
        validUntil: '1988-03-27',
        sourceLabelRu: `Пост. Совмина СССР № 5 (1988) · ${rName.ru}`,
        sourceLabelEn: `USSR Act No. 5 (1988) · ${rName.en}`,
        noteRu: `${rName.ru}: до 27.03.1988 регион жил в поясе МСК+1 (переведён на московское время Пост. Совмина СССР № 5 от 04.01.1988).`,
        noteEn: `${rName.en}: used MSK+1 until 1988-03-27 (moved to Moscow time by USSR Act No. 5 of 1988-01-04).`,
        alternativeOffsetSeconds: baseOffsetSec,
        alternativeLabelRu: 'Базовая IANA (МСК)',
        alternativeLabelEn: 'Base IANA (MSK)',
      };
    }
  }

  // 2. 28 областей и республик европейской части РСФСР: 01.10.1981 – 01.04.1982 на UTC+04:00 (МСК+1)
  if (
    RU_1981_1982_NO_FALLBACK_MSK.has(rc) &&
    canonicalIanaId === 'Europe/Moscow' &&
    localDateStr >= '1981-10-01' &&
    localDateStr < '1982-04-01'
  ) {
    return {
      kind: 'override',
      offsetSeconds: 4 * 3600,
      stdOffsetSeconds: 4 * 3600,
      dstSaveSeconds: 0,
      validFrom: '1981-10-01',
      validUntil: '1982-04-01',
      sourceLabelRu: `Пост. Совмина СССР № 126 · ${rName.ru}`,
      sourceLabelEn: `USSR Act No. 126 · ${rName.en}`,
      noteRu: `${rName.ru}: с 01.10.1981 по 01.04.1982 регион не переводил стрелки на зимнее время (действовало UTC+04:00, возврат на МСК — Пост. Совмина СССР № 126 от 18.02.1982).`,
      noteEn: `${rName.en}: stayed on UTC+04:00 from 1981-10-01 to 1982-04-01 without fall-back (reverted by USSR Act No. 126 of 1982-02-18).`,
      alternativeOffsetSeconds: baseOffsetSec,
      alternativeLabelRu: 'Базовая IANA (МСК +03:00)',
      alternativeLabelEn: 'Base IANA (MSK +03:00)',
    };
  }

  // 3. Тюменская область (+ ХМАО, ЯНАО): 01.10.1981 – 01.04.1982 на UTC+06:00 (МСК+3)
  if (
    RU_1981_1982_NO_FALLBACK_TYU.has(rc) &&
    canonicalIanaId === 'Asia/Yekaterinburg' &&
    localDateStr >= '1981-10-01' &&
    localDateStr < '1982-04-01'
  ) {
    return {
      kind: 'override',
      offsetSeconds: 6 * 3600,
      stdOffsetSeconds: 6 * 3600,
      dstSaveSeconds: 0,
      validFrom: '1981-10-01',
      validUntil: '1982-04-01',
      sourceLabelRu: `Пост. Совмина СССР № 126 · ${rName.ru}`,
      sourceLabelEn: `USSR Act No. 126 · ${rName.en}`,
      noteRu: `${rName.ru}: с 01.10.1981 по 01.04.1982 действовало UTC+06:00 (стрелки осенью 1981 не переводились; возврат на МСК+2 — Пост. Совмина СССР № 126).`,
      noteEn: `${rName.en}: stayed on UTC+06:00 from 1981-10-01 to 1982-04-01 (reverted to MSK+2 by USSR Act No. 126).`,
      alternativeOffsetSeconds: baseOffsetSec,
      alternativeLabelRu: 'Базовая IANA (+05:00)',
      alternativeLabelEn: 'Base IANA (+05:00)',
    };
  }

  // === КЛАСС B: Спорные периоды (НЕ перекрываем IANA втихую, даём кнопку-кандидат) ===

  // 4. Удмуртия (RU-UD) в 1982–1991: в IANA и ряде советских справочников расходятся данные (МСК vs МСК+1)
  if (rc === 'RU-UD' && localDateStr >= '1982-04-01' && localDateStr < '1991-03-31') {
    const altOff = baseOffsetSec >= 4 * 3600 + baseDstSaveSec ? baseOffsetSec - 3600 : baseOffsetSec + 3600;
    return {
      kind: 'advisory',
      sourceLabelRu: `IANA ${canonicalIanaId} (спорный период · ${rName.ru})`,
      sourceLabelEn: `IANA ${canonicalIanaId} (disputed era · ${rName.en})`,
      noteRu: `${rName.ru} (1982–1991): источники расходятся (часть справочников указывает МСК, часть — МСК+1). При сомнениях переключите смещение кнопкой ниже.`,
      noteEn: `${rName.en} (1982–1991): historical sources disagree between MSK and MSK+1. Compare the alternative offset below if needed.`,
      alternativeOffsetSeconds: altOff,
      alternativeLabelRu: 'Альтернатива (±1 ч)',
      alternativeLabelEn: 'Alternative (±1h)',
    };
  }

  // 5. Поволжье и регионы с локальными исключениями при реформе декретного времени 1991–1992
  if (
    RU_1991_1992_DISPUTED.has(rc) &&
    localDateStr >= '1991-03-31' &&
    localDateStr < '1992-03-29'
  ) {
    const altOff = baseOffsetSec + 3600;
    return {
      kind: 'advisory',
      sourceLabelRu: `IANA ${canonicalIanaId} (реформа 1991–1992 · ${rName.ru})`,
      sourceLabelEn: `IANA ${canonicalIanaId} (1991–1992 reform · ${rName.en})`,
      noteRu: `${rName.ru} (1991–1992): в год отмены и возврата декретного времени ряд регионов Поволжья применял локальные исключения. Сверьте вариант +1 ч при ректификации.`,
      noteEn: `${rName.en} (1991–1992): during the decree time repeal/restoration some Volga regions applied local exceptions. Check +1h if needed.`,
      alternativeOffsetSeconds: altOff,
      alternativeLabelRu: 'Вариант +1 ч (с декретным)',
      alternativeLabelEn: '+1h variant (with decree time)',
    };
  }

  return null;
}
