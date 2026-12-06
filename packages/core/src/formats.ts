import {
  ALL_GRAHAS,
  type AyanamshaId,
  type CalendarSystem,
  type CelestialBody,
  type DashaYearLength,
  type GeoCoordinates,
} from '@jyotish/ephemeris-interface';
import { RASHIS } from './zodiac.ts';
import { findActiveVimshottariChainFromSummary } from './dasha.ts';
import type { FullChartResult } from './chart.ts';

export const STORAGE_SCHEMA_VERSION = 1;

export interface SavedChartRecord {
  readonly id: string;
  readonly schemaVersion: number;
  readonly name: string;
  readonly localDateTime: string;
  readonly calendar: CalendarSystem;
  readonly locationName: string;
  readonly countryCode?: string;
  /** ISO 3166-2 region code (e.g. 'RU-TA', 'RU-KO') for regional historical timezone rules */
  readonly regionCode?: string;
  readonly coordinates: GeoCoordinates;
  readonly ianaTimezone: string;
  readonly utcOffsetMinutes: number;
  readonly isManualOffset: boolean;
  readonly historicalNote?: string;
  readonly tags: readonly string[];
  readonly notes: string;
  readonly presetId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt?: string;
  /**
   * Content fingerprint stamped ONLY on auto-seeded starter demo charts.
   * Cleared automatically when a user edits/saves a chart so user data is never
   * overwritten when built-in library/starter charts are updated in newer versions.
   */
  readonly seedFingerprint?: string;
}

export interface ParsedJhdData {
  readonly name: string;
  readonly localDateTime: string;
  readonly utcOffsetMinutes: number;
  readonly coordinates: GeoCoordinates;
  readonly locationName: string;
  readonly countryName: string;
}

export function parseJhdSexagesimal(raw: string): number {
  const trimmed = raw.trim();
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) {
    throw new Error(`Invalid JHD sexagesimal value: "${raw}"`);
  }
  const sign = trimmed.startsWith('-') ? -1 : 1;
  const unsigned = trimmed.replace(/^[+-]/, '');
  const [intPart = '0', fracPart = ''] = unsigned.split('.');
  const padded = fracPart.padEnd(6, '0');
  const d = parseInt(intPart, 10);
  const m = parseInt(padded.slice(0, 2), 10);
  const s = parseInt(padded.slice(2, 4), 10);
  const sub = parseInt(padded.slice(4, 6), 10);
  return sign * (d + m / 60 + (s + sub / 100) / 3600);
}

export function formatJhdSexagesimal(value: number): string {
  const sign = value < 0 ? '-' : '';
  const totalSec = Math.round(Math.abs(value) * 3600);
  const d = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${sign}${d}.${String(m).padStart(2, '0')}${String(s).padStart(2, '0')}`;
}

function addOneGregorianDay(
  year: number,
  month: number,
  day: number,
): [number, number, number] {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let y = year;
  let m = month;
  let d = day + 1;
  if (d > daysInMonth[m - 1]!) {
    d = 1;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return [y, m, d];
}

export function parseJhdFile(content: string, fallbackName = 'JHora Chart'): ParsedJhdData {
  const lines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  if (lines.length < 7) {
    throw new Error('Invalid .jhd file: expected at least 7 lines');
  }

  let month = parseInt(lines[0]!.trim(), 10);
  let day = parseInt(lines[1]!.trim(), 10);
  let year = parseInt(lines[2]!.trim(), 10);
  if (
    !Number.isInteger(month) || month < 1 || month > 12 ||
    !Number.isInteger(day) || day < 1 || day > 31 ||
    !Number.isInteger(year) || year < 1 || year > 9999
  ) {
    throw new Error(`Invalid .jhd date: ${lines[2]}-${lines[0]}-${lines[1]}`);
  }

  const timeHours = parseJhdSexagesimal(lines[3]!);
  const jhoraTzHours = parseJhdSexagesimal(lines[4]!);
  const utcOffsetMinutes = Math.round(-jhoraTzHours * 60);
  if (utcOffsetMinutes < -840 || utcOffsetMinutes > 840) {
    throw new Error(`Invalid .jhd timezone offset: ${utcOffsetMinutes} min`);
  }

  const jhoraLon = parseJhdSexagesimal(lines[5]!);
  const longitude = -jhoraLon;
  const latitude = parseJhdSexagesimal(lines[6]!);
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new Error(`Invalid .jhd coordinates: lat=${latitude}, lon=${longitude}`);
  }
  const elevationMeters = lines[7] ? parseFloat(lines[7].trim()) || 0 : 0;

  let totalSec = Math.round(timeHours * 3600);
  if (totalSec < 0) totalSec = 0;
  if (totalSec >= 86400) {
    [year, month, day] = addOneGregorianDay(year, month, day);
    totalSec -= 86400;
  }
  const hh = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;

  const localDateTime =
    `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T` +
    `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;

  // Handle both JHora v7 (12-13 lines) and v8 (14+ lines) city/country layout
  const locationName = (lines[12] ?? '').trim();
  const countryName = (lines[13] ?? '').trim();

  return {
    name: fallbackName.replace(/\.jhd$/i, ''),
    localDateTime,
    utcOffsetMinutes,
    coordinates: { latitude, longitude, elevationMeters },
    locationName,
    countryName,
  };
}

export function serializeToJhd(data: {
  localDateTime: string;
  utcOffsetMinutes: number;
  coordinates: GeoCoordinates;
  locationName?: string;
  countryName?: string;
}): string {
  const [datePart = '2000-01-01', timePart = '12:00:00'] = data.localDateTime.split('T');
  const [yStr = '2000', mStr = '1', dStr = '1'] = datePart.split('-');
  const [hStr = '12', minStr = '0', sStr = '0'] = timePart.split(':');

  const hours =
    (parseInt(hStr, 10) || 0) +
    (parseInt(minStr, 10) || 0) / 60 +
    (parseInt(sStr, 10) || 0) / 3600;

  const jhoraTz = formatJhdSexagesimal(-data.utcOffsetMinutes / 60);
  const jhoraLon = formatJhdSexagesimal(-data.coordinates.longitude);
  const jhoraLat = formatJhdSexagesimal(data.coordinates.latitude);
  const elev = (data.coordinates.elevationMeters ?? 0).toFixed(6);

  return [
    String(parseInt(mStr, 10)),
    String(parseInt(dStr, 10)),
    String(parseInt(yStr, 10)),
    formatJhdSexagesimal(hours),
    jhoraTz,
    jhoraLon,
    jhoraLat,
    elev,
    '0.000000',
    '0.000000',
    '0',
    '0',
    data.locationName ?? '',
    data.countryName ?? '',
    '0',
    '',
  ].join('\r\n');
}

// Pure ES2023 Base64url (zero DOM/Node Buffer dependencies)
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8ToBytes(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const low = str.charCodeAt(++i);
      code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
    }
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return new Uint8Array(bytes);
}

function bytesToUtf8(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b0 = bytes[i++]!;
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      const b1 = bytes[i++]!;
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0) {
      const b1 = bytes[i++]!;
      const b2 = bytes[i++]!;
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    } else {
      const b1 = bytes[i++]!;
      const b2 = bytes[i++]!;
      const b3 = bytes[i++]!;
      const cp =
        (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) -
        0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return out;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]!;
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    out += B64_CHARS[b0 >> 2]!;
    out += B64_CHARS[((b0 & 3) << 4) | (b1 >> 4)]!;
    if (i + 1 < bytes.length) out += B64_CHARS[((b1 & 15) << 2) | (b2 >> 6)]!;
    if (i + 2 < bytes.length) out += B64_CHARS[b2 & 63]!;
  }
  return out;
}

function decodeBase64Url(str: string): Uint8Array {
  const clean = str.replace(/=+$/, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i]!);
    const c1 = B64_CHARS.indexOf(clean[i + 1]!);
    const c2 = i + 2 < clean.length ? B64_CHARS.indexOf(clean[i + 2]!) : -1;
    const c3 = i + 3 < clean.length ? B64_CHARS.indexOf(clean[i + 3]!) : -1;
    if (c0 < 0 || c1 < 0) throw new Error('Invalid base64url');
    out.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) out.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 >= 0) out.push(((c2 & 3) << 6) | c3);
  }
  return new Uint8Array(out);
}

export interface SharedChartPayload {
  v: 1;
  n: string;
  dt: string;
  tz: number;
  ia: string;
  rc?: string;
  lat: number;
  lon: number;
  loc: string;
  p: string;
}

const ISO_DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;

export function encodeChartToHash(
  record: Pick<
    SavedChartRecord,
    'name' | 'localDateTime' | 'utcOffsetMinutes' | 'ianaTimezone' | 'regionCode' | 'coordinates' | 'locationName' | 'presetId'
  >,
  anonymize = false,
  locale: 'ru' | 'en' = 'ru',
): string {
  // In anonymized mode, round coordinates to 0.1° (~11 km, preserves Lagna within ~2' while protecting exact hospital/address)
  const precision = anonymize ? 1 : 4;
  const payload: SharedChartPayload = {
    v: 1,
    n: anonymize ? (locale === 'ru' ? 'Натив' : 'Native') : record.name,
    dt: record.localDateTime,
    tz: record.utcOffsetMinutes,
    ia: anonymize ? 'UTC' : record.ianaTimezone,
    ...(!anonymize && record.regionCode ? { rc: record.regionCode } : {}),
    lat: Number(record.coordinates.latitude.toFixed(precision)),
    lon: Number(record.coordinates.longitude.toFixed(precision)),
    loc: anonymize ? (locale === 'ru' ? 'Обезличено' : 'Anonymized') : record.locationName,
    p: record.presetId,
  };
  return `chart=${encodeBase64Url(utf8ToBytes(JSON.stringify(payload)))}`;
}

export function decodeChartFromHash(hash: string): SharedChartPayload | null {
  const clean = hash.replace(/^#/, '');
  const match = clean.match(/(?:^|&)chart=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) return null;
  try {
    const p = JSON.parse(bytesToUtf8(decodeBase64Url(match[1]))) as Partial<SharedChartPayload>;
    if (
      p.v !== 1 ||
      typeof p.n !== 'string' ||
      typeof p.dt !== 'string' ||
      !ISO_DT_RE.test(p.dt) ||
      typeof p.lat !== 'number' || !Number.isFinite(p.lat) || p.lat < -90 || p.lat > 90 ||
      typeof p.lon !== 'number' || !Number.isFinite(p.lon) || p.lon < -180 || p.lon > 180 ||
      typeof p.tz !== 'number' || !Number.isFinite(p.tz) || p.tz < -840 || p.tz > 840 ||
      typeof p.ia !== 'string' ||
      typeof p.loc !== 'string' ||
      typeof p.p !== 'string'
    ) {
      return null;
    }
    return p as SharedChartPayload;
  } catch {
    return null;
  }
}

const GRAHA_LABEL: Record<
  CelestialBody,
  { ru: string; en: string; sanskritRu: string; sanskritEn: string }
> = {
  Sun: { ru: 'Солнце', en: 'Sun', sanskritRu: 'Сурья', sanskritEn: 'Surya' },
  Moon: { ru: 'Луна', en: 'Moon', sanskritRu: 'Чандра', sanskritEn: 'Chandra' },
  Mars: { ru: 'Марс', en: 'Mars', sanskritRu: 'Мангала', sanskritEn: 'Mangala' },
  Mercury: { ru: 'Меркурий', en: 'Mercury', sanskritRu: 'Будха', sanskritEn: 'Budha' },
  Jupiter: { ru: 'Юпитер', en: 'Jupiter', sanskritRu: 'Гуру', sanskritEn: 'Guru' },
  Venus: { ru: 'Венера', en: 'Venus', sanskritRu: 'Шукра', sanskritEn: 'Shukra' },
  Saturn: { ru: 'Сатурн', en: 'Saturn', sanskritRu: 'Шани', sanskritEn: 'Shani' },
  Rahu: { ru: 'Раху', en: 'Rahu', sanskritRu: 'Раху', sanskritEn: 'Rahu' },
  Ketu: { ru: 'Кету', en: 'Ketu', sanskritRu: 'Кету', sanskritEn: 'Ketu' },
};

const DIGNITY_LABEL = {
  ru: {
    localized: {
      exalted: 'Экзальтация',
      moolatrikona: 'Мулатрикона',
      own: 'Свой знак',
      debilitated: 'Падение',
      neutral: '',
    },
    sanskrit: {
      exalted: 'Учча',
      moolatrikona: 'Мулатрикона',
      own: 'Свакшетра',
      debilitated: 'Нича',
      neutral: '',
    },
  },
  en: {
    localized: {
      exalted: 'Exalted',
      moolatrikona: 'Moolatrikona',
      own: 'Own Sign',
      debilitated: 'Debilitated',
      neutral: '',
    },
    sanskrit: {
      exalted: 'Uccha',
      moolatrikona: 'Moolatrikona',
      own: 'Svakshetra',
      debilitated: 'Neecha',
      neutral: '',
    },
  },
} as const;

const AYANAMSHA_LABEL: Record<AyanamshaId, string> = {
  lahiri_standard: 'Standard Lahiri',
  lahiri_true_chitrapaksha: 'True Chitrapaksha',
  raman: 'B.V. Raman',
  krishnamurti: 'Krishnamurti (KP)',
  pushya_paksha: 'Pushya Paksha',
  fagan_bradley: 'Fagan / Bradley',
};

const DASHA_YEAR_LABEL: Record<DashaYearLength, { ru: string; en: string }> = {
  tropical_365_2425: { ru: '365.2425 дн.', en: '365.2425 days' },
  solar_360_deg: { ru: '360° солнечн.', en: '360° solar' },
  savana_360_days: { ru: '360 дн. (Савана)', en: '360 days (Savana)' },
  sidereal_365_25636: { ru: '365.25636 дн.', en: '365.25636 days' },
};

const PRESET_LABEL: Record<string, { ru: string; en: string }> = {
  classic_ru: { ru: 'Классика (Astro.Expert / Vedic-Horo)', en: 'Classic (Astro.Expert / Vedic-Horo)' },
  jhora_sjc: { ru: 'JHora / SJC', en: 'JHora / SJC' },
  custom: { ru: 'Пользовательский', en: 'Custom' },
};

const DASHA_LEVEL_LABEL = {
  ru: ['', 'Махадаша', 'Антардаша', 'Пратьянтардаша', 'Сукшмадаша', 'Пранадаша'],
  en: ['', 'Mahadasha', 'Antardasha', 'Pratyantardasha', 'Sookshmadasha', 'Pranadasha'],
} as const;

export function serializeChartForAi(
  chart: FullChartResult,
  meta: {
    name: string;
    localDateTime: string;
    locationName: string;
    utcOffsetMinutes: number;
    locale?: 'ru' | 'en';
    terminology?: 'localized' | 'sanskrit';
    nowJdUt?: number;
    anonymize?: boolean;
    questionTemplate?: string;
    /** Необязательный список верифицированных йог со ссылками (из @jyotish/rules) */
    yogasSummary?: readonly string[];
  },
): string {
  const lang = meta.locale ?? 'ru';
  const style = meta.terminology ?? 'localized';
  const ru = lang === 'ru';
  const displayName = meta.anonymize
    ? ru ? 'Натив (обезличено)' : 'Native (Anonymized)'
    : meta.name;
  const offSign = meta.utcOffsetMinutes >= 0 ? '+' : '-';
  const offAbs = Math.abs(meta.utcOffsetMinutes);
  const offStr = `UTC${offSign}${String(Math.floor(offAbs / 60)).padStart(2, '0')}:${String(offAbs % 60).padStart(2, '0')}`;
  const displayPlace = meta.anonymize ? offStr : `${meta.locationName} (${offStr})`;

  const fmtDeg = (d: number) => {
    const rawTotalMin = Math.round(d * 60);
    const totalMin = d >= 0 && d < 30 ? Math.min(29 * 60 + 59, rawTotalMin) : rawTotalMin;
    const deg = Math.floor(totalMin / 60);
    const min = totalMin % 60;
    return `${String(deg).padStart(2, '0')}°${String(min).padStart(2, '0')}'`;
  };

  const gName = (body: CelestialBody) => {
    const g = GRAHA_LABEL[body];
    if (style === 'sanskrit') return ru ? g.sanskritRu : g.sanskritEn;
    return ru ? g.ru : g.en;
  };

  const rName = (idx: number) => {
    const r = RASHIS[idx]!;
    if (style === 'sanskrit') return ru ? r.sanskritRu : r.sanskritEn;
    return ru ? r.ru : r.en;
  };

  const presetLabel = (PRESET_LABEL[chart.config.presetId] ?? PRESET_LABEL.custom)![lang];
  const ayanamshaLabel = AYANAMSHA_LABEL[chart.config.ayanamsha];
  const nodesLabel =
    chart.config.nodeType === 'true'
      ? ru ? 'Истинные узлы' : 'True Nodes'
      : ru ? 'Средние узлы' : 'Mean Nodes';
  const dashaYearLabel = DASHA_YEAR_LABEL[chart.config.dashaYearLength][lang];
  const padaPrefix = ru ? 'п.' : 'p.';
  const varaSanskrit = ru ? chart.panchanga.vara.sanskritRu : chart.panchanga.vara.sanskritEn;
  const varaDisplay =
    style === 'sanskrit'
      ? `${varaSanskrit} (${chart.panchanga.vara[lang]})`
      : `${chart.panchanga.vara[lang]} (${varaSanskrit})`;

  const lines: string[] = [
    ru
      ? `# Паспорт карты Джйотиш (точные расчёты Swiss Ephemeris)`
      : `# Jyotish Chart Passport (Verified Swiss Ephemeris Calculations)`,
    `- **${ru ? 'Карта' : 'Chart'}:** ${displayName}`,
    `- **${ru ? 'Дата/время' : 'Date/Time'}:** ${meta.localDateTime} · ${displayPlace}`,
    ru
      ? `- **Настройки:** пресет «${presetLabel}», аянамша ${ayanamshaLabel} (${fmtDeg(chart.ayanamshaDeg)}), ${nodesLabel}, год даши ${dashaYearLabel}`
      : `- **Settings:** preset "${presetLabel}", ayanamsha ${ayanamshaLabel} (${fmtDeg(chart.ayanamshaDeg)}), ${nodesLabel}, dasha year ${dashaYearLabel}`,
    `- **${ru ? 'Лагна (D-1)' : 'Lagna (D-1)'}:** ${rName(chart.lagna.signIndex)} ${fmtDeg(chart.lagna.degreeInSign)} (${chart.lagna.nakshatra[lang]} ${padaPrefix}${chart.lagna.pada})`,
    ru
      ? `- **D-9 Лагна:** ${rName(chart.vargas.D9.lagnaSign)} | **D-10 Лагна:** ${rName(chart.vargas.D10.lagnaSign)}`
      : `- **D-9 Lagna:** ${rName(chart.vargas.D9.lagnaSign)} | **D-10 Lagna:** ${rName(chart.vargas.D10.lagnaSign)}`,
    `- **${ru ? 'Панчанга' : 'Panchanga'}:** ${chart.panchanga.tithi[lang]}, ${varaDisplay}, ${chart.panchanga.nakshatra.info[lang]} ${padaPrefix}${chart.panchanga.nakshatra.pada}, ${chart.panchanga.yoga[lang]}, ${chart.panchanga.karana[lang]}`,
    ru
      ? `- **Функционально:** Йогакарака: ${chart.functionalNature.yogakarakas.map(gName).join(', ') || 'нет'} | Мараки: ${chart.functionalNature.marakas.map(gName).join(', ')} | Бадхакеша (${chart.functionalNature.badhakaHouse}-й дом): ${gName(chart.functionalNature.badhakesha)}`
      : `- **Functional:** Yogakaraka: ${chart.functionalNature.yogakarakas.map(gName).join(', ') || 'none'} | Marakas: ${chart.functionalNature.marakas.map(gName).join(', ')} | Badhakesha (House ${chart.functionalNature.badhakaHouse}): ${gName(chart.functionalNature.badhakesha)}`,
  ];

  if (chart.panchanga.gulika || chart.panchanga.mandi) {
    const parts: string[] = [];
    if (chart.panchanga.gulika) {
      parts.push(
        `${ru ? 'Гулика' : 'Gulika'}: ${rName(chart.panchanga.gulika.signIndex)} ${fmtDeg(chart.panchanga.gulika.degreeInSign)}`,
      );
    }
    if (chart.panchanga.mandi) {
      parts.push(
        `${ru ? 'Манди' : 'Mandi'}: ${rName(chart.panchanga.mandi.signIndex)} ${fmtDeg(chart.panchanga.mandi.degreeInSign)}`,
      );
    }
    lines.push(`- **${ru ? 'Упаграхи' : 'Upagrahas'}:** ${parts.join(' | ')}`);
  }

  if (chart.planetaryWars.length > 0) {
    lines.push(
      `- **${ru ? 'Граха-юддха (планетная война)' : 'Graha Yuddha (Planetary War)'}:** ${chart.planetaryWars
        .map((w) => `${gName(w.winner)} > ${gName(w.loser)} (Δ${w.separationDeg.toFixed(2)}°)`)
        .join('; ')}`,
    );
  }

  lines.push(
    '',
    ru ? `## Положения грах (D-1 / Чалит / D-9 / D-10)` : `## Graha Placements (D-1 / Chalit / D-9 / D-10)`,
    ru
      ? `| Граха | Знак D-1 | Град. | Дом | Чалит | D-9 | D-10 | Накшатра | Статусы |`
      : `| Graha | D-1 Sign | Deg | H | Ch | D-9 | D-10 | Nakshatra | Status |`,
    `| --- | --- | --- | --- | --- | --- | --- | --- | --- |`,
  );

  for (const body of ALL_GRAHAS) {
    const g = chart.grahas[body];
    const chalitH = chart.chalit.grahaChalitHouse[body];
    const d9Sign = rName(chart.vargas.D9.grahas[body].signIndex);
    const d10Sign = rName(chart.vargas.D10.grahas[body].signIndex);
    const flags = [
      g.isRetrograde && body !== 'Rahu' && body !== 'Ketu' ? 'R' : '',
      g.isStationary ? 'S' : '',
      g.isCombust ? (ru ? 'Сожж.' : 'Combust') : '',
      g.isGandanta ? (ru ? 'Ганданта' : 'Gandanta') : '',
      g.isVargottama ? (ru ? 'Варготтама' : 'Vargottama') : '',
      DIGNITY_LABEL[lang][style][g.dignity],
    ]
      .filter(Boolean)
      .join(', ');
    lines.push(
      `| ${gName(body)} | ${rName(g.signIndex)} | ${fmtDeg(g.degreeInSign)} | ${g.wholeSignHouse} | ${chalitH}${chalitH !== g.wholeSignHouse ? '*' : ''} | ${d9Sign} | ${d10Sign} | ${g.nakshatra[lang]} (${g.pada}) | ${flags || '—'} |`,
    );
  }

  if (meta.nowJdUt !== undefined) {
    const active = findActiveVimshottariChainFromSummary(
      chart.vimshottari,
      chart.jdUt,
      meta.nowJdUt,
      3,
    );
    if (active.length > 0) {
      lines.push(
        '',
        ru ? '## Текущие активные периоды Вимшоттари' : '## Active Vimshottari Periods (Now)',
        ...active.map(
          (p) =>
            `- **${DASHA_LEVEL_LABEL[lang][p.level]} — ${gName(p.lord)}:** ${p.startDate} — ${p.endDate}`,
        ),
      );
    }
  }

  lines.push('', ru ? '## Вимшоттари-даша (Махадаши)' : '## Vimshottari Mahadashas');
  for (const md of chart.vimshottari.mahadashas) {
    lines.push(`- **${gName(md.lord)}:** ${md.startDate} — ${md.endDate}`);
  }

  if (meta.yogasSummary && meta.yogasSummary.length > 0) {
    lines.push(
      '',
      ru ? '## Верифицированные йоги и связи карты' : '## Verified Yogas & Planetary Links',
      ...meta.yogasSummary.map((line) => `- ${line}`),
    );
  }

  lines.push(
    '',
    ru ? '## Запрос' : '## Question',
    meta.questionTemplate ??
      (ru
        ? 'Опирайся строго на приведённые выше расчётные положения (не пересчитывай карту самостоятельно) и указывай ссылки на классические трактаты джйотиш (БПХШ, Пхаладипика, Саравали) там, где приводишь правила.'
        : 'Rely strictly on the verified positions above (do not recalculate the chart) and cite classical Jyotish treatises (BPHS, Phaladeepika, Saravali) whenever referencing rules.'),
  );

  return lines.join('\n');
}
