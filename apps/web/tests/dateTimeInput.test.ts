import { describe, expect, it } from 'vitest';
import {
  applyDateInputEdit,
  applyTimeInputEdit,
  cycleEnDateFormatId,
  detectClockFormat,
  detectDateFormatId,
  formatHumanReadableDate,
  formatIsoDateForDisplay,
  formatIsoTimeForDisplay,
  formatTime24Hint,
  getDateFormatSpec,
  isIsoDateInNativePickerRange,
  tryParsePastedDate,
  tryParsePastedTime,
  validateDateInput,
  validateTimeInput,
} from '../src/utils/dateTimeInput.ts';

function typeSequence(
  chars: string,
  step: (prev: string, next: string, cursor: number) => { text: string; cursor: number },
): string {
  let text = '';
  let cursor = 0;
  for (const ch of chars) {
    const raw = text.slice(0, cursor) + ch + text.slice(cursor);
    const res = step(text, raw, cursor + 1);
    text = res.text;
    cursor = res.cursor;
  }
  return text;
}

describe('locale format detection', () => {
  it('uses DD.MM.YYYY and 24h in RU regardless of browser locale', () => {
    expect(detectDateFormatId('ru', 'en-US')).toBe('dmy-dot');
    expect(detectClockFormat('ru', 'en-US')).toBe('24h');
  });

  it('infers regional date format in EN from browser locale', () => {
    expect(detectDateFormatId('en', 'en-US')).toBe('mdy-slash');
    expect(detectDateFormatId('en', 'en-GB')).toBe('dmy-slash');
    expect(detectDateFormatId('en', 'en-IN')).toBe('dmy-slash');
    expect(detectDateFormatId('en', 'de-DE')).toBe('dmy-dot');
    expect(detectDateFormatId('en', 'ru-RU')).toBe('dmy-dot');
    expect(detectDateFormatId('en', 'sv-SE')).toBe('ymd-dash');
  });

  it('infers 12h vs 24h clock in EN from browser locale', () => {
    expect(detectClockFormat('en', 'en-US')).toBe('12h');
    expect(detectClockFormat('en', 'en-IN')).toBe('12h');
    expect(detectClockFormat('en', 'de-DE')).toBe('24h');
    expect(detectClockFormat('en', 'ru-RU')).toBe('24h');
  });

  it('cycles EN date formats across all 4 styles', () => {
    let id = cycleEnDateFormatId('mdy-slash');
    expect(id).toBe('dmy-slash');
    id = cycleEnDateFormatId(id);
    expect(id).toBe('dmy-dot');
    id = cycleEnDateFormatId(id);
    expect(id).toBe('ymd-dash');
    id = cycleEnDateFormatId(id);
    expect(id).toBe('mdy-slash');
  });
});

describe('DateInput masking and cursor editing', () => {
  const ruSpec = getDateFormatSpec('dmy-dot', 'ru');
  const usSpec = getDateFormatSpec('mdy-slash', 'en');
  const isoSpec = getDateFormatSpec('ymd-dash', 'en');

  it('auto-inserts locale separators on sequential digit typing', () => {
    expect(
      typeSequence('14071986', (p, n, c) => applyDateInputEdit(p, n, c, ruSpec)),
    ).toBe('14.07.1986');

    expect(
      typeSequence('07141986', (p, n, c) => applyDateInputEdit(p, n, c, usSpec)),
    ).toBe('07/14/1986');

    expect(
      typeSequence('19860714', (p, n, c) => applyDateInputEdit(p, n, c, isoSpec)),
    ).toBe('1986-07-14');
  });

  it('zero-pads single-digit segments when user types separator manually', () => {
    expect(
      typeSequence('5.7.1986', (p, n, c) => applyDateInputEdit(p, n, c, ruSpec)),
    ).toBe('05.07.1986');

    expect(
      typeSequence('7/4/1986', (p, n, c) => applyDateInputEdit(p, n, c, usSpec)),
    ).toBe('07/04/1986');
  });

  it('allows continuous Backspace from end to empty without sticking on dots', () => {
    let text = '14.07.1986';
    const steps: string[] = [];
    for (let i = 0; i < 12 && text.length > 0; i++) {
      const nextRaw = text.slice(0, -1);
      const res = applyDateInputEdit(text, nextRaw, nextRaw.length, ruSpec);
      text = res.text;
      steps.push(text);
    }
    expect(text).toBe('');
    expect(steps).toEqual([
      '14.07.198',
      '14.07.19',
      '14.07.1',
      '14.07',
      '14.0',
      '14',
      '1',
      '',
    ]);
  });

  it('edits day in middle without scrambling month and year', () => {
    // Cursor after '4' in "14.07.1986", press Backspace -> "1.07.1986" at cursor 1
    const del = applyDateInputEdit('14.07.1986', '1.07.1986', 1, ruSpec);
    expect(del).toEqual({ text: '1.07.1986', cursor: 1 });

    // Type '5' at cursor 1 -> "15.07.1986" at cursor 2
    const ins = applyDateInputEdit(del.text, '15.07.1986', 2, ruSpec);
    expect(ins).toEqual({ text: '15.07.1986', cursor: 2 });
  });

  it('backspace directly after internal separator deletes previous digit instead of sticking', () => {
    // Cursor at "14.|07.1986" (pos 3), Backspace produces "1407.1986" at pos 2
    const res = applyDateInputEdit('14.07.1986', '1407.1986', 2, ruSpec);
    expect(res).toEqual({ text: '1.07.1986', cursor: 1 });
  });

  it('parses pasted dates from ISO, delimited, and compact forms', () => {
    expect(tryParsePastedDate('1986-07-14', ruSpec)).toBe('14.07.1986');
    expect(tryParsePastedDate('1986-07-14T14:25:00', usSpec)).toBe('07/14/1986');
    expect(tryParsePastedDate('5.7.1986', ruSpec)).toBe('05.07.1986');
    expect(tryParsePastedDate('07141986', usSpec)).toBe('07/14/1986');
  });
});

describe('DateInput calendar validation & previews', () => {
  const ruSpec = getDateFormatSpec('dmy-dot', 'ru');
  const usSpec = getDateFormatSpec('mdy-slash', 'en');

  it('validates normal and leap-year dates accurately across Gregorian and Julian calendars', () => {
    expect(validateDateInput('14.07.1986', ruSpec, 'auto', 'ru', true)).toEqual({
      status: 'valid',
      iso: '1986-07-14',
      normalizedText: '14.07.1986',
    });

    // 2000 is leap in Gregorian
    expect(validateDateInput('29.02.2000', ruSpec, 'auto', 'ru', true).status).toBe('valid');

    // 1900 is NOT leap in Gregorian/auto, but IS leap in Julian
    const g1900 = validateDateInput('29.02.1900', ruSpec, 'auto', 'ru', true);
    expect(g1900.status).toBe('invalid');
    if (g1900.status === 'invalid') {
      expect(g1900.error).toContain('юлиан');
    }
    expect(validateDateInput('29.02.1900', ruSpec, 'julian', 'ru', true)).toEqual({
      status: 'valid',
      iso: '1900-02-29',
      normalizedText: '29.02.1900',
    });
    expect(isIsoDateInNativePickerRange('1900-02-29')).toBe(false);
    expect(isIsoDateInNativePickerRange('2000-02-29')).toBe(true);

    // 1500 is Julian under 'auto' (pre-1582)
    expect(validateDateInput('29.02.1500', ruSpec, 'auto', 'ru', true).status).toBe('valid');
    expect(validateDateInput('29.02.1500', ruSpec, 'gregorian', 'ru', true).status).toBe('invalid');
  });

  it('catches invalid days/months with helpful localized errors and catches MDY swap', () => {
    const feb30 = validateDateInput('30.02.1986', ruSpec, 'auto', 'ru', true);
    expect(feb30).toEqual({ status: 'invalid', error: 'В феврале 1986 — 28 дн.' });

    const apr31 = validateDateInput('04/31/1986', usSpec, 'auto', 'en', true);
    expect(apr31).toEqual({ status: 'invalid', error: 'Apr 1986 has 30 days' });

    // European user typing 14/07/1986 into US MM/DD/YYYY gets immediate mm/dd hint
    const mdySwap = validateDateInput('14/07/1986', usSpec, 'auto', 'en', false);
    expect(mdySwap).toEqual({ status: 'invalid', error: 'Month: 01–12 (mm/dd)' });
  });

  it('stays incomplete while typing and reports error only on final blur', () => {
    expect(validateDateInput('14.07.19', ruSpec, 'auto', 'ru', false)).toEqual({
      status: 'incomplete',
    });
    expect(validateDateInput('14.07.19', ruSpec, 'auto', 'ru', true).status).toBe('invalid');
  });

  it('formats unambiguous human-readable month previews', () => {
    expect(formatHumanReadableDate('1986-07-14', 'ru', 'DMY')).toBe('14 июл 1986');
    expect(formatHumanReadableDate('1986-07-14', 'en', 'MDY')).toBe('Jul 14, 1986');
    expect(formatHumanReadableDate('1986-07-14', 'en', 'DMY')).toBe('14 Jul 1986');
    expect(formatIsoDateForDisplay('1986-07-14', usSpec)).toBe('07/14/1986');
  });
});

describe('TimeInput 24h & 12h AM/PM masking, conversion, and validation', () => {
  it('supports fast HH:MM entry and optional HH:MM:SS seconds', () => {
    expect(
      typeSequence('1425', (p, n, c) => applyTimeInputEdit(p, n, c, '24h')),
    ).toBe('14:25');

    expect(
      typeSequence('142537', (p, n, c) => applyTimeInputEdit(p, n, c, '24h')),
    ).toBe('14:25:37');

    expect(validateTimeInput('14:25', '24h', 'PM', 'ru', true)).toMatchObject({
      status: 'valid',
      iso: '14:25:00',
      normalizedText: '14:25',
    });

    expect(validateTimeInput('14:25:37', '24h', 'PM', 'ru', true)).toMatchObject({
      status: 'valid',
      iso: '14:25:37',
      normalizedText: '14:25:37',
    });

    // Incomplete single-digit second stays incomplete while typing, invalid on blur
    expect(validateTimeInput('14:25:3', '24h', 'PM', 'ru', false)).toEqual({
      status: 'incomplete',
    });
    expect(validateTimeInput('14:25:3', '24h', 'PM', 'ru', true).status).toBe('invalid');
  });

  it('converts accurately between 24h ISO and 12h AM/PM including midnight and noon', () => {
    expect(formatIsoTimeForDisplay('00:15:00', '12h')).toEqual({ text: '12:15', meridiem: 'AM' });
    expect(formatIsoTimeForDisplay('12:30:00', '12h')).toEqual({ text: '12:30', meridiem: 'PM' });
    expect(formatIsoTimeForDisplay('14:25:00', '12h')).toEqual({ text: '02:25', meridiem: 'PM' });
    expect(formatIsoTimeForDisplay('09:05:12', '12h')).toEqual({
      text: '09:05:12',
      meridiem: 'AM',
    });

    expect(validateTimeInput('12:15', '12h', 'AM', 'en', true)).toMatchObject({
      status: 'valid',
      iso: '00:15:00',
      resolvedMeridiem: 'AM',
    });
    expect(validateTimeInput('12:30', '12h', 'PM', 'en', true)).toMatchObject({
      status: 'valid',
      iso: '12:30:00',
      resolvedMeridiem: 'PM',
    });
    expect(validateTimeInput('02:25', '12h', 'PM', 'en', true)).toMatchObject({
      status: 'valid',
      iso: '14:25:00',
      resolvedMeridiem: 'PM',
    });
  });

  it('auto-converts 24h hours (00 or 13..23) typed in 12h mode', () => {
    expect(validateTimeInput('14:25', '12h', 'AM', 'en', false)).toEqual({
      status: 'valid',
      iso: '14:25:00',
      normalizedText: '02:25',
      resolvedMeridiem: 'PM',
      autoConverted12h: true,
    });
    expect(validateTimeInput('00:15', '12h', 'PM', 'en', false)).toEqual({
      status: 'valid',
      iso: '00:15:00',
      normalizedText: '12:15',
      resolvedMeridiem: 'AM',
      autoConverted12h: true,
    });
  });

  it('parses pasted 12h/24h times and detects A/P keystrokes in 12h mode', () => {
    expect(tryParsePastedTime('2:25 PM', '24h')).toEqual({
      text: '14:25',
      meridiem: 'PM',
      iso: '14:25:00',
    });
    expect(tryParsePastedTime('12:05 am', '12h')).toEqual({
      text: '12:05',
      meridiem: 'AM',
      iso: '00:05:00',
    });
    expect(tryParsePastedTime('14:25:30', '12h')).toEqual({
      text: '02:25:30',
      meridiem: 'PM',
      iso: '14:25:30',
    });

    const pKey = applyTimeInputEdit('02:25', '02:25p', 6, '12h');
    expect(pKey).toEqual({ text: '02:25', cursor: 5, detectedMeridiem: 'PM' });
  });

  it('preserves active AM/PM when pasting or batch-typing 1..12 hours without suffix', () => {
    expect(tryParsePastedTime('1215', '12h', 'AM')).toEqual({
      text: '12:15',
      meridiem: 'AM',
      iso: '00:15:00',
    });
    expect(tryParsePastedTime('12:15', '12h', 'PM')).toEqual({
      text: '12:15',
      meridiem: 'PM',
      iso: '12:15:00',
    });
    expect(tryParsePastedTime('0225', '12h', 'PM')).toEqual({
      text: '02:25',
      meridiem: 'PM',
      iso: '14:25:00',
    });
    expect(applyTimeInputEdit('', '1215', 4, '12h', 'AM')).toEqual({
      text: '12:15',
      cursor: 5,
      detectedMeridiem: 'AM',
    });
    // Explicit 24h hours (00 or 13..23) still override meridiem unambiguously
    expect(tryParsePastedTime('1425', '12h', 'AM')).toEqual({
      text: '02:25',
      meridiem: 'PM',
      iso: '14:25:00',
    });
    expect(tryParsePastedTime('0015', '12h', 'PM')).toEqual({
      text: '12:15',
      meridiem: 'AM',
      iso: '00:15:00',
    });
  });

  it('formats clear 24h midnight/noon verification hints for 12h users', () => {
    expect(formatTime24Hint('00:15:00', 'en')).toBe('= 00:15 · midnight');
    expect(formatTime24Hint('12:30:00', 'en')).toBe('= 12:30 · noon');
    expect(formatTime24Hint('14:25:00', 'en')).toBe('= 14:25');
    expect(formatTime24Hint('00:15:00', 'ru')).toBe('= 00:15 · полночь');
  });

  it('rejects out-of-range hours, minutes, and seconds', () => {
    expect(validateTimeInput('25:00', '24h', 'AM', 'ru', true)).toEqual({
      status: 'invalid',
      error: 'Часы: 00–23',
    });
    expect(validateTimeInput('14:65', '24h', 'PM', 'en', true)).toEqual({
      status: 'invalid',
      error: 'Minutes: 00–59',
    });
    expect(validateTimeInput('14:25:70', '24h', 'PM', 'en', true)).toEqual({
      status: 'invalid',
      error: 'Seconds: 00–59',
    });
  });
});
