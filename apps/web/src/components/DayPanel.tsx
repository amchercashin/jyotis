import { useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateChandrabala,
  calculateTarabala,
  cityDate,
  LIMBS,
  moonSignAt,
  type DayResult,
  type CalculationConfig,
  type RashiIndex,
  type SevenGraha,
} from '@jyotish/core';
import { ChevronLeft, ChevronRight, Sunrise, Sunset, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import {
  formatGrahaName,
  formatAyanamshaName,
  UI_TEXT,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { sharedComputeService, type EpheUpgradeStatus } from '../services/computeService.ts';
import { CitySearch } from './CitySearch.tsx';
import { DateInput } from './DateTimeInputs.tsx';
import type { DayCity } from '../services/uiPrefs.ts';
import type { DateFormatId } from '../utils/dateTimeInput.ts';
import { dayClock } from '../utils/daySchedule.ts';
import { DayGuidance } from './DayGuidance.tsx';
import { Term } from './Term.tsx';
import './day.css';

interface DayProps {
  locale: Locale;
  terminology: TerminologyStyle;
  dateFormatId?: DateFormatId;
  suspended: boolean;
  config: CalculationConfig;
  ephe: EpheUpgradeStatus;
  city: DayCity | null;
  chartCity?: DayCity | null;
  natalMoon?: {
    signIndex: RashiIndex;
    nakshatraIndex: number;
    chartTitle: string;
  } | null;
  onCity: (city: DayCity) => void;
  auto: boolean;
  onAuto: (enabled: boolean) => void;
  onClose: () => void;
}
const example: DayCity = {
  nameRu: 'Москва',
  nameEn: 'Moscow',
  country: 'RU',
  latitude: 55.7558,
  longitude: 37.6173,
  ianaTimezone: 'Europe/Moscow',
};
const shift = (date: string, days: number) =>
  new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);

export default function DayPanel({
  locale,
  terminology,
  dateFormatId,
  suspended,
  config,
  ephe,
  city,
  chartCity = null,
  natalMoon = null,
  onCity,
  auto,
  onAuto,
  onClose,
}: DayProps) {
  const ru = locale === 'ru',
    t = UI_TEXT[locale];
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, !suspended);
  const [clock, setClock] = useState(Date.now);
  const [picked, pick] = useState<string | null>(null);
  const [goal, setGoal] = useState<SevenGraha | null>(null);
  const [retry, setRetry] = useState(0);
  const place = city ?? example;
  const zone = place.ianaTimezone;
  const today = cityDate(clock, zone);
  const date = picked ?? today;
  const label = (c: DayCity) => (ru ? c.nameRu || c.nameEn : c.nameEn) + ', ' + c.country;
  const request = useMemo(
    () => ({
      calculation: {
        date,
        timeZone: zone,
        observer: { latitude: place.latitude, longitude: place.longitude },
        config,
      },
      ephe,
      retry,
    }),
    [date, zone, place.latitude, place.longitude, config, ephe, retry],
  );
  const [data, setData] = useState<{ request: typeof request; day: DayResult | null } | null>(null);
  const result = data?.request === request ? data.day : undefined;
  useEffect(() => {
    const update = () => setClock(Date.now());
    const timer = window.setInterval(update, 15000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  useEffect(() => {
    let live = true;
    sharedComputeService.calcDay(request.calculation).then(
      ({ result }) => {
        if (live) setData({ request, day: result });
      },
      () => {
        if (live) setData({ request, day: null });
      },
    );
    return () => {
      live = false;
    };
  }, [request]);
  const display = useMemo(
    () => dayClock(zone, result?.start ?? 0, result?.end ?? 1),
    [zone, result?.start, result?.end],
  );
  const { time, range, change } = display;
  const shortDate = new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en-GB', {
    timeZone: zone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const limbLabels = {
    vara: t.vara,
    tithi: t.tithi,
    nakshatra: t.nakshatra,
    yoga: ru ? 'Йога' : 'Yoga',
    karana: ru ? 'Карана' : 'Karana',
  };
  const sunMethods = {
    upper_limb_refraction: ru ? 'верхний край с рефракцией' : 'upper limb with refraction',
    center_refraction: ru ? 'центр с рефракцией' : 'centre with refraction',
    center_no_refraction: ru ? 'центр без рефракции' : 'centre without refraction',
  };
  return (
    <div
      className="modal-backdrop day-overlay no-print"
      hidden={suspended}
      inert={suspended}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card modal-wide day-card"
        role="dialog"
        aria-modal="true"
        aria-label={ru ? 'Панчанга на день' : 'Daily panchanga'}
        ref={ref}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onClose();
          }
        }}
      >
        <div className="modal-head">
          <strong>
            <Term id="panchanga.overview">{ru ? 'Панчанга на день' : 'Daily panchanga'}</Term>
          </strong>
          <button type="button" className="btn" onClick={onClose}>
            {ru ? 'Закрыть' : 'Close'} <X size={14} />
          </button>
        </div>
        <div className="modal-body">
          <div className="day-tools">
            <CitySearch
              locale={locale}
              label={ru ? 'Город дня' : 'Day location'}
              onSelect={({ nameRu, nameEn, country, latitude, longitude, ianaTimezone }) =>
                onCity({
                  nameRu: nameRu || nameEn,
                  nameEn,
                  country,
                  latitude,
                  longitude,
                  ianaTimezone,
                })
              }
            />
            <div className="day-controls">
              <button
                type="button"
                className="btn"
                aria-label={ru ? 'Предыдущий день' : 'Previous day'}
                disabled={date <= '1800-01-01'}
                onClick={() => pick(shift(date, -1))}
              >
                <ChevronLeft size={15} />
              </button>
              <DateInput
                compact
                value={date}
                calendar="gregorian"
                minIsoDate="1800-01-01"
                maxIsoDate="2100-12-31"
                locale={locale}
                dateFormatId={dateFormatId ?? (ru ? 'dmy-dot' : 'mdy-slash')}
                resetKey={picked === null ? 'today' : 'picked'}
                ariaLabel={ru ? 'Дата дня' : 'Day date'}
                onChange={(isoDate) => pick(isoDate)}
              />
              <button
                type="button"
                className="btn"
                aria-label={ru ? 'Следующий день' : 'Next day'}
                disabled={date >= '2100-12-31'}
                onClick={() => pick(shift(date, 1))}
              >
                <ChevronRight size={15} />
              </button>
              <button type="button" className="btn" onClick={() => pick(null)}>
                {ru ? 'Сегодня' : 'Today'}
              </button>
            </div>
          </div>
          <div className="day-place">
            <strong>{label(place)}</strong> · {zone}{' '}
            {!city && (
              <>
                <span>
                  {ru ? ' · пример, выберите свой город' : ' · example, choose your city'}
                </span>
                {chartCity && (
                  <>
                    {' '}
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '1px 7px', fontSize: 11.2, marginLeft: 4 }}
                      onClick={() => onCity(chartCity)}
                    >
                      {ru
                        ? `Взять из карты: ${chartCity.nameRu}`
                        : `Use chart city: ${chartCity.nameEn}`}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
          {result === undefined ? (
            <p role="status">{ru ? 'Расчёт…' : 'Calculating…'}</p>
          ) : result === null ? (
            <p role="alert">
              {ru
                ? 'Не удалось рассчитать этот день. Проверьте дату и город.'
                : 'Could not calculate this day. Check the date and city.'}{' '}
              <button className="btn" type="button" onClick={() => setRetry((x) => x + 1)}>
                {ru ? 'Повторить' : 'Retry'}
              </button>
            </p>
          ) : (
            <>
              <div className="day-title">
                <h2>{shortDate.format((result.start + result.end) / 2)}</h2>
                {today === date && (
                  <span>
                    {ru ? 'Сейчас' : 'Now'} · {time(clock)}
                  </span>
                )}
              </div>
              {change && (
                <p className="day-clock-change">
                  {ru ? 'Перевод часов' : 'Clock change'} · {change.before} → {change.after}.{' '}
                  {ru
                    ? 'У повторяющегося времени указано смещение.'
                    : 'Repeated times include a UTC offset.'}
                </p>
              )}
              {result.approximate && (
                <p className="day-clock-change">
                  {ru ? 'Приближённый расчёт · Moshier' : 'Approximate positions · Moshier'}
                </p>
              )}
              {result.rise !== null && result.set !== null && result.rahu ? (
                <div className="day-sun tabular">
                  <div>
                    <Sunrise size={16} />
                    {ru ? 'Восход' : 'Sunrise'} <b>{time(result.rise)}</b>
                  </div>
                  <div>
                    <Sunset size={16} />
                    {ru ? 'Закат' : 'Sunset'} <b>{time(result.set)}</b>
                  </div>
                  <div>
                    <Term id="panchanga.rahu_kalam" align="right">
                      {ru ? 'Раху-кала' : 'Rahu Kalam'}
                    </Term>{' '}
                    <b>{range(result.rahu.start, result.rahu.end)}</b>
                  </div>
                </div>
              ) : (
                <p className="notice-warn">
                  {ru
                    ? 'Нет обычной пары восхода и заката. Интервалы по длине дня не рассчитаны.'
                    : 'No regular sunrise and sunset pair. Daylight intervals unavailable.'}
                </p>
              )}
              {result.rahu && (
                <DayGuidance
                  result={result}
                  clock={clock}
                  locale={locale}
                  terminology={terminology}
                  display={display}
                  goal={goal}
                  onGoal={setGoal}
                  nextDay={() => pick(shift(date, 1))}
                />
              )}
              {natalMoon &&
                (() => {
                  const activeNakSpan =
                    result.spans.nakshatra.find((s) => s.start <= clock && clock < s.end) ??
                    result.spans.nakshatra[0];
                  if (!activeNakSpan) return null;
                  const tara = calculateTarabala(
                    natalMoon.nakshatraIndex,
                    Math.max(0, Math.min(26, activeNakSpan.number - 1)),
                  );
                  // Chandrabala uses the Moon's sign at the same selected moment as
                  // Tarabala (not the sunrise sign): the Moon can change sign within
                  // the civil day.
                  const moonSign = moonSignAt(result.moonSignSpans, clock);
                  if (moonSign === null) return null;
                  const chandra = calculateChandrabala(natalMoon.signIndex, moonSign);
                  return (
                    <div className="day-personal-card">
                      <div className="day-personal-head">
                        <strong>
                          {ru
                            ? `Лично для карты: ${natalMoon.chartTitle}`
                            : `Personal for chart: ${natalMoon.chartTitle}`}
                        </strong>
                        <Term id="concept.tarabala">
                          {ru ? 'Тарабала и Чандрабала' : 'Tarabala & Chandrabala'}
                        </Term>
                      </div>
                      <div className="day-personal-grid">
                        <div className={`day-personal-pill tone-${tara.quality}`}>
                          <span>{ru ? 'Тарабала' : 'Tarabala'}</span>
                          <strong>
                            {tara.number}. {ru ? tara.nameRu : tara.nameEn}
                          </strong>
                          <small>{ru ? tara.meaningRu : tara.meaningEn}</small>
                        </div>
                        <div className={`day-personal-pill tone-${chandra.quality}`}>
                          <span>{ru ? 'Чандрабала' : 'Chandrabala'}</span>
                          <strong>
                            {chandra.houseFromNatalMoon}-{ru ? 'й от Луны' : 'th from Moon'}
                            {chandra.isChandrashtama
                              ? ru
                                ? ' · Чандраштама'
                                : ' · Chandrashtama'
                              : ''}
                          </strong>
                          <small>{ru ? chandra.summaryRu : chandra.summaryEn}</small>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              {!!result.civilHoras.length && (
                <details className="day-method">
                  <summary>{ru ? 'Дневные и ночные хоры' : 'Day and night horas'}</summary>
                  <p>
                    <Term id="panchanga.hora">{ru ? 'Хора' : 'Hora'}</Term>{' '}
                    {ru
                      ? '· время и управитель по местным часам'
                      : '· local interval and ruling planet'}
                  </p>
                  {result.civilHoras.map((h) => {
                    const active = h.start <= clock && clock < h.end;
                    return (
                      <div
                        key={h.start}
                        className={'day-row day-hour' + (active ? ' day-active' : '')}
                      >
                        <span className="tabular">{range(h.start, h.end)}</span>
                        <b>{formatGrahaName(h.lord, locale, terminology)}</b>
                        <span>
                          {h.night ? (ru ? 'Ночь' : 'Night') : ru ? 'День' : 'Day'}
                          {active && <small>{ru ? 'сейчас' : 'now'}</small>}
                        </span>
                      </div>
                    );
                  })}
                </details>
              )}
              <div className={change ? 'day-schedule day-clock-shift' : 'day-schedule'}>
                {LIMBS.map((key) => (
                  <div className="day-row" key={key}>
                    <strong>
                      <Term id={key === 'nakshatra' ? 'concept.nakshatra' : 'panchanga.' + key}>
                        {limbLabels[key]}
                      </Term>
                    </strong>
                    <div>
                      {result.spans[key].length
                        ? result.spans[key].map((span) => {
                            const active = span.start <= clock && clock < span.end;
                            return (
                              <div key={span.start} className={active ? 'day-active' : ''}>
                                <span className="tabular">{range(span.start, span.end)}</span>
                                <span>
                                  {key === 'nakshatra' ? (
                                    <Term id={`nakshatra.${span.number - 1}`} align="right">
                                      {span[locale]}
                                    </Term>
                                  ) : (
                                    span[locale]
                                  )}{' '}
                                  {active && <small>{ru ? 'сейчас' : 'now'}</small>}
                                </span>
                              </div>
                            );
                          })
                        : '—'}
                    </div>
                  </div>
                ))}
              </div>
              <details className="day-method">
                <summary>
                  {ru ? 'Как рассчитаны интервалы' : 'How intervals are calculated'}
                </summary>
                <p>
                  {ru
                    ? 'Показаны местные гражданские сутки. До восхода продолжается вара предыдущего дня. Вара меняется на восходе. Титхи и карана зависят от разности долгот Луны и Солнца, йога — от суммы, накшатра — от долготы Луны. Моменты перехода показаны с точностью до минуты.'
                    : 'Local civil day. The previous vara continues until sunrise. Tithi and karana use the Moon–Sun longitude difference, yoga their sum and nakshatra the Moon’s longitude. Times are shown to the minute.'}
                </p>
                <p>
                  {ru
                    ? 'Раху-кала занимает одну восьмую светового дня. От воскресенья до субботы номера частей — 8, 2, 7, 5, 6, 4, 3.'
                    : 'Rahu Kalam is one eighth of daylight. Sunday through Saturday use parts 8, 2, 7, 5, 6, 4, 3.'}{' '}
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href="https://www.drikpanchang.com/tutorials/panchang-utilities/rahu-kalam.html?lang=en"
                  >
                    Drik Panchang
                  </a>
                </p>
                <p>
                  {ru
                    ? 'Дневные хоры делят время от восхода до заката на 12 частей, ночные — от заката до следующего восхода ещё на 12. Порядок начинается с управителя дня на восходе. Показаны части, попавшие в выбранные гражданские сутки. Подбор занятия — редакционный пример традиционных ассоциаций, без гарантии результата.'
                    : 'Divide sunrise to sunset into 12 equal parts and sunset to the next sunrise into another 12. The weekday lord starts the sequence at sunrise. Only the portions within this civil date are shown. Suggested activities illustrate traditional associations and do not guarantee an outcome.'}{' '}
                  <a
                    href="https://www.drikpanchang.com/muhurat/hora.html"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Drik Panchang
                  </a>
                </p>
                <p>
                  {t.ayanamsha} · {formatAyanamshaName(config.ayanamsha, locale)}.{' '}
                  {ru ? 'Восход' : 'Sunrise'} · {sunMethods[config.sunriseMode]}.{' '}
                  {place.latitude.toFixed(4)}°, {place.longitude.toFixed(4)}°.
                </p>
              </details>
            </>
          )}
        </div>
        <div className="modal-foot">
          <label>
            <input type="checkbox" checked={auto} onChange={(e) => onAuto(e.target.checked)} />{' '}
            {ru ? 'Показывать день при запуске' : 'Show today at startup'}
          </label>
        </div>
      </div>
    </div>
  );
}
