import type {
  AyanamshaId,
  CalendarSystem,
  CalculationConfig,
  GeoCoordinates,
} from '@jyotish/ephemeris-interface';
import {
  getDaysInMonth,
  isCalendarSystem,
  isValidIsoLocalDateTime,
  toAutoLocalDateTime,
} from './calendar.ts';
import { parseCustomConfig } from './config.ts';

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
