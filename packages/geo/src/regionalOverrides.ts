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
  'RU-AD': 'Europe/Moscow',
  'RU-ARK': 'Europe/Moscow',
  'RU-BEL': 'Europe/Moscow',
  'RU-BRY': 'Europe/Moscow',
  'RU-CE': 'Europe/Moscow',
  'RU-CU': 'Europe/Moscow',
  'RU-DA': 'Europe/Moscow',
  'RU-IN': 'Europe/Moscow',
  'RU-IVA': 'Europe/Moscow',
  'RU-KB': 'Europe/Moscow',
  'RU-KC': 'Europe/Moscow',
  'RU-KDA': 'Europe/Moscow',
  'RU-KL': 'Europe/Moscow',
  'RU-KLU': 'Europe/Moscow',
  'RU-KO': 'Europe/Moscow',
  'RU-KOS': 'Europe/Moscow',
  'RU-KR': 'Europe/Moscow',
  'RU-KRS': 'Europe/Moscow',
  'RU-LEN': 'Europe/Moscow',
  'RU-LIP': 'Europe/Moscow',
  'RU-ME': 'Europe/Moscow',
  'RU-MO': 'Europe/Moscow',
  'RU-MOS': 'Europe/Moscow',
  'RU-MOW': 'Europe/Moscow',
  'RU-MUR': 'Europe/Moscow',
  'RU-NEN': 'Europe/Moscow',
  'RU-NGR': 'Europe/Moscow',
  'RU-NIZ': 'Europe/Moscow',
  'RU-ORL': 'Europe/Moscow',
  'RU-PNZ': 'Europe/Moscow',
  'RU-PSK': 'Europe/Moscow',
  'RU-ROS': 'Europe/Moscow',
  'RU-RYA': 'Europe/Moscow',
  'RU-SE': 'Europe/Moscow',
  'RU-SMO': 'Europe/Moscow',
  'RU-SPE': 'Europe/Moscow',
  'RU-STA': 'Europe/Moscow',
  'RU-TA': 'Europe/Moscow',
  'RU-TAM': 'Europe/Moscow',
  'RU-TUL': 'Europe/Moscow',
  'RU-TVE': 'Europe/Moscow',
  'RU-VLA': 'Europe/Moscow',
  'RU-VLG': 'Europe/Moscow',
  'RU-VOR': 'Europe/Moscow',
  'RU-YAR': 'Europe/Moscow',
  'RU-KIR': 'Europe/Kirov',
  'RU-VGG': 'Europe/Volgograd',
  'RU-AST': 'Europe/Astrakhan',
  'RU-SAM': 'Europe/Samara',
  'RU-UD': 'Europe/Samara',
  'RU-SAR': 'Europe/Saratov',
  'RU-ULY': 'Europe/Ulyanovsk',
  'RU-BA': 'Asia/Yekaterinburg',
  'RU-CHE': 'Asia/Yekaterinburg',
  'RU-KGN': 'Asia/Yekaterinburg',
  'RU-KHM': 'Asia/Yekaterinburg',
  'RU-ORE': 'Asia/Yekaterinburg',
  'RU-PER': 'Asia/Yekaterinburg',
  'RU-SVE': 'Asia/Yekaterinburg',
  'RU-TYU': 'Asia/Yekaterinburg',
  'RU-YAN': 'Asia/Yekaterinburg',
  'RU-OMS': 'Asia/Omsk',
  'RU-NVS': 'Asia/Novosibirsk',
  'RU-AL': 'Asia/Barnaul',
  'RU-ALT': 'Asia/Barnaul',
  'RU-TOM': 'Asia/Tomsk',
  'RU-KEM': 'Asia/Novokuznetsk',
  'RU-KK': 'Asia/Krasnoyarsk',
  'RU-KYA': 'Asia/Krasnoyarsk',
  'RU-TY': 'Asia/Krasnoyarsk',
  'RU-BU': 'Asia/Irkutsk',
  'RU-IRK': 'Asia/Irkutsk',
  'RU-ZAB': 'Asia/Chita',
  'RU-AMU': 'Asia/Yakutsk',
  'RU-KHA': 'Asia/Vladivostok',
  'RU-PRI': 'Asia/Vladivostok',
  'RU-YEV': 'Asia/Vladivostok',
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
  'RU-AD',
  'RU-ARK',
  'RU-CE',
  'RU-CU',
  'RU-DA',
  'RU-IN',
  'RU-IVA',
  'RU-KB',
  'RU-KC',
  'RU-KDA',
  'RU-KL',
  'RU-KOS',
  'RU-LIP',
  'RU-ME',
  'RU-MO',
  'RU-NEN',
  'RU-NIZ',
  'RU-PNZ',
  'RU-ROS',
  'RU-RYA',
  'RU-SE',
  'RU-STA',
  'RU-TA',
  'RU-TAM',
  'RU-VLA',
  'RU-VLG',
  'RU-VOR',
  'RU-YAR',
]);

// Тюменская область (+ ХМАО, ЯНАО): 01.10.1981 — 01.04.1982 на UTC+06:00 (МСК+3), возврат на МСК+2 с 01.04.1982
const RU_1981_1982_NO_FALLBACK_TYU = new Set(['RU-TYU', 'RU-KHM', 'RU-YAN']);

// Поволжье и регионы с локальными исключениями при отмене/возврате декретного времени (1991–1992)
const RU_1991_1992_DISPUTED = new Set([
  'RU-SAM',
  'RU-SAR',
  'RU-AST',
  'RU-VGG',
  'RU-KIR',
  'RU-TA',
  'RU-UD',
  'RU-CE',
]);

// Крупные зоны США, где IANA применяет DST до федерального Uniform Time Act (1966)
const US_PRE_1967_DST_ZONES = new Set([
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Detroit',
  'America/Indiana/Indianapolis',
  'America/Kentucky/Louisville',
  'America/Menominee',
  'America/Boise',
  'America/Anchorage',
]);

// Крупные зоны Канады, где DST до 1970 часто зависел от провинции/муниципалитета
const CA_PRE_1970_DST_ZONES = new Set([
  'America/Toronto',
  'America/Montreal',
  'America/Winnipeg',
  'America/Edmonton',
  'America/Vancouver',
  'America/Halifax',
  'America/St_Johns',
  'America/Moncton',
]);

// Исторические пояса Китайской Республики (1918–1949) для регионов вне +08:00
const CN_1918_1949_BELTS: Readonly<
  Record<string, { offsetSec: number; nameRu: string; nameEn: string }>
> = {
  'CN-HL': { offsetSec: 8.5 * 3600, nameRu: 'Чанбайское (+08:30)', nameEn: 'Changbai (+08:30)' },
  'CN-JL': { offsetSec: 8.5 * 3600, nameRu: 'Чанбайское (+08:30)', nameEn: 'Changbai (+08:30)' },
  'CN-SC': {
    offsetSec: 7 * 3600,
    nameRu: 'Ганьсу-Сычуань (+07:00)',
    nameEn: 'Gansu-Sichuan (+07:00)',
  },
  'CN-CQ': {
    offsetSec: 7 * 3600,
    nameRu: 'Ганьсу-Сычуань (+07:00)',
    nameEn: 'Gansu-Sichuan (+07:00)',
  },
  'CN-GS': {
    offsetSec: 7 * 3600,
    nameRu: 'Ганьсу-Сычуань (+07:00)',
    nameEn: 'Gansu-Sichuan (+07:00)',
  },
  'CN-QH': {
    offsetSec: 7 * 3600,
    nameRu: 'Ганьсу-Сычуань (+07:00)',
    nameEn: 'Gansu-Sichuan (+07:00)',
  },
  'CN-XZ': {
    offsetSec: 6 * 3600,
    nameRu: 'Тибет / Синьцзян (+06:00)',
    nameEn: 'Tibet / Xinjiang (+06:00)',
  },
  'CN-XJ': { offsetSec: 5.5 * 3600, nameRu: 'Куньлуньское (+05:30)', nameEn: 'Kunlun (+05:30)' },
};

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
  const rc = regionCode ? regionCode.toUpperCase() : '';
  const rName = rc ? (RU_REGION_NAMES[rc] ?? { ru: rc, en: rc }) : { ru: '', en: '' };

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
    const altOff =
      baseOffsetSec >= 4 * 3600 + baseDstSaveSec ? baseOffsetSec - 3600 : baseOffsetSec + 3600;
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
    rc &&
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

  // === КЛАСС B (МИР): Глобальные исторические «слепые пятна» IANA tzdb ===

  // 6. США (1919–1966, кроме обязательного федерального War Time 1942-02-09 – 1945-09-30)
  const isUsZone = rc.startsWith('US-') || US_PRE_1967_DST_ZONES.has(canonicalIanaId);
  const isUsWarTime = localDateStr >= '1942-02-09' && localDateStr <= '1945-09-30';
  if (
    isUsZone &&
    !isUsWarTime &&
    localDateStr >= '1919-01-01' &&
    localDateStr < '1967-01-01' &&
    baseDstSaveSec > 0
  ) {
    return {
      kind: 'advisory',
      sourceLabelRu: `IANA ${canonicalIanaId} (США до Uniform Time Act 1966)`,
      sourceLabelEn: `IANA ${canonicalIanaId} (US pre-1966 Uniform Time Act)`,
      noteRu:
        'США до 1967 года: единого федерального закона о летнем времени не было — штаты и города решали индивидуально. Если в месте рождения часы не переводили, выберите стандартное время ниже.',
      noteEn:
        'US prior to 1967: before the Uniform Time Act of 1966, states and towns opted into DST independently. Switch to standard time below if DST was not observed locally.',
      alternativeOffsetSeconds: baseStdSec,
      alternativeLabelRu: 'Без летнего (−1 ч)',
      alternativeLabelEn: 'No DST (−1h)',
    };
  }

  // 7. Канада (1919–1969, кроме военного времени 1942–1945)
  const isCaZone = rc.startsWith('CA-') || CA_PRE_1970_DST_ZONES.has(canonicalIanaId);
  if (
    isCaZone &&
    !isUsWarTime &&
    localDateStr >= '1919-01-01' &&
    localDateStr < '1970-01-01' &&
    baseDstSaveSec > 0
  ) {
    return {
      kind: 'advisory',
      sourceLabelRu: `IANA ${canonicalIanaId} (Канада до 1970)`,
      sourceLabelEn: `IANA ${canonicalIanaId} (Canada pre-1970)`,
      noteRu:
        'Канада до 1970 года: переход на летнее время часто определялся на уровне провинций и муниципалитетов. При сомнениях сверьте вариант без летнего времени.',
      noteEn:
        'Canada prior to 1970: DST observance often varied by province or municipality. Compare standard time below if unsure.',
      alternativeOffsetSeconds: baseStdSec,
      alternativeLabelRu: 'Без летнего (−1 ч)',
      alternativeLabelEn: 'No DST (−1h)',
    };
  }

  // 8. Индия — Бомбей / Махараштра (1906–1955): параллельное Bombay Time (+04:51)
  if (
    canonicalIanaId === 'Asia/Kolkata' &&
    rc === 'IN-MH' &&
    localDateStr >= '1906-01-01' &&
    localDateStr <= '1955-12-31'
  ) {
    return {
      kind: 'advisory',
      sourceLabelRu: 'IANA Asia/Kolkata · Махараштра / Бомбей',
      sourceLabelEn: 'IANA Asia/Kolkata · Maharashtra / Bombay',
      noteRu:
        'Бомбей (1906–1955): параллельно с IST (+05:30) муниципалитет и часть учреждений Бомбея официально использовали Bombay Time (+04:51) вплоть до 1955 года.',
      noteEn:
        'Bombay (1906–1955): alongside IST (+05:30), Bombay officially retained local Bombay Time (+04:51) in many civic records until 1955.',
      alternativeOffsetSeconds: 4 * 3600 + 51 * 60,
      alternativeLabelRu: 'Bombay Time',
      alternativeLabelEn: 'Bombay Time',
    };
  }

  // 9. Индия — Калькутта / Зап. Бенгалия (1906–1948): параллельное Calcutta Time (+05:53:20)
  if (
    canonicalIanaId === 'Asia/Kolkata' &&
    rc === 'IN-WB' &&
    localDateStr >= '1906-01-01' &&
    localDateStr <= '1948-12-31'
  ) {
    return {
      kind: 'advisory',
      sourceLabelRu: 'IANA Asia/Kolkata · Зап. Бенгалия / Калькутта',
      sourceLabelEn: 'IANA Asia/Kolkata · West Bengal / Calcutta',
      noteRu:
        'Калькутта (1906–1948): параллельно с IST (+05:30) в Калькутте официально применялось местное Calcutta Time (+05:53:20) вплоть до 1948 года.',
      noteEn:
        'Calcutta (1906–1948): alongside IST (+05:30), Calcutta officially used local Calcutta Time (+05:53:20) until 1948.',
      alternativeOffsetSeconds: 5 * 3600 + 53 * 60 + 20,
      alternativeLabelRu: 'Calcutta Time',
      alternativeLabelEn: 'Calcutta Time',
    };
  }

  // 10. Китай — Синьцзян (с 1949 по наст. время): двойной стандарт Пекин (+08:00) vs Синьцзян (+06:00)
  if ((rc === 'CN-XJ' || canonicalIanaId === 'Asia/Urumqi') && localDateStr >= '1949-10-01') {
    const isBeijing = baseOffsetSec >= 7 * 3600;
    const altOff = isBeijing ? 6 * 3600 : 8 * 3600;
    return {
      kind: 'advisory',
      sourceLabelRu: `IANA ${canonicalIanaId} · Синьцзян`,
      sourceLabelEn: `IANA ${canonicalIanaId} · Xinjiang`,
      noteRu:
        'Синьцзян (Китай): официально действует пекинское время (+08:00), однако в быту и на местах широко используется время Синьцзяна (+06:00). Уточните, по каким часам записано рождение.',
      noteEn:
        'Xinjiang (China): Beijing Time (+08:00) is official nationwide, while Xinjiang Time (+06:00) is widely used locally. Verify which clock was recorded.',
      alternativeOffsetSeconds: altOff,
      alternativeLabelRu: isBeijing ? 'Время Синьцзяна' : 'Пекинское время',
      alternativeLabelEn: isBeijing ? 'Xinjiang Time' : 'Beijing Time',
    };
  }

  // 11. Китайская Республика (1918–1949): эпоха 5 часовых поясов
  if (
    (canonicalIanaId === 'Asia/Shanghai' || canonicalIanaId === 'Asia/Urumqi') &&
    rc &&
    rc in CN_1918_1949_BELTS &&
    localDateStr >= '1918-01-01' &&
    localDateStr < '1949-10-01'
  ) {
    const belt = CN_1918_1949_BELTS[rc]!;
    if (belt.offsetSec !== baseOffsetSec) {
      return {
        kind: 'advisory',
        sourceLabelRu: `IANA ${canonicalIanaId} (Китай 1918–1949 · 5 поясов)`,
        sourceLabelEn: `IANA ${canonicalIanaId} (China 1918–1949 · 5 zones)`,
        noteRu: `Китай (1918–1949): до введения единого пекинского времени в 1949 году страна делилась на 5 часовых поясов; для данного региона действовал пояс ${belt.nameRu}.`,
        noteEn: `China (1918–1949): prior to 1949 unification China used 5 standard zones; this region belonged to ${belt.nameEn}.`,
        alternativeOffsetSeconds: belt.offsetSec,
        alternativeLabelRu: belt.nameRu.split(' (')[0]!,
        alternativeLabelEn: belt.nameEn.split(' (')[0]!,
      };
    }
  }

  // 12. Европа в годы Второй мировой (Франция 1940–1942, Италия 1943–1945, Германия 1945–1949)
  if (
    canonicalIanaId === 'Europe/Paris' &&
    localDateStr >= '1940-06-14' &&
    localDateStr <= '1942-11-11'
  ) {
    return {
      kind: 'advisory',
      sourceLabelRu: 'IANA Europe/Paris (Франция 1940–1942)',
      sourceLabelEn: 'IANA Europe/Paris (France 1940–1942)',
      noteRu:
        'Франция (1940–1942): оккупированная зона (Париж) и Свободная зона (Виши) жили с разницей в 1 час. Если рождение было на юге (Свободная зона), проверьте вариант −1 ч.',
      noteEn:
        'France (1940–1942): Occupied Zone (Paris) and Free Zone (Vichy) differed by 1 hour. For southern France births, check the −1h option.',
      alternativeOffsetSeconds: baseOffsetSec - 3600,
      alternativeLabelRu: 'Свободная зона (−1 ч)',
      alternativeLabelEn: 'Free Zone (−1h)',
    };
  }

  if (
    canonicalIanaId === 'Europe/Rome' &&
    localDateStr >= '1943-09-10' &&
    localDateStr <= '1945-05-02'
  ) {
    const altOff = baseDstSaveSec > 0 ? baseStdSec : baseOffsetSec + 3600;
    return {
      kind: 'advisory',
      sourceLabelRu: 'IANA Europe/Rome (Италия 1943–1945)',
      sourceLabelEn: 'IANA Europe/Rome (Italy 1943–1945)',
      noteRu:
        'Италия (1943–1945): в годы разделения страны север и юг переводили стрелки по разным правилам. При сомнениях сверьте альтернативный вариант.',
      noteEn:
        'Italy (1943–1945): northern and southern Italy followed different wartime clock rules. Compare the alternative offset if needed.',
      alternativeOffsetSeconds: altOff,
      alternativeLabelRu: baseDstSaveSec > 0 ? 'Без летнего (−1 ч)' : 'Военное летнее (+1 ч)',
      alternativeLabelEn: baseDstSaveSec > 0 ? 'Standard (−1h)' : 'Wartime DST (+1h)',
    };
  }

  if (
    canonicalIanaId === 'Europe/Berlin' &&
    localDateStr >= '1945-05-08' &&
    localDateStr <= '1949-10-02'
  ) {
    return {
      kind: 'advisory',
      sourceLabelRu: 'IANA Europe/Berlin (Германия 1945–1949)',
      sourceLabelEn: 'IANA Europe/Berlin (Germany 1945–1949)',
      noteRu:
        'Германия (1945–1949): Берлин и советская зона оккупации в ряде периодов опережали западные зоны на 1 час (включая двойное летнее время 1947). Проверьте вариант для западной зоны.',
      noteEn:
        'Germany (1945–1949): Berlin / Soviet zone occasionally ran 1 hour ahead of the Western occupation zones. Check the −1h option for West Germany births.',
      alternativeOffsetSeconds: baseOffsetSec - 3600,
      alternativeLabelRu: 'Западная зона (−1 ч)',
      alternativeLabelEn: 'Western Zone (−1h)',
    };
  }

  return null;
}
