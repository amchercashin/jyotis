import { useId, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { type EventSelection, type EventTime, NOW_AT_BIRTHPLACE } from '../hooks/useEventTime.ts';
import type { Locale } from '../i18n/terms.ts';
import { formatOffsetHm, formatOffsetStr, parseOffsetHm } from '../utils/chartHelpers.ts';
import type { ClockFormat, DateFormatId } from '../utils/dateTimeInput.ts';
import { adjacentEventTime } from '../utils/periodDates.ts';
import { CitySearch } from './CitySearch.tsx';
import { DateInput, TimeInput } from './DateTimeInputs.tsx';
import { InfoPopover } from './InfoPopover.tsx';

export interface EventControlsProps {
  selection: EventSelection;
  clock: EventTime;
  anonymize: boolean;
  onChange: (next: EventSelection) => void;
  hint: boolean;
  dismiss: () => void;
  dateFormatId?: DateFormatId;
  clockFormat?: ClockFormat;
}

export function EventControls({
  selection,
  clock,
  anonymize,
  onChange,
  hint,
  dismiss,
  dateFormatId,
  clockFormat,
  locale,
}: EventControlsProps & { locale: Locale }) {
  const ru = locale === 'ru';
  const [editing, setEditing] = useState(false);
  const [manual, setManual] = useState('');
  const changeButton = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const help = ru ? 'Время события и периоды' : 'Event time and periods';
  const { date, offset, problem, resolution, choices } = clock;
  const { city, time, fixed, fold } = selection;
  const location = city
    ? anonymize
      ? ru
        ? 'Город события'
        : 'Event city'
      : ru
        ? city.nameRu || city.nameEn
        : city.nameEn
    : fixed !== null
      ? ru
        ? 'Вручную'
        : 'Manual'
      : clock.fixed
        ? ru
          ? 'UTC рождения'
          : 'Birth offset'
        : ru
          ? 'Место рождения'
          : 'Birthplace';
  const guide = ru
    ? 'Выберите дату и город события. Данные рождения сохранятся. Нажмите имя управителя для разбора. О границах периодов — в ⓘ.'
    : 'Set an event date and city. Birth data stays unchanged. Choose a lord to inspect it. See ⓘ for boundaries.';
  const change = (newValue: EventSelection) => {
    onChange(newValue);
    setEditing(false);
    changeButton.current?.focus({ preventScroll: true });
  };
  const entered = parseOffsetHm(manual);
  const stepButton = (step: -1 | 1, title: string) => {
    const next = adjacentEventTime(date, step);
    return (
      <button
        type="button"
        aria-label={title}
        title={title}
        className="btn"
        disabled={!next}
        onClick={() => next && onChange({ ...selection, time: next, fold: null })}
      >
        {step === -1 ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
      </button>
    );
  };
  const effectiveDateFormat: DateFormatId = dateFormatId ?? (ru ? 'dmy-dot' : 'mdy-slash');
  const effectiveClockFormat: ClockFormat = clockFormat ?? (ru ? '24h' : '12h');
  const [datePart, timePart] = date.includes('T')
    ? [date.slice(0, 10), date.slice(11, 16)]
    : [date.slice(0, 10), '12:00'];
  const resetKey = time === null ? 'now' : 'custom';
  return (
    <>
      <div className="period-time">
        <label className="event-date" htmlFor={`${panelId}-date`}>
          {ru ? 'Дата события' : 'Event date'}
        </label>
        <div className="event-date-picker">
          {stepButton(-1, ru ? 'На день раньше' : 'Previous day')}
          <div className="event-datetime-fields">
            <DateInput
              id={`${panelId}-date`}
              compact
              value={datePart}
              calendar="auto"
              locale={locale}
              dateFormatId={effectiveDateFormat}
              resetKey={resetKey}
              ariaLabel={ru ? 'Дата события' : 'Event date'}
              onChange={(isoDate) =>
                onChange({ ...selection, time: `${isoDate}T${timePart || '12:00'}`, fold: null })
              }
            />
            <TimeInput
              compact
              value={timePart ? `${timePart}:00` : '12:00:00'}
              locale={locale}
              clockFormat={effectiveClockFormat}
              resetKey={resetKey}
              ariaLabel={ru ? 'Время события' : 'Event time'}
              onChange={(isoTime) => {
                if (!datePart) return;
                onChange({ ...selection, time: `${datePart}T${isoTime.slice(0, 5)}`, fold: null });
              }}
            />
          </div>
          {stepButton(1, ru ? 'На день позже' : 'Next day')}
        </div>
        <button
          className="btn"
          type="button"
          aria-pressed={time === null}
          onClick={() => onChange({ ...selection, time: null, fold: null })}
        >
          {ru ? 'Сейчас' : 'Now'}
        </button>
        <InfoPopover ariaLabel={help} title={help} align="right" width={375}>
          <p>{guide}</p>
          <p>
            {ru
              ? 'В режиме «Сейчас» смена города меняет показания часов. Для введённого события сохраняется местное время, указанное в поле. По умолчанию берём место рождения. Если при рождении задано фиксированное смещение UTC, начинаем с него.'
              : 'Now shows one instant on different local clocks. For a typed event, changing city keeps the local time you entered. The default is the birthplace or its manually set UTC offset.'}
          </p>
          <p>
            {ru
              ? 'По городу определяем UTC на дату события. Все границы показаны с этим же фиксированным смещением, включая другие сезоны. До 15 октября 1582 года используем юлианский календарь. Начало периода входит в него. Конец относится к следующему. Границы округлены до минуты.'
              : 'The city sets UTC for the event date. All period boundaries use that fixed offset, even in other seasons. Dates before 15 October 1582 are Julian. Intervals include their start and exclude their end. Boundaries are rounded to the nearest minute.'}
          </p>
          <p>
            {ru
              ? 'Стрелки у даты меняют день с сохранением местного времени. Стрелка в дереве раскрывает подпериоды. Пять строк над ним относятся к выбранному моменту.'
              : 'The arrows next to the date change the day, keeping local time. The five rows refer to the selected instant. The arrows in the tree expand subperiods.'}
          </p>
        </InfoPopover>
        <button
          type="button"
          ref={changeButton}
          className="event-zone-button"
          aria-expanded={editing}
          aria-controls={panelId}
          onClick={() => {
            setManual(offset !== null ? formatOffsetHm(offset) : '');
            setEditing(!editing);
          }}
        >
          <span>
            {location}
            {city && fixed !== null && (ru ? ' · вручную' : ' · manual')}
          </span>
          {offset !== null && !problem && <strong>{formatOffsetStr(offset)}</strong>}
          {editing ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>
      {editing && (
        <div
          className="event-zone"
          id={panelId}
          role="group"
          aria-label={ru ? 'Место события' : 'Event location'}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setEditing(false);
              changeButton.current?.focus();
            }
          }}
        >
          <CitySearch
            inline
            locale={locale}
            label={ru ? 'Город события' : 'Event city'}
            onSelect={(city) => change({ ...selection, city, fixed: null, fold: null })}
          />
          <div className="event-zone-actions">
            <button
              className="btn"
              type="button"
              onClick={() => change({ ...NOW_AT_BIRTHPLACE, time })}
            >
              {ru ? 'Место рождения' : 'Birthplace'}
            </button>
            {city && fixed !== null && (
              <button
                type="button"
                className="btn"
                onClick={() => change({ ...selection, fixed: null, fold: null })}
              >
                {ru ? 'По городу' : 'Use city zone'}
              </button>
            )}
          </div>
          <form
            className="event-offset"
            onSubmit={(e) => {
              e.preventDefault();
              if (entered !== null) change({ ...selection, fixed: entered, fold: null });
            }}
          >
            <label htmlFor={panelId + '-manual'}>{ru ? 'Вручную · UTC' : 'Manual · UTC'}</label>
            <input
              id={panelId + '-manual'}
              type="text"
              className="input tabular"
              placeholder="+05:30"
              maxLength={12}
              value={manual}
              autoComplete="off"
              aria-invalid={Boolean(manual && entered === null)}
              onChange={(e) => setManual(e.target.value)}
            />
            <button className="btn" type="submit" disabled={entered === null}>
              {ru ? 'Применить' : 'Apply'}
            </button>
          </form>
          {manual && entered === null && (
            <span className="event-offset-help">
              {ru ? 'Формат ±ЧЧ:ММ, до 14 часов.' : 'Use ±HH:MM, up to 14 hours.'}
            </span>
          )}
        </div>
      )}
      {choices.length > 1 && (
        <div className="event-fold">
          <span>
            {ru ? 'Местное время повторялось.' : 'This local time occurred twice.'}
            {problem === 'fold' && (ru ? ' Выберите смещение.' : ' Choose an offset.')}
          </span>
          {choices.map((o) => (
            <button
              className="btn"
              type="button"
              key={o}
              aria-pressed={fold === o}
              onClick={() => onChange({ ...selection, fold: o })}
            >
              {formatOffsetStr(o)}
            </button>
          ))}
        </div>
      )}
      {problem && problem !== 'fold' && (
        <div className={problem === 'pending' ? 'period-meta' : 'notice-warn'} role="status">
          {problem === 'pending'
            ? ru
              ? 'Проверка часового пояса…'
              : 'Resolving time zone…'
            : problem === 'invalid'
              ? ru
                ? 'Укажите существующую дату и время.'
                : 'Enter a valid date and time.'
              : problem === 'gap'
                ? ru
                  ? 'В этом городе часы перевели вперёд. Такого местного времени не было.'
                  : 'The clocks moved forward. This local time did not exist in this city.'
                : ru
                  ? 'Не удалось определить время. Выберите смещение UTC вручную.'
                  : 'Could not determine local time. Set a UTC offset manually.'}
          {problem === 'zone' && (
            <button type="button" className="btn" onClick={clock.retry}>
              {ru ? 'Повторить' : 'Retry'}
            </button>
          )}
        </div>
      )}
      {!problem &&
        !resolution?.isAmbiguousDst &&
        resolution?.historicalConfidence === 'review_recommended' && (
          <p className="notice-warn">
            {ru
              ? (resolution.historicalNote ?? resolution.explanationRu)
              : (resolution.historicalNoteEn ?? resolution.explanationEn)}
          </p>
        )}
      {hint && !editing && (
        <div className="pos-hint">
          <span>{guide}</span>
          <button type="button" onClick={dismiss}>
            {ru ? 'Понятно' : 'Got it'}
          </button>
        </div>
      )}
    </>
  );
}
