import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import './dateTimeInputs.css';
import type { CalendarSystem } from '@jyotish/core';
import { Calendar } from 'lucide-react';
import type { Locale } from '../i18n/terms.ts';
import {
  applyDateInputEdit,
  applyTimeInputEdit,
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
  type ClockFormat,
  type DateFormatId,
  type Meridiem,
} from '../utils/dateTimeInput.ts';

export interface DateInputProps {
  /** Canonical ISO date YYYY-MM-DD */
  value: string;
  onChange: (isoDate: string) => void;
  locale: Locale;
  calendar: CalendarSystem;
  /** Changing this key resets any invalid in-progress draft text */
  resetKey: string;
  onValidityChange?: (valid: boolean) => void;
  dateFormatId: DateFormatId;
  onCycleDateFormat?: () => void;
  onSwitchToJulian?: () => void;
  /** Inline compact rendering (omits top label row and hides micro-hint unless invalid) */
  compact?: boolean;
  ariaLabel?: string;
  id?: string;
  minIsoDate?: string;
  maxIsoDate?: string;
}

export function DateInput({
  value,
  onChange,
  locale,
  calendar,
  resetKey,
  onValidityChange,
  dateFormatId,
  onCycleDateFormat,
  onSwitchToJulian,
  compact = false,
  ariaLabel,
  id: explicitId,
  minIsoDate,
  maxIsoDate,
}: DateInputProps) {
  const autoId = useId();
  const inputId = explicitId ?? autoId;
  const hintId = useId();
  const spec = getDateFormatSpec(dateFormatId, locale);

  const [text, setText] = useState(() => formatIsoDateForDisplay(value, spec));
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCursorRef = useRef<number | null>(null);
  const lastCommittedIsoRef = useRef<string>(value);
  const prevFormatKeyRef = useRef<string>(`${locale}:${dateFormatId}`);
  const prevResetKeyRef = useRef<string>(resetKey);

  const prevCalendarRef = useRef(calendar);

  // Sync draft text on external value change, chart reset, or display format switch
  useEffect(() => {
    const calendarChanged = prevCalendarRef.current !== calendar;
    prevCalendarRef.current = calendar;
    const formatKey = `${locale}:${dateFormatId}`;
    const formatChanged = prevFormatKeyRef.current !== formatKey;
    const resetChanged = prevResetKeyRef.current !== resetKey;
    const externalValueChanged = value !== lastCommittedIsoRef.current;

    prevFormatKeyRef.current = formatKey;
    prevResetKeyRef.current = resetKey;

    if (externalValueChanged || resetChanged || formatChanged) {
      lastCommittedIsoRef.current = value;
      setText(formatIsoDateForDisplay(value, spec));
      setTouched(false);
      return;
    }
    // A changed calendar may validate a draft (e.g. 29.02.1900). Never
    // commit text from another chart when both calendar and record changed.
    if (calendarChanged) {
      const res = validateDateInput(text, spec, calendar, locale, !focused);
      if (res.status === 'valid' && res.iso !== lastCommittedIsoRef.current) {
        lastCommittedIsoRef.current = res.iso;
        onChange(res.iso);
      } else if (res.status === 'invalid') {
        setTouched(true);
      }
    }
  }, [value, locale, dateFormatId, resetKey, spec, calendar, text, focused, onChange]);

  // Restore caret position synchronously after controlled formatting edits
  useLayoutEffect(() => {
    if (pendingCursorRef.current !== null && inputRef.current) {
      const pos = Math.min(pendingCursorRef.current, text.length);
      pendingCursorRef.current = null;
      try {
        inputRef.current.setSelectionRange(pos, pos);
      } catch {
        // Ignore if input is not selectable
      }
    }
  }, [text]);

  const validateWithBounds = (rawText: string, strict: boolean) => {
    const res = validateDateInput(rawText, spec, calendar, locale, strict);
    if (
      res.status === 'valid' &&
      ((minIsoDate && res.iso < minIsoDate) || (maxIsoDate && res.iso > maxIsoDate))
    ) {
      const from = minIsoDate?.slice(0, 4) ?? '0001';
      const to = maxIsoDate?.slice(0, 4) ?? '9999';
      return {
        status: 'invalid' as const,
        error: locale === 'ru' ? `Допустимые годы: ${from}–${to}` : `Allowed years: ${from}–${to}`,
      };
    }
    return res;
  };

  const validation = validateWithBounds(text, touched && !focused);
  const showError = validation.status === 'invalid';
  useLayoutEffect(() => {
    onValidityChange?.(validation.status === 'valid');
  }, [validation.status, onValidityChange]);

  const isJulianFeb29Case =
    showError &&
    calendar !== 'julian' &&
    Boolean(onSwitchToJulian) &&
    (validation.error.includes('юлианск') || validation.error.includes('Julian'));

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawNext = e.target.value;
    const rawCursor = e.target.selectionStart ?? rawNext.length;
    const { text: formatted, cursor } = applyDateInputEdit(text, rawNext, rawCursor, spec);

    pendingCursorRef.current = cursor;
    setText(formatted);

    const check = validateWithBounds(formatted, false);
    if (check.status === 'valid' && check.iso !== lastCommittedIsoRef.current) {
      lastCommittedIsoRef.current = check.iso;
      onChange(check.iso);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const raw = e.clipboardData.getData('text');
    const parsed = tryParsePastedDate(raw, spec);
    if (parsed !== null) {
      e.preventDefault();
      pendingCursorRef.current = parsed.length;
      setText(parsed);
      const check = validateWithBounds(parsed, true);
      if (check.status === 'valid') {
        lastCommittedIsoRef.current = check.iso;
        setTouched(false);
        onChange(check.iso);
      } else {
        setTouched(true);
      }
    }
  };

  const handleBlur = () => {
    setFocused(false);
    setTouched(true);
    const check = validateWithBounds(text, true);
    if (check.status === 'valid') {
      if (check.normalizedText !== text) {
        setText(check.normalizedText);
      }
      if (check.iso !== lastCommittedIsoRef.current) {
        lastCommittedIsoRef.current = check.iso;
        onChange(check.iso);
      }
    }
  };

  const handleNativePickerClick = (e: React.MouseEvent<HTMLInputElement>) => {
    // On desktop pointer devices, open the native calendar directly via showPicker()
    // so clicks never fall into native segment focus. On touch devices, let the OS tap work natively.
    const isFinePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;
    const el = e.currentTarget;
    if (isFinePointer && typeof el.showPicker === 'function') {
      e.preventDefault();
      try {
        el.showPicker();
      } catch {
        // Fallback to browser default
      }
    }
  };

  const handleNativePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(picked)) {
      const formatted = formatIsoDateForDisplay(picked, spec);
      setText(formatted);
      if (validateWithBounds(formatted, true).status !== 'valid') {
        setTouched(true);
        return;
      }
      lastCommittedIsoRef.current = picked;
      setTouched(false);
      onChange(picked);
    }
  };

  const previewText =
    validation.status === 'valid'
      ? formatHumanReadableDate(validation.iso, locale, spec.order)
      : spec.hintLabel;

  return (
    <div className={compact ? 'field field-compact' : 'field'}>
      {!compact && (
        <div className="field-label-row">
          <label htmlFor={inputId}>{locale === 'ru' ? 'Дата' : 'Date'}</label>
          {locale === 'en' && onCycleDateFormat ? (
            <button
              type="button"
              className="field-format-toggle tabular"
              onClick={onCycleDateFormat}
              title="Switch date order (MM/DD/YYYY · DD/MM/YYYY · DD.MM.YYYY · YYYY-MM-DD)"
              aria-label={`Date format ${spec.placeholder}. Click to switch`}
            >
              {spec.hintLabel}
            </button>
          ) : (
            <span className="field-format-hint tabular">{spec.hintLabel}</span>
          )}
        </div>
      )}

      <div className={`masked-input-wrap ${showError ? 'is-error' : ''}`}>
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          className="masked-input tabular"
          value={text}
          placeholder={spec.placeholder}
          aria-label={ariaLabel}
          aria-invalid={showError || undefined}
          aria-describedby={!compact || showError ? hintId : undefined}
          onChange={handleTextChange}
          onPaste={handlePaste}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
        />

        <div
          className="date-picker-trigger"
          title={locale === 'ru' ? 'Выбрать в календаре' : 'Pick from calendar'}
        >
          <Calendar size={14} aria-hidden="true" />
          <input
            type="date"
            className="date-picker-native-overlay"
            min={minIsoDate}
            max={maxIsoDate}
            value={isIsoDateInNativePickerRange(value) ? value : ''}
            tabIndex={-1}
            aria-label={locale === 'ru' ? 'Открыть календарь' : 'Open calendar'}
            onClick={handleNativePickerClick}
            onChange={handleNativePickerChange}
          />
        </div>
      </div>

      {(!compact || showError) && (
        <div id={hintId} className={`field-micro-hint ${showError ? 'is-error' : ''}`}>
          <span>{showError ? validation.error : previewText}</span>
          {isJulianFeb29Case && onSwitchToJulian && (
            <button type="button" className="field-micro-action" onClick={onSwitchToJulian}>
              {locale === 'ru' ? 'Юлианский' : 'Use Julian'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export interface TimeInputProps {
  /** Canonical 24h ISO time HH:MM:SS (or HH:MM) */
  value: string;
  onChange: (isoTime: string) => void;
  locale: Locale;
  /** Changing this key resets any invalid in-progress draft text */
  resetKey: string;
  onValidityChange?: (valid: boolean) => void;
  clockFormat: ClockFormat;
  onToggleClockFormat?: () => void;
  compact?: boolean;
  ariaLabel?: string;
}

export function TimeInput({
  value,
  onChange,
  locale,
  resetKey,
  onValidityChange,
  clockFormat,
  onToggleClockFormat,
  compact = false,
  ariaLabel,
}: TimeInputProps) {
  const inputId = useId();
  const hintId = useId();

  const initial = formatIsoTimeForDisplay(value, clockFormat);
  const [text, setText] = useState(initial.text);
  const [meridiem, setMeridiem] = useState<Meridiem>(initial.meridiem);
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCursorRef = useRef<number | null>(null);
  const lastCommittedIsoRef = useRef<string>(value);
  const prevClockFormatRef = useRef<ClockFormat>(clockFormat);
  const prevResetKeyRef = useRef<string>(resetKey);

  useEffect(() => {
    const formatChanged = prevClockFormatRef.current !== clockFormat;
    const resetChanged = prevResetKeyRef.current !== resetKey;
    const externalValueChanged = value !== lastCommittedIsoRef.current;

    prevClockFormatRef.current = clockFormat;
    prevResetKeyRef.current = resetKey;

    if (externalValueChanged || resetChanged || formatChanged) {
      lastCommittedIsoRef.current = value;
      const disp = formatIsoTimeForDisplay(value, clockFormat);
      setText(disp.text);
      setMeridiem(disp.meridiem);
      setTouched(false);
    }
  }, [value, clockFormat, resetKey]);

  useLayoutEffect(() => {
    if (pendingCursorRef.current !== null && inputRef.current) {
      const pos = Math.min(pendingCursorRef.current, text.length);
      pendingCursorRef.current = null;
      try {
        inputRef.current.setSelectionRange(pos, pos);
      } catch {
        // Ignore if input is not selectable
      }
    }
  }, [text]);

  const validation = validateTimeInput(text, clockFormat, meridiem, locale, touched && !focused);
  const showError = validation.status === 'invalid';
  useLayoutEffect(() => {
    onValidityChange?.(validation.status === 'valid');
  }, [validation.status, onValidityChange]);

  const commitIfValid = (nextText: string, nextMeridiem: Meridiem, isFinal: boolean) => {
    const check = validateTimeInput(nextText, clockFormat, nextMeridiem, locale, isFinal);
    if (check.status === 'valid') {
      if (check.autoConverted12h) {
        pendingCursorRef.current = check.normalizedText.length;
        setText(check.normalizedText);
        setMeridiem(check.resolvedMeridiem);
      } else if (isFinal && check.normalizedText !== nextText) {
        setText(check.normalizedText);
      }
      if (check.iso !== lastCommittedIsoRef.current) {
        lastCommittedIsoRef.current = check.iso;
        onChange(check.iso);
      }
    }
    return check;
  };

  const handleMeridiemSelect = (next: Meridiem) => {
    if (next === meridiem) return;
    setMeridiem(next);
    commitIfValid(text, next, false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (clockFormat !== '12h') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 'a') {
      e.preventDefault();
      handleMeridiemSelect('AM');
    } else if (key === 'p') {
      e.preventDefault();
      handleMeridiemSelect('PM');
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawNext = e.target.value;
    const rawCursor = e.target.selectionStart ?? rawNext.length;
    const {
      text: formatted,
      cursor,
      detectedMeridiem,
    } = applyTimeInputEdit(text, rawNext, rawCursor, clockFormat, meridiem);

    const nextMeridiem = detectedMeridiem ?? meridiem;
    if (detectedMeridiem && detectedMeridiem !== meridiem) {
      setMeridiem(detectedMeridiem);
    }

    pendingCursorRef.current = cursor;
    setText(formatted);
    commitIfValid(formatted, nextMeridiem, false);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const raw = e.clipboardData.getData('text');
    const parsed = tryParsePastedTime(raw, clockFormat, meridiem);
    if (parsed !== null) {
      e.preventDefault();
      pendingCursorRef.current = parsed.text.length;
      setText(parsed.text);
      setMeridiem(parsed.meridiem);
      setTouched(false);
      lastCommittedIsoRef.current = parsed.iso;
      onChange(parsed.iso);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    setTouched(true);
    commitIfValid(text, meridiem, true);
  };

  const clockBadgeLabel = locale === 'ru' ? (clockFormat === '24h' ? '24ч' : '12ч') : clockFormat;

  const hintText = showError
    ? validation.error
    : clockFormat === '12h' && validation.status === 'valid'
      ? formatTime24Hint(validation.iso, locale)
      : locale === 'ru'
        ? 'чч:мм[:сс]'
        : 'hh:mm[:ss]';

  return (
    <div className={compact ? 'field field-compact' : 'field'}>
      {!compact && (
        <div className="field-label-row">
          <label htmlFor={inputId}>{locale === 'ru' ? 'Время' : 'Time'}</label>
          {onToggleClockFormat ? (
            <button
              type="button"
              className="field-format-toggle tabular"
              onClick={onToggleClockFormat}
              title={
                locale === 'ru'
                  ? 'Переключить формат времени (24ч / 12ч AM·PM)'
                  : 'Switch time format (12h AM/PM · 24h)'
              }
              aria-label={
                locale === 'ru'
                  ? `Формат времени: ${clockBadgeLabel}. Нажмите для переключения`
                  : `Time format: ${clockBadgeLabel}. Click to switch`
              }
            >
              {clockBadgeLabel}
            </button>
          ) : (
            <span className="field-format-hint tabular">{clockBadgeLabel}</span>
          )}
        </div>
      )}

      <div className={`masked-input-wrap ${showError ? 'is-error' : ''}`}>
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          className="masked-input tabular"
          value={text}
          placeholder={locale === 'ru' ? 'ЧЧ:ММ' : 'HH:MM'}
          aria-label={ariaLabel}
          aria-invalid={showError || undefined}
          aria-describedby={!compact || showError ? hintId : undefined}
          onKeyDown={handleKeyDown}
          onChange={handleTextChange}
          onPaste={handlePaste}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
        />

        {clockFormat === '12h' && (
          <div className="meridiem-toggle" role="group" aria-label="AM / PM">
            <button
              type="button"
              className={`meridiem-btn ${meridiem === 'AM' ? 'active' : ''}`}
              aria-pressed={meridiem === 'AM'}
              onClick={() => handleMeridiemSelect('AM')}
            >
              AM
            </button>
            <button
              type="button"
              className={`meridiem-btn ${meridiem === 'PM' ? 'active' : ''}`}
              aria-pressed={meridiem === 'PM'}
              onClick={() => handleMeridiemSelect('PM')}
            >
              PM
            </button>
          </div>
        )}
      </div>

      {(!compact || showError) && (
        <div id={hintId} className={`field-micro-hint tabular ${showError ? 'is-error' : ''}`}>
          <span>{hintText}</span>
        </div>
      )}
    </div>
  );
}
