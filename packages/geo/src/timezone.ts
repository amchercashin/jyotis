export interface CompactTzZone {
  /** [initialOffsetMinutes, initialIsDst (0|1)] */
  readonly i: readonly [number, number];
  /** Delta-encoded transition unix timestamps (seconds) */
  readonly t: readonly number[];
  /** Offset in minutes after each transition */
  readonly o: readonly number[];
  /** isDst flag (0|1) after each transition */
  readonly d: readonly number[];
}

export interface TzDatabase {
  readonly version: string;
  readonly zones: Readonly<Record<string, CompactTzZone>>;
  readonly aliases: Readonly<Record<string, string>>;
}

export interface TimezoneResolution {
  readonly ianaId: string;
  readonly canonicalId: string;
  readonly utcOffsetMinutes: number;
  readonly isDst: boolean;
  readonly isAmbiguousDst: boolean;
  readonly ambiguousOffsets?: readonly { utcOffsetMinutes: number; isDst: boolean }[];
  readonly isNonExistentGap: boolean;
  readonly historicalConfidence: 'high' | 'review_recommended' | 'lmt_fallback';
  readonly historicalNote?: string;
}

const USSR_CIS_ZONES = new Set([
  'Europe/Moscow',
  'Europe/Samara',
  'Europe/Kaliningrad',
  'Europe/Volgograd',
  'Europe/Saratov',
  'Europe/Astrakhan',
  'Europe/Ulyanovsk',
  'Europe/Kirov',
  'Asia/Yekaterinburg',
  'Asia/Omsk',
  'Asia/Novosibirsk',
  'Asia/Barnaul',
  'Asia/Tomsk',
  'Asia/Novokuznetsk',
  'Asia/Krasnoyarsk',
  'Asia/Irkutsk',
  'Asia/Chita',
  'Asia/Yakutsk',
  'Asia/Vladivostok',
  'Asia/Magadan',
  'Asia/Sakhalin',
  'Asia/Kamchatka',
  'Asia/Anadyr',
  'Europe/Minsk',
  'Europe/Kyiv',
  'Europe/Kiev',
  'Asia/Almaty',
  'Asia/Qyzylorda',
  'Asia/Tashkent',
  'Asia/Tbilisi',
  'Asia/Yerevan',
  'Asia/Baku',
]);

/**
 * Вычисляет локальное среднее солнечное время (LMT) в минутах от UTC.
 */
export function computeLmtOffsetMinutes(longitudeDeg: number): number {
  return Math.round(longitudeDeg * 4);
}

/**
 * Преобразует "YYYY-MM-DDTHH:MM:SS" в "наивный" Unix timestamp (как если бы дата была в UTC).
 */
function parseLocalToNaiveUnixSec(localDateTime: string): {
  year: number;
  naiveSec: number;
} {
  const [datePart = '2000-01-01', timePart = '12:00:00'] = localDateTime.split('T');
  const [yStr = '2000', mStr = '1', dStr = '1'] = datePart.split('-');
  const [hStr = '12', minStr = '0', sStr = '0'] = timePart.split(':');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const day = parseInt(dStr, 10);
  const hour = parseInt(hStr, 10) || 0;
  const minute = parseInt(minStr, 10) || 0;
  const second = Math.floor(parseFloat(sStr) || 0);

  // Pure Gregorian days-since-1970-01-01 (Howard Hinnant algorithm, zero Date timezone bugs)
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor((y >= 0 ? y : y - 399) / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  const daysSinceEpoch = era * 146097 + doe - 719468;

  const naiveSec = daysSinceEpoch * 86400 + hour * 3600 + minute * 60 + second;
  return { year, naiveSec };
}

function getHistoricalWarning(
  canonicalId: string,
  year: number,
): { confidence: 'high' | 'review_recommended'; note?: string } {
  if (USSR_CIS_ZONES.has(canonicalId)) {
    if (year >= 1917 && year < 1981) {
      return {
        confidence: 'review_recommended',
        note: 'СССР (1917–1980): декретное время и сдвиги областных поясов — сверьте UTC-смещение при необходимости.',
      };
    }
    if (year >= 1981 && year <= 1991) {
      return {
        confidence: 'review_recommended',
        note: 'СССР (1981–1991): сезонные переводы и отмена/возврат декретного времени — проверьте летнее время.',
      };
    }
    if (year >= 2011 && year <= 2014 && canonicalId.startsWith('Europe/Moscow') || (year >= 2011 && year <= 2014 && USSR_CIS_ZONES.has(canonicalId) && !canonicalId.includes('Kyiv') && !canonicalId.includes('Minsk'))) {
      return {
        confidence: 'review_recommended',
        note: 'РФ (2011–2014): действовало постоянное летнее время (реформа отменена в октябре 2014).',
      };
    }
  }
  if (year < 1970) {
    return {
      confidence: 'review_recommended',
      note: 'Историческая дата до 1970 года: IANA tzdb (backzone) может требовать ручной проверки для малых регионов.',
    };
  }
  return { confidence: 'high' };
}

/**
 * Определяет точное смещение UTC (в минутах) для локального времени рождения по IANA tzdb (с backzone).
 * Выявляет неоднозначный час при переводе часов назад (fall-back DST) и исторические зоны риска.
 */
export function resolveTimezone(
  db: TzDatabase,
  ianaId: string,
  localDateTime: string,
  fallbackLongitude?: number,
): TimezoneResolution {
  const canonicalId = db.aliases[ianaId] ?? ianaId;
  const zone = db.zones[canonicalId];
  const { year, naiveSec } = parseLocalToNaiveUnixSec(localDateTime);

  if (!zone) {
    const lmt =
      fallbackLongitude !== undefined
        ? computeLmtOffsetMinutes(fallbackLongitude)
        : 0;
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: lmt,
      isDst: false,
      isAmbiguousDst: false,
      isNonExistentGap: false,
      historicalConfidence: 'lmt_fallback',
      historicalNote: `Таймзона "${ianaId}" не найдена в базе — применён расчёт по LMT.`,
    };
  }

  // Reconstruct absolute timestamps and find all intervals covering naiveSec
  const n = zone.t.length;
  const transitions: number[] = new Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += zone.t[i]!;
    transitions[i] = acc;
  }

  const matches: { utcOffsetMinutes: number; isDst: boolean }[] = [];

  // Check each interval [startUtc, endUtc) -> local [startUtc + off, endUtc + off)
  for (let i = -1; i < n; i++) {
    const offMin = i === -1 ? zone.i[0] : zone.o[i]!;
    const isDst = (i === -1 ? zone.i[1] : zone.d[i]!) === 1;
    const offSec = offMin * 60;
    const startLocal = i === -1 ? -Infinity : transitions[i]! + offSec;
    const endLocal = i + 1 < n ? transitions[i + 1]! + offSec : Infinity;

    if (naiveSec >= startLocal && naiveSec < endLocal) {
      matches.push({ utcOffsetMinutes: offMin, isDst });
    }
  }

  const warn = getHistoricalWarning(canonicalId, year);

  if (matches.length >= 2) {
    const first = matches[0]!;
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: first.utcOffsetMinutes,
      isDst: first.isDst,
      isAmbiguousDst: true,
      ambiguousOffsets: matches,
      isNonExistentGap: false,
      historicalConfidence: 'review_recommended',
      historicalNote:
        'Неоднозначный час перевода стрелок назад: это локальное время наступало дважды (до и после перевода). Выберите нужное смещение.',
    };
  }

  if (matches.length === 1) {
    const m = matches[0]!;
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: m.utcOffsetMinutes,
      isDst: m.isDst,
      isAmbiguousDst: false,
      isNonExistentGap: false,
      historicalConfidence: warn.confidence,
      ...(warn.note ? { historicalNote: warn.note } : {}),
    };
  }

  // Non-existent spring-forward gap: use offset immediately after the transition
  let afterIdx = 0;
  for (let i = 0; i < n; i++) {
    if (transitions[i]! + zone.o[i]! * 60 > naiveSec) {
      afterIdx = i;
      break;
    }
  }
  const offMin = zone.o[afterIdx] ?? zone.i[0];
  const isDst = (zone.d[afterIdx] ?? zone.i[1]) === 1;

  return {
    ianaId,
    canonicalId,
    utcOffsetMinutes: offMin,
    isDst,
    isAmbiguousDst: false,
    isNonExistentGap: true,
    historicalConfidence: 'review_recommended',
    historicalNote:
      'Попадание в пропущенный час перевода стрелок вперёд (летнее время) — уточните точное время рождения.',
  };
}
