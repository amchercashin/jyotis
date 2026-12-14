import {
  ALL_GRAHAS,
  type AyanamshaId,
  type CalendarSystem,
  type CalculationConfig,
  type CelestialBody,
  type DashaYearLength,
  type GeoCoordinates,
} from '@jyotish/ephemeris-interface';
import {
  getDaysInMonth,
  isCalendarSystem,
  isValidIsoLocalDateTime,
  toAutoLocalDateTime,
} from './calendar.ts';
import { parseCustomConfig } from './config.ts';
import { charaKarakas, RASHIS } from './zodiac.ts';
import {
  findActiveVimshottariChainFromSummary,
  periodLocalTimeToJd,
  jdUtToLocalDateTime,
} from './dasha.ts';
import { assessChartSensitivity } from './sensitivity.ts';
import { formatDms, type FullChartResult } from './chart.ts';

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
  readonly folder?: string;
  readonly tags: readonly string[];
  readonly notes: string;
  readonly presetId: string;
  /** Present for custom settings. Older backups only recorded the preset label. */
  readonly calcConfig?: CalculationConfig;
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
  if (m >= 60 || s >= 60 || !Number.isFinite(d)) throw new Error('Invalid JHD minutes or seconds');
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

function addOneCalendarDay(year: number, month: number, day: number): [number, number, number] {
  if (year === 1582 && month === 10 && day === 4) return [1582, 10, 15];
  let y = year;
  let m = month;
  let d = day + 1;
  if (d > getDaysInMonth(year, month)) {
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

  if (!lines.slice(0, 3).every((line) => /^\d+$/.test(line.trim()))) {
    throw new Error('Invalid .jhd date');
  }
  let month = parseInt(lines[0]!.trim(), 10);
  let day = parseInt(lines[1]!.trim(), 10);
  let year = parseInt(lines[2]!.trim(), 10);
  if (
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > getDaysInMonth(year, month) ||
    !Number.isInteger(year) ||
    year < 1 ||
    year > 9999 ||
    (year === 1582 && month === 10 && day >= 5 && day <= 14)
  ) {
    throw new Error(`Invalid .jhd date: ${lines[2]}-${lines[0]}-${lines[1]}`);
  }

  const timeHours = parseJhdSexagesimal(lines[3]!);
  const jhoraTzHours = parseJhdSexagesimal(lines[4]!);
  const utcOffsetMinutes = Math.round(-jhoraTzHours * 3600) / 60;
  if (utcOffsetMinutes < -840 || utcOffsetMinutes > 840) {
    throw new Error(`Invalid .jhd timezone offset: ${utcOffsetMinutes} min`);
  }

  const jhoraLon = parseJhdSexagesimal(lines[5]!);
  const longitude = -jhoraLon;
  const latitude = parseJhdSexagesimal(lines[6]!);
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new Error(`Invalid .jhd coordinates: lat=${latitude}, lon=${longitude}`);
  }
  const elevationMeters = Number(lines[7]?.trim() || 0);
  if (!Number.isFinite(elevationMeters) || elevationMeters < -500 || elevationMeters > 12000) {
    throw new Error('Invalid .jhd elevation');
  }

  let totalSec = Math.round(timeHours * 3600);
  if (timeHours < 0 || timeHours > 24) throw new Error('Invalid .jhd birth time');
  if (totalSec >= 86400) {
    [year, month, day] = addOneCalendarDay(year, month, day);
    if (year > 9999) throw new Error('Invalid .jhd birth date');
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

function roundedLocation(coordinates: GeoCoordinates) {
  return {
    latitude: Number(coordinates.latitude.toFixed(1)),
    longitude: Number(coordinates.longitude.toFixed(1)),
  };
}

export function serializeToJhd(data: {
  localDateTime: string;
  utcOffsetMinutes: number;
  coordinates: GeoCoordinates;
  locationName?: string;
  countryName?: string;
  hideIdentity?: boolean;
  calendar?: CalendarSystem;
}): string {
  const portable = toAutoLocalDateTime(data.localDateTime, data.calendar);
  if (!isValidIsoLocalDateTime(portable)) throw new Error('Invalid .jhd date');
  const [datePart = '2000-01-01', timePart = '12:00:00'] = portable.split('T');
  const [yStr = '2000', mStr = '1', dStr = '1'] = datePart.split('-');
  const [hStr = '12', minStr = '0', sStr = '0'] = timePart.split(':');

  const hours =
    (parseInt(hStr, 10) || 0) + (parseInt(minStr, 10) || 0) / 60 + (parseInt(sStr, 10) || 0) / 3600;

  const jhoraTz = formatJhdSexagesimal(-data.utcOffsetMinutes / 60);
  const coords: GeoCoordinates = data.hideIdentity
    ? roundedLocation(data.coordinates)
    : data.coordinates;
  const jhoraLon = formatJhdSexagesimal(-coords.longitude);
  const jhoraLat = formatJhdSexagesimal(coords.latitude);
  const elev = (coords.elevationMeters ?? 0).toFixed(6);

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
    data.hideIdentity ? '' : (data.locationName ?? '').replace(/[\r\n]+/g, ' '),
    data.hideIdentity ? '' : (data.countryName ?? '').replace(/[\r\n]+/g, ' '),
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
        (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) - 0x10000;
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
  c?: CalendarSystem;
  el?: number;
  cfg?: CalculationConfig;
}

export function encodeChartToHash(
  record: Pick<
    SavedChartRecord,
    | 'name'
    | 'localDateTime'
    | 'utcOffsetMinutes'
    | 'ianaTimezone'
    | 'regionCode'
    | 'coordinates'
    | 'locationName'
    | 'presetId'
  > &
    Partial<Pick<SavedChartRecord, 'calendar' | 'calcConfig'>>,
  anonymize = false,
  locale: 'ru' | 'en' = 'ru',
): string {
  // Keep exact positions for normal links. In anonymized links hide precise location.
  const cfg = record.presetId === 'custom' ? parseCustomConfig(record.calcConfig) : null;
  const coords = anonymize ? roundedLocation(record.coordinates) : record.coordinates;
  const payload: SharedChartPayload = {
    v: 1,
    n: anonymize ? (locale === 'ru' ? 'Натив' : 'Native') : record.name,
    dt: record.localDateTime,
    tz: record.utcOffsetMinutes,
    ia: anonymize ? 'UTC' : record.ianaTimezone,
    ...(!anonymize && record.regionCode ? { rc: record.regionCode } : {}),
    lat: coords.latitude,
    lon: coords.longitude,
    ...(!anonymize && record.coordinates.elevationMeters !== undefined
      ? { el: record.coordinates.elevationMeters }
      : {}),
    ...(record.calendar && record.calendar !== 'auto' ? { c: record.calendar } : {}),
    ...(cfg ? { cfg } : {}),
    loc: anonymize ? (locale === 'ru' ? 'Обезличено' : 'Anonymized') : record.locationName,
    p: record.presetId,
  };
  return `chart=${encodeBase64Url(utf8ToBytes(JSON.stringify(payload)))}`;
}

export function decodeChartFromHash(hash: string): SharedChartPayload | null {
  const clean = hash.replace(/^#/, '');
  const match = clean.match(/(?:^|&)chart=([A-Za-z0-9_-]{1,16384})(?:&|$)/);
  if (!match?.[1]) return null;
  try {
    const p = JSON.parse(bytesToUtf8(decodeBase64Url(match[1]))) as Partial<SharedChartPayload>;
    if (
      p.v !== 1 ||
      typeof p.n !== 'string' ||
      typeof p.dt !== 'string' ||
      !isValidIsoLocalDateTime(p.dt, p.c) ||
      (p.c !== undefined && !isCalendarSystem(p.c)) ||
      (p.el !== undefined && (!Number.isFinite(p.el) || p.el < -500 || p.el > 12000)) ||
      (p.rc !== undefined && (typeof p.rc !== 'string' || p.rc.length > 16)) ||
      typeof p.lat !== 'number' ||
      !Number.isFinite(p.lat) ||
      p.lat < -90 ||
      p.lat > 90 ||
      typeof p.lon !== 'number' ||
      !Number.isFinite(p.lon) ||
      p.lon < -180 ||
      p.lon > 180 ||
      typeof p.tz !== 'number' ||
      !Number.isFinite(p.tz) ||
      p.tz < -840 ||
      p.tz > 840 ||
      typeof p.ia !== 'string' ||
      typeof p.loc !== 'string' ||
      typeof p.p !== 'string'
    ) {
      return null;
    }
    const cfg = parseCustomConfig(p.cfg);
    if (p.cfg !== undefined && (p.p !== 'custom' || !cfg)) return null;
    return {
      v: 1,
      n: p.n,
      dt: p.dt,
      tz: p.tz,
      ia: p.ia,
      lat: p.lat,
      lon: p.lon,
      loc: p.loc,
      p: p.p,
      ...(p.rc ? { rc: p.rc } : {}),
      ...(p.c ? { c: p.c } : {}),
      ...(p.el !== undefined ? { el: p.el } : {}),
      ...(cfg ? { cfg } : {}),
    };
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

const AYANAMSHA_LABEL: Record<AyanamshaId, { ru: string; en: string }> = {
  lahiri_standard: { ru: 'Лахири', en: 'Standard Lahiri' },
  lahiri_true_chitrapaksha: { ru: 'Истинная Читрапакша', en: 'True Chitrapaksha' },
  raman: { ru: 'Б. В. Раман', en: 'B.V. Raman' },
  krishnamurti: { ru: 'Кришнамурти (KP)', en: 'Krishnamurti (KP)' },
  pushya_paksha: { ru: 'Пушья-пакша', en: 'Pushya Paksha' },
  fagan_bradley: { ru: 'Фейган / Брэдли', en: 'Fagan / Bradley' },
};

export function formatAyanamshaName(id: AyanamshaId, locale: 'ru' | 'en'): string {
  return AYANAMSHA_LABEL[id][locale];
}

const DASHA_YEAR_LABEL: Record<DashaYearLength, { ru: string; en: string }> = {
  tropical_365_2425: { ru: '365.2425 дн.', en: '365.2425 days' },
  solar_360_deg: { ru: '360° солнечн.', en: '360° solar' },
  savana_360_days: { ru: '360 дн. (Савана)', en: '360 days (Savana)' },
  sidereal_365_25636: { ru: '365.25636 дн.', en: '365.25636 days' },
};

const PRESET_LABEL: Record<string, { ru: string; en: string }> = {
  classic_ru: {
    ru: 'Классика (Astro.Expert / Vedic-Horo)',
    en: 'Classic (Astro.Expert / Vedic-Horo)',
  },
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
    calendar?: CalendarSystem;
    corridorMinutes?: number;
    eventLocalTime?: string;
    eventOffsetMinutes?: number;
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
    ? ru
      ? 'Натив (обезличено)'
      : 'Native (Anonymized)'
    : meta.name;
  const offsetLabel = (minutes: number) => {
    const offSign = minutes >= 0 ? '+' : '-';
    const offSec = Math.round(Math.abs(minutes) * 60);
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      `UTC${offSign}${pad(Math.floor(offSec / 3600))}:${pad(Math.floor((offSec % 3600) / 60))}` +
      (offSec % 60 ? ':' + pad(offSec % 60) : '')
    );
  };
  const offStr = offsetLabel(meta.utcOffsetMinutes);
  const displayPlace = meta.anonymize ? offStr : `${meta.locationName} (${offStr})`;
  const fmtDeg = (d: number) => formatDms(d >= 0 && d < 30 ? Math.min(30 - 1 / 3600, d) : d);
  const karakas = charaKarakas(chart.grahas, chart.config.charaKarakaScheme);
  const calendar =
    meta.calendar === 'julian' ||
    (meta.calendar !== 'gregorian' && meta.localDateTime.slice(0, 10) < '1582-10-15')
      ? ru
        ? 'юлианский календарь'
        : 'Julian calendar'
      : ru
        ? 'григорианский календарь'
        : 'Gregorian calendar';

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
  const ayanamshaLabel = formatAyanamshaName(chart.config.ayanamsha, lang);
  const nodesLabel =
    chart.config.nodeType === 'true'
      ? ru
        ? 'Истинные узлы'
        : 'True Nodes'
      : ru
        ? 'Средние узлы'
        : 'Mean Nodes';
  const dashaYearLabel = DASHA_YEAR_LABEL[chart.config.dashaYearLength][lang];
  const padaPrefix = ru ? 'п.' : 'p.';
  const varaSanskrit = ru ? chart.panchanga.vara.sanskritRu : chart.panchanga.vara.sanskritEn;
  const varaDisplay =
    style === 'sanskrit'
      ? `${varaSanskrit} (${chart.panchanga.vara[lang]})`
      : `${chart.panchanga.vara[lang]} (${varaSanskrit})`;

  const lines: string[] = [
    ru ? `# Паспорт карты Джйотиш (Swiss Ephemeris)` : `# Jyotish Chart Passport (Swiss Ephemeris)`,
    `- **${ru ? 'Карта' : 'Chart'}:** ${displayName}`,
    `- **${ru ? 'Дата/время' : 'Date/Time'}:** ${meta.localDateTime} · ${calendar} · ${displayPlace}`,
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

  const roles = ALL_GRAHAS.flatMap((b) => (karakas[b] ? [karakas[b] + ' ' + gName(b)] : []));
  lines.push(
    `- **${ru ? 'Чара-караки' : 'Chara karakas'} (${chart.config.charaKarakaScheme}):** ${roles.join(', ')}`,
  );
  if (meta.corridorMinutes && chart.sensitivity) {
    const stability = assessChartSensitivity(chart.sensitivity, meta.corridorMinutes);
    lines.push(
      ru
        ? `- **Устойчивость при ±${meta.corridorMinutes} мин:** ${stability.summaryRu}`
        : `- **Birth time sensitivity ±${meta.corridorMinutes} min:** ${stability.summaryEn}`,
    );
  }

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
    ru
      ? `## Положения грах (D-1 / Чалит / D-9 / D-10)`
      : `## Graha Placements (D-1 / Chalit / D-9 / D-10)`,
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

  const eventOffset = meta.eventOffsetMinutes ?? meta.utcOffsetMinutes;
  const periodDate = (jd: number) => jdUtToLocalDateTime(jd, eventOffset).dateTime;
  const target =
    meta.eventLocalTime !== undefined
      ? periodLocalTimeToJd(meta.eventLocalTime, eventOffset)
      : meta.nowJdUt;
  const active =
    target == null
      ? []
      : findActiveVimshottariChainFromSummary(chart.vimshottari, chart.jdUt, target, 3);
  if (active.length > 0) {
    lines.push(
      '',
      meta.eventLocalTime
        ? `## ${ru ? 'Вимшоттари на дату' : 'Vimshottari at'} ${meta.eventLocalTime.replace('T', ' ')} ${offsetLabel(eventOffset)}`
        : (ru ? '## Текущие активные периоды Вимшоттари' : '## Active Vimshottari Periods (Now)') +
            ' · ' +
            offsetLabel(eventOffset),
      ...active.map(
        (p) =>
          `- **${DASHA_LEVEL_LABEL[lang][p.level]} — ${gName(p.lord)}:** ${periodDate(p.startJd)} — ${periodDate(p.endJd)}`,
      ),
    );
  } else if (meta.eventLocalTime !== undefined) {
    lines.push(
      '',
      ru
        ? 'Период для заданной даты не определён.'
        : 'No period is available for the selected date.',
    );
  }
  lines.push(
    '',
    (ru ? '## Вимшоттари-даша (Махадаши)' : '## Vimshottari Mahadashas') +
      ' · ' +
      offsetLabel(eventOffset),
  );
  for (const md of chart.vimshottari.mahadashas) {
    lines.push(
      `- **${gName(md.lord)}:** ${periodDate(md.startJd).slice(0, 10)} — ${periodDate(md.endJd).slice(0, 10)}`,
    );
  }

  if (meta.yogasSummary && meta.yogasSummary.length > 0) {
    lines.push(
      '',
      ru
        ? '## Йоги и связи, найденные по правилам программы'
        : '## Yogas and links detected by the program',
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

  lines.push(
    ru
      ? 'Разделяй данные карты и интерпретацию. Учитывай чувствительность ко времени рождения. Если не можешь проверить текст или номер шлоки, прямо укажи это. Не придумывай цитаты и источники.'
      : 'Separate chart data from interpretation. Consider birth time sensitivity. Flag any missing or unverified passage or verse number. Never invent quotations or sources.',
  );
  return lines.join('\n');
}
