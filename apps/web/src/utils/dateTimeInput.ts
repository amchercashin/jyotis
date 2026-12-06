import type { CalendarSystem } from '@jyotish/core';
import type { Locale } from '../i18n/terms.ts';

export type DateOrder = 'DMY' | 'MDY' | 'YMD';
export type DateSeparator = '.' | '/' | '-';
export type DateFormatId = 'dmy-dot' | 'dmy-slash' | 'mdy-slash' | 'ymd-dash';
export type ClockFormat = '24h' | '12h';
export type Meridiem = 'AM' | 'PM';

export interface DateFormatSpec {
  readonly id: DateFormatId;
  readonly order: DateOrder;
  readonly separator: DateSeparator;
  readonly placeholder: string;
  readonly hintLabel: string;
}

export type DateValidationResult =
  | { readonly status: 'valid'; readonly iso: string; readonly normalizedText: string }
  | { readonly status: 'incomplete' }
  | { readonly status: 'invalid'; readonly error: string };

export type TimeValidationResult =
  | {
      readonly status: 'valid';
      readonly iso: string;
      readonly normalizedText: string;
      readonly resolvedMeridiem: Meridiem;
      readonly autoConverted12h: boolean;
    }
  | { readonly status: 'incomplete' }
  | { readonly status: 'invalid'; readonly error: string };

const CURSOR_MARK = '\u0000';

const RU_MONTHS_SHORT = [
  'янв',
  'фев',
  'мар',
  'апр',
  'мая',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
] as const;

const RU_MONTHS_PREP = [
  'январе',
  'феврале',
  'марте',
  'апреле',
  'мае',
  'июне',
  'июле',
  'августе',
  'сентябре',
  'октябре',
  'ноябре',
  'декабре',
] as const;

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const EN_CYCLE_ORDER: readonly DateFormatId[] = [
  'mdy-slash',
  'dmy-slash',
  'dmy-dot',
  'ymd-dash',
];

export function isValidDateFormatId(v: unknown): v is DateFormatId {
  return v === 'dmy-dot' || v === 'dmy-slash' || v === 'mdy-slash' || v === 'ymd-dash';
}

export function isValidClockFormat(v: unknown): v is ClockFormat {
  return v === '24h' || v === '12h';
}

export function getDateFormatSpec(id: DateFormatId, appLocale: Locale): DateFormatSpec {
  if (appLocale === 'ru' && id === 'dmy-dot') {
    return {
      id: 'dmy-dot',
      order: 'DMY',
      separator: '.',
      placeholder: 'ДД.ММ.ГГГГ',
      hintLabel: 'дд.мм.гггг',
    };
  }
  switch (id) {
    case 'dmy-dot':
      return {
        id: 'dmy-dot',
        order: 'DMY',
        separator: '.',
        placeholder: 'DD.MM.YYYY',
        hintLabel: 'dd.mm.yyyy',
      };
    case 'dmy-slash':
      return {
        id: 'dmy-slash',
        order: 'DMY',
        separator: '/',
        placeholder: 'DD/MM/YYYY',
        hintLabel: 'dd/mm/yyyy',
      };
    case 'mdy-slash':
      return {
        id: 'mdy-slash',
        order: 'MDY',
        separator: '/',
        placeholder: 'MM/DD/YYYY',
        hintLabel: 'mm/dd/yyyy',
      };
    case 'ymd-dash':
      return {
        id: 'ymd-dash',
        order: 'YMD',
        separator: '-',
        placeholder: 'YYYY-MM-DD',
        hintLabel: 'yyyy-mm-dd',
      };
  }
}

export function cycleEnDateFormatId(current: DateFormatId): DateFormatId {
  const idx = EN_CYCLE_ORDER.indexOf(current);
  return EN_CYCLE_ORDER[(idx + 1) % EN_CYCLE_ORDER.length] ?? 'mdy-slash';
}

/**
 * Detects natural date format:
 * - In RU app locale: always DD.MM.YYYY (dots).
 * - In EN app locale: inferred from browser locale (US -> MM/DD/YYYY, UK/IN/AU -> DD/MM/YYYY,
 *   DE/RU/PL/CH -> DD.MM.YYYY, CA/SE/JP -> YYYY-MM-DD).
 */
export function detectDateFormatId(appLocale: Locale, browserLocale?: string): DateFormatId {
  if (appLocale === 'ru') return 'dmy-dot';
  const loc =
    browserLocale ||
    (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US');
  try {
    const parts = new Intl.DateTimeFormat(loc, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'UTC',
    }).formatToParts(new Date(Date.UTC(2000, 11, 25)));

    const fieldOrder: string[] = [];
    let firstSepLiteral = '';
    for (const p of parts) {
      if (p.type === 'day' || p.type === 'month' || p.type === 'year') {
        fieldOrder.push(p.type);
      } else if (p.type === 'literal' && fieldOrder.length === 1 && !firstSepLiteral) {
        firstSepLiteral = p.value;
      }
    }

    const orderKey = fieldOrder.map((f) => f[0]?.toUpperCase() ?? '').join('');
    if (orderKey === 'MDY') return 'mdy-slash';
    if (orderKey === 'YMD') return 'ymd-dash';
    if (firstSepLiteral.includes('.')) return 'dmy-dot';
    return 'dmy-slash';
  } catch {
    return 'mdy-slash';
  }
}

/**
 * Detects natural clock format:
 * - In RU app locale: always 24h by default.
 * - In EN app locale: respects OS/browser 12h (US, CA, IN, AU...) vs 24h (UK, EU...).
 */
export function detectClockFormat(appLocale: Locale, browserLocale?: string): ClockFormat {
  if (appLocale === 'ru') return '24h';
  const loc =
    browserLocale ||
    (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US');
  try {
    const opts = new Intl.DateTimeFormat(loc, { hour: 'numeric' }).resolvedOptions();
    if (opts.hour12 === true || opts.hourCycle === 'h11' || opts.hourCycle === 'h12') {
      return '12h';
    }
    return '24h';
  } catch {
    return '12h';
  }
}

function usesJulianLeapRule(year: number, month: number, calendar: CalendarSystem): boolean {
  if (calendar === 'julian') return true;
  if (calendar === 'gregorian') return false;
  // 'auto': Julian before Oct 15, 1582 (matches SwissEphemerisWasmProvider.resolveCalendarFlag)
  return year < 1582 || (year === 1582 && month < 10);
}

export function isLeapYear(
  year: number,
  calendar: CalendarSystem = 'gregorian',
  month = 2,
): boolean {
  if (usesJulianLeapRule(year, month, calendar)) {
    return year % 4 === 0;
  }
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(
  year: number,
  month: number,
  calendar: CalendarSystem = 'auto',
): number {
  if (month === 2) {
    return isLeapYear(year, calendar, 2) ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

export function formatIsoDateForDisplay(isoDate: string, spec: DateFormatSpec): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const [, yyyy, mm, dd] = m as [string, string, string, string];
  if (spec.order === 'MDY') return `${mm}${spec.separator}${dd}${spec.separator}${yyyy}`;
  if (spec.order === 'YMD') return `${yyyy}${spec.separator}${mm}${spec.separator}${dd}`;
  return `${dd}${spec.separator}${mm}${spec.separator}${yyyy}`;
}

export function formatHumanReadableDate(
  isoDate: string,
  appLocale: Locale,
  order: DateOrder,
): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const year = parseInt(m[1]!, 10);
  const month = parseInt(m[2]!, 10);
  const day = parseInt(m[3]!, 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  if (appLocale === 'ru') {
    return `${day} ${RU_MONTHS_SHORT[month - 1]!} ${year}`;
  }
  const mon = EN_MONTHS_SHORT[month - 1]!;
  if (order === 'MDY') {
    return `${mon} ${day}, ${year}`;
  }
  return `${day} ${mon} ${year}`;
}

/**
 * Native <input type="date"> only accepts valid Gregorian YYYY-MM-DD (e.g. rejects 1900-02-29).
 */
export function isIsoDateInNativePickerRange(isoDate: string): boolean {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const year = parseInt(m[1]!, 10);
  const month = parseInt(m[2]!, 10);
  const day = parseInt(m[3]!, 10);
  if (year < 1 || year > 9999 || month < 1 || month > 12) return false;
  return day >= 1 && day <= getDaysInMonth(year, month, 'gregorian');
}

function getDateSegmentLengths(order: DateOrder): readonly [number, number, number] {
  return order === 'YMD' ? [4, 2, 2] : [2, 2, 4];
}

function stripCursorMark(s: string): string {
  return s.replaceAll(CURSOR_MARK, '');
}

/**
 * Applies segment-aware formatting to an edited string while preserving exact cursor position.
 * Used by both date and time masked inputs.
 */
function applySegmentedEdit(
  prevText: string,
  rawNextText: string,
  rawCursor: number,
  sep: string,
  sepRegex: RegExp,
  maxLens: readonly [number, number, number],
): { text: string; cursor: number } {
  const clampedCursor = Math.max(0, Math.min(rawCursor, rawNextText.length));
  const isDeletion = rawNextText.length < prevText.length;

  // 1. Backspace on an internal separator (e.g. "14.|07.1986" -> deleting "." must delete "4",
  //    not merge "14" + "07" and snap the dot back).
  if (
    rawNextText.length === prevText.length - 1 &&
    clampedCursor > 0 &&
    clampedCursor < prevText.length - 1 &&
    prevText[clampedCursor] === sep &&
    prevText.slice(0, clampedCursor) + prevText.slice(clampedCursor + 1) === rawNextText
  ) {
    if (/\d/.test(prevText[clampedCursor - 1]!)) {
      const next = prevText.slice(0, clampedCursor - 1) + prevText.slice(clampedCursor);
      return { text: next, cursor: clampedCursor - 1 };
    }
    return { text: prevText, cursor: clampedCursor };
  }

  // 2. Detect explicit manual separator entry (e.g. typing "." after "5" -> "05.").
  const typedManualSep =
    rawNextText.length === prevText.length + 1 &&
    clampedCursor > 0 &&
    sepRegex.test(rawNextText[clampedCursor - 1]!);

  // 3. Insert cursor sentinel and sanitize characters (keep digits, separators, and sentinel).
  const marked =
    rawNextText.slice(0, clampedCursor) + CURSOR_MARK + rawNextText.slice(clampedCursor);

  let sanitized = '';
  for (let i = 0; i < marked.length; i++) {
    const ch = marked[i]!;
    if (ch === CURSOR_MARK || (ch >= '0' && ch <= '9')) {
      sanitized += ch;
    } else if (sepRegex.test(ch)) {
      sanitized += sep;
    }
  }

  // Collapse duplicate consecutive separators (ignoring cursor sentinel between them)
  let segs = sanitized.split(sep);

  // Ignore leading separator(s) when first segment has no digits
  while (segs.length > 1 && stripCursorMark(segs[0]!).length === 0) {
    const first = segs.shift()!;
    if (first.includes(CURSOR_MARK) && segs[0] !== undefined) {
      segs[0] = CURSOR_MARK + segs[0];
    }
  }

  // Collapse empty interior segments (e.g. user typed ".." -> keep single sep)
  for (let i = 1; i < segs.length - 1; i++) {
    if (stripCursorMark(segs[i]!).length === 0) {
      const removed = segs.splice(i, 1)[0]!;
      if (removed.includes(CURSOR_MARK)) {
        segs[i - 1] = `${segs[i - 1]!}${CURSOR_MARK}`;
      }
      i--;
    }
  }

  // Limit to at most 3 segments
  if (segs.length > 3) {
    const extras = segs.slice(3).join('');
    segs = segs.slice(0, 3);
    if (extras.includes(CURSOR_MARK)) {
      segs[2] = `${segs[2]!}${CURSOR_MARK}`;
    }
  }

  // If user typed a manual separator after a 1-digit 2-char segment (e.g. "5." -> "05."),
  // zero-pad that segment cleanly.
  if (typedManualSep) {
    for (let i = 0; i < segs.length - 1 && i < 2; i++) {
      const seg = segs[i]!;
      const digits = stripCursorMark(seg);
      if (maxLens[i] === 2 && digits.length === 1) {
        segs[i] = `0${seg}`;
      }
    }
  }

  // Walk segments: spill overflow digits forward when typing sequentially at the tail,
  // or clamp in place when editing an existing interior segment.
  for (let i = 0; i < segs.length && i < 3; i++) {
    const maxLen = maxLens[i]!;
    const seg = segs[i]!;
    const digits = stripCursorMark(seg);
    if (digits.length <= maxLen) continue;

    // Split segment preserving cursor marker at exact digit boundary `maxLen`
    let kept = '';
    let overflow = '';
    let digitCount = 0;
    for (let j = 0; j < seg.length; j++) {
      const ch = seg[j]!;
      if (ch === CURSOR_MARK) {
        if (digitCount < maxLen) {
          kept += ch;
        } else if (digitCount === maxLen && i < 2 && segs.length === i + 1) {
          // Cursor right after the boundary when spilling -> goes into next segment
          overflow += ch;
        } else if (digitCount === maxLen) {
          kept += ch;
        } else {
          overflow += ch;
        }
      } else {
        if (digitCount < maxLen) {
          kept += ch;
        } else {
          overflow += ch;
        }
        digitCount++;
      }
    }

    segs[i] = kept;
    if (i < 2 && segs.length === i + 1) {
      // Sequential typing at the end: create next segment from overflow digits
      segs.push(overflow);
    } else if (overflow.includes(CURSOR_MARK) && !kept.includes(CURSOR_MARK)) {
      // Clamped inside an existing segment: keep cursor at end of kept digits
      segs[i] = `${kept}${CURSOR_MARK}`;
    }
  }

  // On deletion, drop trailing empty segment so Backspace from "14.07.1" lands cleanly on "14.07"
  if (isDeletion && segs.length > 1 && stripCursorMark(segs[segs.length - 1]!).length === 0) {
    const popped = segs.pop()!;
    if (popped.includes(CURSOR_MARK)) {
      segs[segs.length - 1] = `${segs[segs.length - 1]!}${CURSOR_MARK}`;
    }
  }

  // Never allow trailing separator after the 3rd segment
  const joined = segs.join(sep);
  const cursorIdx = joined.indexOf(CURSOR_MARK);
  const finalText = stripCursorMark(joined);
  return {
    text: finalText,
    cursor: cursorIdx >= 0 ? cursorIdx : finalText.length,
  };
}

/**
 * Parses pasted date strings in ISO (YYYY-MM-DD / ISO datetime), delimited (DD.MM.YYYY, M/D/YYYY),
 * or compact 8-digit form and formats into `spec`.
 */
export function tryParsePastedDate(raw: string, spec: DateFormatSpec): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Unambiguous ISO date or ISO datetime: YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
  const isoMatch = trimmed.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1]!, 10);
    const m = parseInt(isoMatch[2]!, 10);
    const d = parseInt(isoMatch[3]!, 10);
    const iso = `${pad4(y)}-${pad2(m)}-${pad2(d)}`;
    return formatIsoDateForDisplay(iso, spec);
  }

  // 2. Delimited 3-part date with 4-digit year at the end: A/B/YYYY, A.B.YYYY, A-B-YYYY, A B YYYY
  const dmyOrMdy = trimmed.match(/^(\d{1,2})[.\-/\s]+(\d{1,2})[.\-/\s]+(\d{4})$/);
  if (dmyOrMdy) {
    const a = pad2(parseInt(dmyOrMdy[1]!, 10));
    const b = pad2(parseInt(dmyOrMdy[2]!, 10));
    const yyyy = dmyOrMdy[3]!;
    if (spec.order === 'YMD') {
      // Treat pasted A.B.YYYY as DD.MM.YYYY when current display order is YMD
      return `${yyyy}${spec.separator}${b}${spec.separator}${a}`;
    }
    return `${a}${spec.separator}${b}${spec.separator}${yyyy}`;
  }

  // 3. Exactly 8 raw digits (e.g. "14071986" or "07141986")
  if (/^\d{8}$/.test(trimmed)) {
    const [l0, l1] = getDateSegmentLengths(spec.order);
    return `${trimmed.slice(0, l0)}${spec.separator}${trimmed.slice(l0, l0 + l1)}${spec.separator}${trimmed.slice(l0 + l1)}`;
  }

  return null;
}

export function applyDateInputEdit(
  prevText: string,
  rawNextText: string,
  rawCursor: number,
  spec: DateFormatSpec,
): { text: string; cursor: number } {
  // Handle direct paste into empty/replaced input even when browser fires onChange instead of onPaste
  if (rawNextText.length - prevText.length >= 4) {
    const pasted = tryParsePastedDate(rawNextText, spec);
    if (pasted !== null) {
      return { text: pasted, cursor: pasted.length };
    }
  }
  return applySegmentedEdit(
    prevText,
    rawNextText,
    rawCursor,
    spec.separator,
    /[.\-/\s,]/,
    getDateSegmentLengths(spec.order),
  );
}

export function validateDateInput(
  text: string,
  spec: DateFormatSpec,
  calendar: CalendarSystem,
  appLocale: Locale,
  isFinal: boolean,
): DateValidationResult {
  const ru = appLocale === 'ru';
  const trimmed = text.trim();

  if (!trimmed) {
    return isFinal
      ? { status: 'invalid', error: ru ? 'Введите дату' : 'Enter a date' }
      : { status: 'incomplete' };
  }

  const parts = trimmed.split(spec.separator);
  const seg0 = parts[0] ?? '';
  const seg1 = parts[1] ?? '';
  const seg2 = parts[2] ?? '';

  // Early catch for clearly out-of-range completed month/day segments while typing
  if (!isFinal) {
    if (spec.order === 'DMY') {
      if (seg0.length === 2) {
        const d = parseInt(seg0, 10);
        if (d < 1 || d > 31) {
          return { status: 'invalid', error: ru ? 'День: 01–31' : 'Day: 01–31' };
        }
      }
      if (seg1.length === 2) {
        const m = parseInt(seg1, 10);
        if (m < 1 || m > 12) {
          return { status: 'invalid', error: ru ? 'Месяц: 01–12' : 'Month: 01–12' };
        }
      }
    } else if (spec.order === 'MDY') {
      if (seg0.length === 2) {
        const m = parseInt(seg0, 10);
        if (m < 1 || m > 12) {
          return {
            status: 'invalid',
            error: ru ? 'Месяц: 01–12' : 'Month: 01–12 (mm/dd)',
          };
        }
      }
      if (seg1.length === 2) {
        const d = parseInt(seg1, 10);
        if (d < 1 || d > 31) {
          return { status: 'invalid', error: ru ? 'День: 01–31' : 'Day: 01–31' };
        }
      }
    } else {
      // YMD
      if (seg1.length === 2) {
        const m = parseInt(seg1, 10);
        if (m < 1 || m > 12) {
          return { status: 'invalid', error: ru ? 'Месяц: 01–12' : 'Month: 01–12' };
        }
      }
      if (seg2.length === 2) {
        const d = parseInt(seg2, 10);
        if (d < 1 || d > 31) {
          return { status: 'invalid', error: ru ? 'День: 01–31' : 'Day: 01–31' };
        }
      }
    }
  }

  // Require 3 non-empty numeric parts to validate as a full date
  if (parts.length !== 3 || !seg0 || !seg1 || !seg2) {
    return isFinal
      ? {
          status: 'invalid',
          error: ru ? `Формат: ${spec.hintLabel}` : `Use ${spec.hintLabel}`,
        }
      : { status: 'incomplete' };
  }

  let dayStr: string;
  let monthStr: string;
  let yearStr: string;
  if (spec.order === 'MDY') {
    monthStr = seg0;
    dayStr = seg1;
    yearStr = seg2;
  } else if (spec.order === 'YMD') {
    yearStr = seg0;
    monthStr = seg1;
    dayStr = seg2;
  } else {
    dayStr = seg0;
    monthStr = seg1;
    yearStr = seg2;
  }

  // While typing, wait until year has 4 digits and day/month are present (and for trailing
  // day/month in YMD, wait until 2 digits unless finalized on blur).
  const isCompleteLength =
    yearStr.length === 4 &&
    (isFinal
      ? dayStr.length >= 1 && monthStr.length >= 1
      : spec.order === 'YMD'
        ? dayStr.length === 2 && monthStr.length >= 1
        : dayStr.length >= 1 && monthStr.length >= 1);

  if (!isCompleteLength) {
    return isFinal
      ? {
          status: 'invalid',
          error: ru ? `Формат: ${spec.hintLabel}` : `Use ${spec.hintLabel}`,
        }
      : { status: 'incomplete' };
  }

  if (!/^\d+$/.test(dayStr) || !/^\d+$/.test(monthStr) || !/^\d+$/.test(yearStr)) {
    return {
      status: 'invalid',
      error: ru ? `Формат: ${spec.hintLabel}` : `Use ${spec.hintLabel}`,
    };
  }

  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);

  if (year < 1 || year > 9999) {
    return { status: 'invalid', error: ru ? 'Год: 0001–9999' : 'Year: 0001–9999' };
  }

  if (month < 1 || month > 12) {
    const mdyHint = spec.order === 'MDY' && !ru ? ' (mm/dd)' : '';
    return {
      status: 'invalid',
      error: ru ? 'Месяц: 01–12' : `Month: 01–12${mdyHint}`,
    };
  }

  const maxDay = getDaysInMonth(year, month, calendar);
  if (day < 1 || day > maxDay) {
    if (day < 1) {
      return { status: 'invalid', error: ru ? 'День: 01–31' : 'Day: 01–31' };
    }
    if (month === 2 && day === 29 && calendar !== 'julian' && year % 4 === 0 && year < 1925) {
      return {
        status: 'invalid',
        error: ru ? '29 фев — только юлианский' : 'Feb 29: Julian calendar only',
      };
    }
    return {
      status: 'invalid',
      error: ru
        ? `В ${RU_MONTHS_PREP[month - 1]!} ${year} — ${maxDay} дн.`
        : `${EN_MONTHS_SHORT[month - 1]!} ${year} has ${maxDay} days`,
    };
  }

  const iso = `${pad4(year)}-${pad2(month)}-${pad2(day)}`;
  return {
    status: 'valid',
    iso,
    normalizedText: formatIsoDateForDisplay(iso, spec),
  };
}

// ============================================================================
// Time Input Utilities (24h & 12h AM/PM, optional seconds)
// ============================================================================

export function formatIsoTimeForDisplay(
  isoTime: string,
  clockFormat: ClockFormat,
  keepZeroSeconds = false,
): { text: string; meridiem: Meridiem } {
  const m = isoTime.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) {
    return { text: '', meridiem: 'AM' };
  }
  const h24 = parseInt(m[1]!, 10);
  const min = parseInt(m[2]!, 10);
  const sec = m[3] ? parseInt(m[3], 10) : 0;
  const meridiem: Meridiem = h24 >= 12 ? 'PM' : 'AM';
  const showSec = keepZeroSeconds || sec > 0;

  if (clockFormat === '12h') {
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const text = showSec
      ? `${pad2(h12)}:${pad2(min)}:${pad2(sec)}`
      : `${pad2(h12)}:${pad2(min)}`;
    return { text, meridiem };
  }

  const text = showSec ? `${pad2(h24)}:${pad2(min)}:${pad2(sec)}` : `${pad2(h24)}:${pad2(min)}`;
  return { text, meridiem };
}

export function tryParsePastedTime(
  raw: string,
  clockFormat: ClockFormat,
  currentMeridiem: Meridiem = 'AM',
): { text: string; meridiem: Meridiem; iso: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const resolveHour = (h: number, merRaw?: string): number | null => {
    if (merRaw === 'am' || merRaw === 'pm') {
      if (h < 1 || h > 12) return null;
      return merRaw === 'am' ? (h === 12 ? 0 : h) : h === 12 ? 12 : h + 12;
    }
    if (h > 23) return null;
    // In 12h mode without explicit AM/PM suffix:
    // - 00 is unambiguously midnight (AM)
    // - 13..23 is unambiguously afternoon/evening (PM)
    // - 1..12 preserves the user's currently selected AM/PM meridiem!
    if (clockFormat === '12h' && h >= 1 && h <= 12) {
      return currentMeridiem === 'AM' ? (h === 12 ? 0 : h) : h === 12 ? 12 : h + 12;
    }
    return h;
  };

  // Match "2:25 PM", "14:25", "14:25:37", "02:25:30 am", "14.25"
  const m = trimmed.match(/^(\d{1,2})[:.\s](\d{2})(?:[:.\s](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/i);
  if (m) {
    const rawH = parseInt(m[1]!, 10);
    const min = parseInt(m[2]!, 10);
    const sec = m[3] ? parseInt(m[3], 10) : 0;
    const merRaw = m[4]?.toLowerCase().replaceAll('.', '');

    if (min > 59 || sec > 59) return null;
    const h = resolveHour(rawH, merRaw);
    if (h === null) return null;

    const iso = `${pad2(h)}:${pad2(min)}:${pad2(sec)}`;
    const disp = formatIsoTimeForDisplay(iso, clockFormat, Boolean(m[3] && sec > 0));
    return { text: disp.text, meridiem: disp.meridiem, iso };
  }

  // Compact 4 or 6 digits: "1425" or "142537" (optionally with AM/PM)
  const compact = trimmed.match(/^(\d{2})(\d{2})(\d{2})?\s*(am|pm)?$/i);
  if (compact) {
    const rawH = parseInt(compact[1]!, 10);
    const min = parseInt(compact[2]!, 10);
    const sec = compact[3] ? parseInt(compact[3], 10) : 0;
    const merRaw = compact[4]?.toLowerCase();

    if (min > 59 || sec > 59) return null;
    const h = resolveHour(rawH, merRaw);
    if (h === null) return null;

    const iso = `${pad2(h)}:${pad2(min)}:${pad2(sec)}`;
    const disp = formatIsoTimeForDisplay(iso, clockFormat, Boolean(compact[3] && sec > 0));
    return { text: disp.text, meridiem: disp.meridiem, iso };
  }

  return null;
}

export function applyTimeInputEdit(
  prevText: string,
  rawNextText: string,
  rawCursor: number,
  clockFormat: ClockFormat,
  currentMeridiem: Meridiem = 'AM',
): { text: string; cursor: number; detectedMeridiem?: Meridiem } {
  // Detect 'a'/'p' typed in 12h mode (also covers mobile virtual keyboards)
  let detectedMeridiem: Meridiem | undefined;
  if (clockFormat === '12h') {
    if (/[pP]/.test(rawNextText) && !/[pP]/.test(prevText)) {
      detectedMeridiem = 'PM';
    } else if (/[aA]/.test(rawNextText) && !/[aA]/.test(prevText)) {
      detectedMeridiem = 'AM';
    }
  }

  // Handle direct paste or batch fill (e.g. "2:25 PM", "14:25:30", "1215")
  if (rawNextText.length - prevText.length >= 3) {
    const pasted = tryParsePastedTime(rawNextText, clockFormat, currentMeridiem);
    if (pasted !== null) {
      return {
        text: pasted.text,
        cursor: pasted.text.length,
        ...(clockFormat === '12h' ? { detectedMeridiem: pasted.meridiem } : {}),
      };
    }
  }

  const res = applySegmentedEdit(
    prevText,
    rawNextText,
    rawCursor,
    ':',
    /[:.\s,]/,
    [2, 2, 2],
  );
  return {
    ...res,
    ...(detectedMeridiem !== undefined ? { detectedMeridiem } : {}),
  };
}

export function validateTimeInput(
  text: string,
  clockFormat: ClockFormat,
  meridiem: Meridiem,
  appLocale: Locale,
  isFinal: boolean,
): TimeValidationResult {
  const ru = appLocale === 'ru';
  const trimmed = text.trim();

  if (!trimmed) {
    return isFinal
      ? { status: 'invalid', error: ru ? 'Введите время' : 'Enter a time' }
      : { status: 'incomplete' };
  }

  const parts = trimmed.split(':');
  const hStr = parts[0] ?? '';
  const mStr = parts[1] ?? '';
  const sStr = parts[2];

  // Early hour range check while typing
  if (!isFinal && hStr.length === 2) {
    const h = parseInt(hStr, 10);
    if (h > 23) {
      return {
        status: 'invalid',
        error:
          clockFormat === '12h'
            ? ru
              ? 'Часы: 01–12'
              : 'Hours: 01–12'
            : ru
              ? 'Часы: 00–23'
              : 'Hours: 00–23',
      };
    }
  }

  // Need at least hours and 2-digit minutes
  if (parts.length < 2 || !hStr || mStr.length < 2) {
    return isFinal
      ? { status: 'invalid', error: ru ? 'Формат: чч:мм' : 'Use hh:mm' }
      : { status: 'incomplete' };
  }

  // If user started typing seconds (e.g. "14:25:3"), wait for 2nd digit while focused
  if (sStr !== undefined && sStr.length === 1) {
    return isFinal
      ? { status: 'invalid', error: ru ? 'Секунды: 2 цифры' : 'Seconds: 2 digits' }
      : { status: 'incomplete' };
  }

  if (
    !/^\d{1,2}$/.test(hStr) ||
    !/^\d{2}$/.test(mStr) ||
    (sStr !== undefined && sStr !== '' && !/^\d{2}$/.test(sStr))
  ) {
    return { status: 'invalid', error: ru ? 'Формат: чч:мм' : 'Use hh:mm' };
  }

  const rawHour = parseInt(hStr, 10);
  const minute = parseInt(mStr, 10);
  const second = sStr ? parseInt(sStr, 10) : 0;

  if (minute > 59) {
    return { status: 'invalid', error: ru ? 'Минуты: 00–59' : 'Minutes: 00–59' };
  }
  if (second > 59) {
    return { status: 'invalid', error: ru ? 'Секунды: 00–59' : 'Seconds: 00–59' };
  }

  if (clockFormat === '24h') {
    if (rawHour > 23) {
      return { status: 'invalid', error: ru ? 'Часы: 00–23' : 'Hours: 00–23' };
    }
    const iso = `${pad2(rawHour)}:${pad2(minute)}:${pad2(second)}`;
    const showSec = second > 0 || (Boolean(sStr) && !isFinal);
    return {
      status: 'valid',
      iso,
      normalizedText: showSec
        ? `${pad2(rawHour)}:${pad2(minute)}:${pad2(second)}`
        : `${pad2(rawHour)}:${pad2(minute)}`,
      resolvedMeridiem: rawHour >= 12 ? 'PM' : 'AM',
      autoConverted12h: false,
    };
  }

  // 12h mode: accept 1..12 with active meridiem, AND smart-convert 00 or 13..23
  if (rawHour > 23) {
    return { status: 'invalid', error: ru ? 'Часы: 01–12' : 'Hours: 01–12' };
  }

  let h24: number;
  let resolvedMeridiem: Meridiem = meridiem;
  let autoConverted12h = false;

  if (rawHour === 0) {
    // User typed 00:xx in 12h mode -> midnight 12:xx AM
    h24 = 0;
    resolvedMeridiem = 'AM';
    autoConverted12h = true;
  } else if (rawHour >= 13 && rawHour <= 23) {
    // User typed 24h hour (e.g. 14:25) in 12h mode -> auto-convert to 02:25 PM
    h24 = rawHour;
    resolvedMeridiem = 'PM';
    autoConverted12h = true;
  } else {
    // Standard 1..12
    h24 = meridiem === 'AM' ? (rawHour === 12 ? 0 : rawHour) : rawHour === 12 ? 12 : rawHour + 12;
  }

  const iso = `${pad2(h24)}:${pad2(minute)}:${pad2(second)}`;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const showSec = second > 0 || (Boolean(sStr) && !isFinal);

  return {
    status: 'valid',
    iso,
    normalizedText: showSec
      ? `${pad2(h12)}:${pad2(minute)}:${pad2(second)}`
      : `${pad2(h12)}:${pad2(minute)}`,
    resolvedMeridiem,
    autoConverted12h,
  };
}

export function formatTime24Hint(isoTime: string, appLocale: Locale): string {
  const m = isoTime.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return '';
  const h = parseInt(m[1]!, 10);
  const mm = m[2]!;
  const ss = m[3] && m[3] !== '00' ? `:${m[3]}` : '';
  const base = `${m[1]}:${mm}${ss}`;
  if (h === 0) {
    return appLocale === 'ru' ? `= ${base} · полночь` : `= ${base} · midnight`;
  }
  if (h === 12) {
    return appLocale === 'ru' ? `= ${base} · полдень` : `= ${base} · noon`;
  }
  return `= ${base}`;
}
