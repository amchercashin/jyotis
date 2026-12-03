export interface CompactTzZone {
  /** [initialOffsetSeconds, initialIsDst (0|1)] */
  readonly i: readonly [number, number];
  /** Delta-encoded transition unix timestamps (seconds) */
  readonly t: readonly number[];
  /** Offset in seconds after each transition (preserves exact LMT seconds pre-1919) */
  readonly o: readonly number[];
  /** isDst flag (0|1) after each transition */
  readonly d: readonly number[];
}

export interface TzDatabase {
  readonly version: string;
  readonly unit?: 'seconds' | 'minutes';
  readonly zones: Readonly<Record<string, CompactTzZone>>;
  readonly aliases: Readonly<Record<string, string>>;
}

export interface TimezoneResolution {
  readonly ianaId: string;
  readonly canonicalId: string;
  /** Exact offset in minutes (may be fractional for historical LMT, e.g. +150.2833 for Moscow +02:30:17) */
  readonly utcOffsetMinutes: number;
  readonly utcOffsetSeconds: number;
  readonly isDst: boolean;
  readonly isAmbiguousDst: boolean;
  readonly ambiguousOffsets?: readonly { utcOffsetMinutes: number; isDst: boolean }[];
  readonly isNonExistentGap: boolean;
  readonly historicalConfidence: 'high' | 'review_recommended' | 'lmt_fallback';
  readonly historicalNote?: string;
  readonly historicalNoteEn?: string;
}

const RUSSIA_ZONES = new Set([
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
  'Asia/Srednekolymsk',
  'Asia/Ust-Nera',
  'Asia/Khandyga',
]);

const USSR_NON_RUSSIA_ZONES = new Set([
  'Europe/Minsk',
  'Europe/Kyiv',
  'Europe/Kiev',
  'Europe/Chisinau',
  'Europe/Riga',
  'Europe/Tallinn',
  'Europe/Vilnius',
  'Asia/Almaty',
  'Asia/Qyzylorda',
  'Asia/Aqtobe',
  'Asia/Aqtau',
  'Asia/Atyrau',
  'Asia/Oral',
  'Asia/Tashkent',
  'Asia/Samarkand',
  'Asia/Tbilisi',
  'Asia/Yerevan',
  'Asia/Baku',
  'Asia/Bishkek',
  'Asia/Dushanbe',
  'Asia/Ashgabat',
]);

export function computeLmtOffsetMinutes(longitudeDeg: number): number {
  return longitudeDeg * 4;
}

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
): { confidence: 'high' | 'review_recommended'; note?: string; noteEn?: string } {
  const isUssr = RUSSIA_ZONES.has(canonicalId) || USSR_NON_RUSSIA_ZONES.has(canonicalId);
  if (isUssr) {
    if (year >= 1917 && year < 1981) {
      return {
        confidence: 'review_recommended',
        note: 'СССР (1917–1980): декретное время и сдвиги областных поясов — сверьте UTC-смещение при необходимости.',
        noteEn: 'USSR (1917–1980): decree time and regional belt changes — verify UTC offset if needed.',
      };
    }
    if (year >= 1981 && year <= 1991) {
      return {
        confidence: 'review_recommended',
        note: 'СССР (1981–1991): сезонные переводы и отмена/возврат декретного времени — проверьте летнее время.',
        noteEn: 'USSR (1981–1991): seasonal DST transitions and decree time changes — verify DST.',
      };
    }
  }
  if (RUSSIA_ZONES.has(canonicalId) && year >= 2011 && year <= 2014) {
    return {
      confidence: 'review_recommended',
      note: 'РФ (2011–2014): действовало постоянное летнее время (реформа отменена в октябре 2014).',
      noteEn: 'Russia (2011–2014): permanent summer time was in effect until Oct 2014.',
    };
  }
  if (year < 1970) {
    return {
      confidence: 'review_recommended',
      note: 'Историческая дата до 1970 года: IANA tzdb (backzone) может требовать ручной проверки для малых регионов.',
      noteEn: 'Pre-1970 historical date: IANA tzdb (backzone) may need verification for smaller regions.',
    };
  }
  return { confidence: 'high' };
}

export function resolveTimezone(
  db: TzDatabase,
  ianaId: string,
  localDateTime: string,
  fallbackLongitude?: number,
): TimezoneResolution {
  const canonicalId = db.aliases[ianaId] ?? ianaId;
  const zone = db.zones[canonicalId];
  const { year, naiveSec } = parseLocalToNaiveUnixSec(localDateTime);
  const toSec = db.unit === 'seconds' ? 1 : 60;

  if (!zone) {
    const lmtMin =
      fallbackLongitude !== undefined
        ? computeLmtOffsetMinutes(fallbackLongitude)
        : 0;
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: lmtMin,
      utcOffsetSeconds: Math.round(lmtMin * 60),
      isDst: false,
      isAmbiguousDst: false,
      isNonExistentGap: false,
      historicalConfidence: 'lmt_fallback',
      historicalNote: `Таймзона «${ianaId}» не найдена в базе — применён расчёт по LMT.`,
      historicalNoteEn: `Timezone "${ianaId}" not found — LMT fallback applied.`,
    };
  }

  const n = zone.t.length;
  const transitions: number[] = new Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += zone.t[i]!;
    transitions[i] = acc;
  }

  const matches: { utcOffsetSeconds: number; utcOffsetMinutes: number; isDst: boolean }[] = [];

  for (let i = -1; i < n; i++) {
    const offSec = (i === -1 ? zone.i[0] : zone.o[i]!) * toSec;
    const isDst = (i === -1 ? zone.i[1] : zone.d[i]!) === 1;
    const startLocal = i === -1 ? -Infinity : transitions[i]! + offSec;
    const endLocal = i + 1 < n ? transitions[i + 1]! + offSec : Infinity;

    if (naiveSec >= startLocal && naiveSec < endLocal) {
      matches.push({
        utcOffsetSeconds: offSec,
        utcOffsetMinutes: offSec / 60,
        isDst,
      });
    }
  }

  const warn = getHistoricalWarning(canonicalId, year);

  if (matches.length >= 2) {
    const first = matches[0]!;
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: first.utcOffsetMinutes,
      utcOffsetSeconds: first.utcOffsetSeconds,
      isDst: first.isDst,
      isAmbiguousDst: true,
      ambiguousOffsets: matches.map((m) => ({
        utcOffsetMinutes: m.utcOffsetMinutes,
        isDst: m.isDst,
      })),
      isNonExistentGap: false,
      historicalConfidence: 'review_recommended',
      historicalNote:
        'Неоднозначный час перевода стрелок назад: это локальное время наступало дважды (до и после перевода). Выберите нужное смещение.',
      historicalNoteEn:
        'Ambiguous fall-back DST hour: this local time occurred twice. Select the intended offset.',
    };
  }

  if (matches.length === 1) {
    const m = matches[0]!;
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: m.utcOffsetMinutes,
      utcOffsetSeconds: m.utcOffsetSeconds,
      isDst: m.isDst,
      isAmbiguousDst: false,
      isNonExistentGap: false,
      historicalConfidence: warn.confidence,
      ...(warn.note ? { historicalNote: warn.note } : {}),
      ...(warn.noteEn ? { historicalNoteEn: warn.noteEn } : {}),
    };
  }

  // Non-existent spring-forward gap
  let afterIdx = 0;
  for (let i = 0; i < n; i++) {
    if (transitions[i]! + zone.o[i]! * toSec > naiveSec) {
      afterIdx = i;
      break;
    }
  }
  const offSec = (zone.o[afterIdx] ?? zone.i[0]) * toSec;
  const isDst = (zone.d[afterIdx] ?? zone.i[1]) === 1;

  return {
    ianaId,
    canonicalId,
    utcOffsetMinutes: offSec / 60,
    utcOffsetSeconds: offSec,
    isDst,
    isAmbiguousDst: false,
    isNonExistentGap: true,
    historicalConfidence: 'review_recommended',
    historicalNote:
      'Попадание в пропущенный час перевода стрелок вперёд (летнее время) — уточните точное время рождения.',
    historicalNoteEn:
      'Time falls in a spring-forward DST gap — verify birth time.',
  };
}
