import {
  ALL_GRAHAS,
  type CalendarSystem,
  type GeoCoordinates,
} from '@jyotish/ephemeris-interface';
import { RASHIS } from './zodiac.ts';
import type { FullChartResult } from './chart.ts';

export const STORAGE_SCHEMA_VERSION = 1;

export interface SavedChartRecord {
  readonly id: string;
  readonly schemaVersion: number;
  readonly name: string;
  /** Локальная дата и время без смещения: "1986-07-14T14:25:00" */
  readonly localDateTime: string;
  readonly calendar: CalendarSystem;
  readonly locationName: string;
  readonly countryCode?: string;
  readonly coordinates: GeoCoordinates;
  readonly ianaTimezone: string;
  /** Смещение от UTC в минутах (например, Москва летом 1986 = +240) */
  readonly utcOffsetMinutes: number;
  readonly isManualOffset: boolean;
  readonly historicalNote?: string;
  readonly tags: readonly string[];
  readonly notes: string;
  readonly presetId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ParsedJhdData {
  readonly name: string;
  readonly localDateTime: string; // YYYY-MM-DDTHH:MM:SS
  readonly utcOffsetMinutes: number;
  readonly coordinates: GeoCoordinates;
  readonly locationName: string;
  readonly countryName: string;
}

/**
 * Конвертирует формат JHora ±DD.MMSS (градусы/часы + минуты/секунды в десятичной записи) в обычное десятичное число.
 * Пример: -37.3700 -> -37.616666..., 14.2530 -> 14.425
 */
export function parseJhdSexagesimal(raw: string): number {
  const trimmed = raw.trim();
  const sign = trimmed.startsWith('-') ? -1 : 1;
  const unsigned = trimmed.replace(/^[+-]/, '');
  const [intPart = '0', fracPart = ''] = unsigned.split('.');
  const padded = fracPart.padEnd(6, '0');
  const d = parseInt(intPart, 10) || 0;
  const m = parseInt(padded.slice(0, 2), 10) || 0;
  const s = parseInt(padded.slice(2, 4), 10) || 0;
  const sub = parseInt(padded.slice(4, 6), 10) || 0;
  return sign * (d + m / 60 + (s + sub / 100) / 3600);
}

export function formatJhdSexagesimal(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60);
  if (s === 60) {
    return `${sign}${d}.${String(m + 1).padStart(2, '0')}00`;
  }
  return `${sign}${d}.${String(m).padStart(2, '0')}${String(s).padStart(2, '0')}`;
}

/**
 * Парсер файлов .jhd (Jagannatha Hora).
 * Учитывает инвертированные знаки часового пояса и долготы в JHora (Восток = минус!).
 */
export function parseJhdFile(content: string, fallbackName = 'JHora Chart'): ParsedJhdData {
  const lines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  if (lines.length < 7) {
    throw new Error('Invalid .jhd file: expected at least 7 lines');
  }

  const month = parseInt(lines[0]!.trim(), 10);
  const day = parseInt(lines[1]!.trim(), 10);
  const year = parseInt(lines[2]!.trim(), 10);
  const timeHours = parseJhdSexagesimal(lines[3]!);

  // JHora stores East offsets as NEGATIVE (e.g. -5.3000 for UTC+5:30)
  const jhoraTzHours = parseJhdSexagesimal(lines[4]!);
  const utcOffsetMinutes = Math.round(-jhoraTzHours * 60);

  // JHora stores East longitude as NEGATIVE (e.g. -37.3700 for 37°37'E)
  const jhoraLon = parseJhdSexagesimal(lines[5]!);
  const longitude = -jhoraLon;
  const latitude = parseJhdSexagesimal(lines[6]!);
  const elevationMeters = lines[7] ? parseFloat(lines[7].trim()) || 0 : 0;

  const totalSec = Math.round(timeHours * 3600);
  const hh = Math.floor(totalSec / 3600) % 24;
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;

  const localDateTime =
    `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T` +
    `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;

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

/**
 * Экспорт карты в формат .jhd, совместимый с Jagannatha Hora.
 */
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

  // Invert signs for JHora convention (East = negative)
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

// Pure ES2023 Base64url (zero DOM/Node Buffer dependencies!)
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
    out.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) out.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 >= 0) out.push(((c2 & 3) << 6) | c3);
  }
  return new Uint8Array(out);
}

export interface SharedChartPayload {
  v: 1;
  n: string; // name
  dt: string; // localDateTime
  tz: number; // utcOffsetMinutes
  ia: string; // ianaTimezone
  lat: number;
  lon: number;
  loc: string;
  p: string; // presetId
}

export function encodeChartToHash(
  record: Pick<
    SavedChartRecord,
    'name' | 'localDateTime' | 'utcOffsetMinutes' | 'ianaTimezone' | 'coordinates' | 'locationName' | 'presetId'
  >,
  anonymize = false,
): string {
  const payload: SharedChartPayload = {
    v: 1,
    n: anonymize ? 'Натив' : record.name,
    dt: record.localDateTime,
    tz: record.utcOffsetMinutes,
    ia: record.ianaTimezone,
    lat: Number(record.coordinates.latitude.toFixed(4)),
    lon: Number(record.coordinates.longitude.toFixed(4)),
    loc: anonymize ? record.ianaTimezone : record.locationName,
    p: record.presetId,
  };
  return `chart=${encodeBase64Url(utf8ToBytes(JSON.stringify(payload)))}`;
}

export function decodeChartFromHash(hash: string): SharedChartPayload | null {
  const clean = hash.replace(/^#/, '');
  const match = clean.match(/(?:^|&)chart=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) return null;
  try {
    const parsed = JSON.parse(bytesToUtf8(decodeBase64Url(match[1]))) as SharedChartPayload;
    if (parsed.v !== 1 || !parsed.dt || typeof parsed.lat !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * ChartContextSerializer: собирает выверенный паспорт карты для копирования в буфер и вопроса внешнему ИИ.
 */
export function serializeChartForAi(
  chart: FullChartResult,
  meta: {
    name: string;
    localDateTime: string;
    locationName: string;
    utcOffsetMinutes: number;
    anonymize?: boolean;
    questionTemplate?: string;
  },
): string {
  const displayName = meta.anonymize ? 'Натив (обезличено)' : meta.name;
  const displayPlace = meta.anonymize
    ? `UTC${meta.utcOffsetMinutes >= 0 ? '+' : ''}${(meta.utcOffsetMinutes / 60).toFixed(2)}`
    : meta.locationName;

  const fmtDeg = (d: number) => {
    const deg = Math.floor(d);
    const min = Math.floor((d - deg) * 60);
    return `${String(deg).padStart(2, '0')}°${String(min).padStart(2, '0')}'`;
  };

  const lines: string[] = [
    `# Паспорт карты Джйотиш (точные расчёты Swiss Ephemeris)`,
    `- **Карта:** ${displayName}`,
    `- **Дата/время (локал):** ${meta.localDateTime} (${displayPlace})`,
    `- **Настройки:** пресет \`${chart.config.presetId}\`, аянамша \`${chart.config.ayanamsha}\` (${fmtDeg(chart.ayanamshaDeg)}), узлы \`${chart.config.nodeType}\`, год даш \`${chart.config.dashaYearLength}\``,
    `- **Лагна (D-1):** ${RASHIS[chart.lagna.signIndex]!.ru} ${fmtDeg(chart.lagna.degreeInSign)} (${chart.lagna.nakshatra.ru} п.${chart.lagna.pada})`,
    `- **Навамша-лагна (D-9):** ${RASHIS[chart.vargas.D9.lagnaSign]!.ru} | **Дашамша-лагна (D-10):** ${RASHIS[chart.vargas.D10.lagnaSign]!.ru}`,
    `- **Панчанга:** ${chart.panchanga.tithi.ru}, ${chart.panchanga.vara.ru} (${chart.panchanga.vara.sanskrit}), ${chart.panchanga.nakshatra.info.ru} п.${chart.panchanga.nakshatra.pada}, йога ${chart.panchanga.yoga.ru}, карана ${chart.panchanga.karana.ru}`,
    `- **Функционально для Лагны:** Йогакарака: ${chart.functionalNature.yogakarakas.join(', ') || 'нет'} | Мараки: ${chart.functionalNature.marakas.join(', ')} | Бадхакеша (${chart.functionalNature.badhakaHouse}-й дом): ${chart.functionalNature.badhakesha}`,
    ``,
    `## Положения грах (D-1 / Бхава-чалит / D-9 / D-10)`,
    `| Граха | Знак D-1 | Градусы | Дом | Чалит | D-9 | D-10 | Накшатра (пада) | Статусы |`,
    `| --- | --- | --- | --- | --- | --- | --- | --- | --- |`,
  ];

  for (const body of ALL_GRAHAS) {
    const g = chart.grahas[body];
    const chalitH = chart.chalit.grahaChalitHouse[body];
    const d9Sign = RASHIS[chart.vargas.D9.grahas[body].signIndex]!.ru;
    const d10Sign = RASHIS[chart.vargas.D10.grahas[body].signIndex]!.ru;
    const flags = [
      g.isRetrograde ? 'R' : '',
      g.isStationary ? 'S' : '',
      g.isCombust ? 'Сожж.' : '',
      g.isGandanta ? 'Ганданта' : '',
      g.isVargottama ? 'Варготтама' : '',
      g.dignity !== 'neutral' ? g.dignity : '',
    ]
      .filter(Boolean)
      .join(', ');
    lines.push(
      `| ${body} | ${RASHIS[g.signIndex]!.ru} | ${fmtDeg(g.degreeInSign)} | ${g.wholeSignHouse} | ${chalitH}${chalitH !== g.wholeSignHouse ? '*' : ''} | ${d9Sign} | ${d10Sign} | ${g.nakshatra.ru} (${g.pada}) | ${flags || '—'} |`,
    );
  }

  lines.push('', '## Вимшоттари-даша (Махадаши)');
  for (const md of chart.vimshottari.mahadashas) {
    lines.push(`- **${md.lord}:** ${md.startDate} — ${md.endDate}`);
  }

  if (meta.questionTemplate) {
    lines.push('', '## Запрос', meta.questionTemplate);
  } else {
    lines.push(
      '',
      '## Запрос',
      'Опирайся строго на приведённые выше расчётные положения (не пересчитывай карту самостоятельно) и указывай ссылки на классические трактаты джйотиш (БПХШ, Пхаладипика, Саравали) там, где приводишь правила.',
    );
  }

  return lines.join('\n');
}
