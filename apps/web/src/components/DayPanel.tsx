import { useEffect, useMemo, useRef, useState } from 'react';
import { cityDate, LIMBS, type DayResult, type CalculationConfig } from '@jyotish/core';
import { ChevronLeft, ChevronRight, Sunrise, Sunset, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import { formatGrahaName, formatAyanamshaName, UI_TEXT, type Locale } from '../i18n/terms.ts';
import { sharedComputeService, type EpheUpgradeStatus } from '../services/computeService.ts';
import { searchOfflineCities } from '../services/geoService.ts';
import type { DayCity } from '../services/uiPrefs.ts';
import './day.css';

interface DayProps {
  locale: Locale;
  config: CalculationConfig;
  ephe: EpheUpgradeStatus;
  city: DayCity | null;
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
const goals = [
  { lord: 'Mercury', ru: 'Переписка', en: 'Correspondence' },
  { lord: 'Jupiter', ru: 'Учёба', en: 'Study' },
  { lord: 'Venus', ru: 'Творчество', en: 'Creative work' },
] as const;
const shift = (date: string, days: number) =>
  new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);

export default function DayPanel({
  locale,
  config,
  ephe,
  city,
  onCity,
  auto,
  onAuto,
  onClose,
}: DayProps) {
  const ru = locale === 'ru',
    t = UI_TEXT[locale];
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true);
  const [clock, setClock] = useState(Date.now);
  const [picked, pick] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<DayCity[] | null>(null);
  const [searchError, setSearchError] = useState(false);
  const [goal, setGoal] = useState<(typeof goals)[number]>(goals[0]);
  const [retry, setRetry] = useState(0);
  const place = city ?? example;
  const zone = place.ianaTimezone;
  const today = cityDate(clock, zone);
  const date = picked ?? today;
  const label = (c: DayCity) => (ru ? c.nameRu || c.nameEn : c.nameEn) + ', ' + c.country;
  const request = useMemo(
    () => ({
      date,
      timeZone: zone,
      observer: { latitude: place.latitude, longitude: place.longitude },
      config,
    }),
    [date, zone, place.latitude, place.longitude, config],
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
    setData(null);
    sharedComputeService.calcDay(request).then(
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
  }, [request, ephe, retry]);
  useEffect(() => {
    let live = true;
    setMatches(null);
    setSearchError(false);
    if (query.trim().length < 2) return;
    const timer = window.setTimeout(() => {
      searchOfflineCities(query.trim(), 6).then(
        (list) => {
          if (live) setMatches(list);
        },
        () => {
          if (live) setSearchError(true);
        },
      );
    }, 160);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [query]);
  const windows =
    result?.horas
      .filter((h) => h.lord === goal.lord)
      .flatMap((h) => {
        const skip = result.rahu;
        if (!skip || h.start >= skip.end || h.end <= skip.start) return [h];
        return [
          { ...h, end: skip.start },
          { ...h, start: skip.end },
        ].filter((x) => x.end > x.start);
      }) ?? [];
  const timeFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const time = (ms: number) => timeFormat.format(ms);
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
            if (query) setQuery('');
            else onClose();
          }
        }}
      >
        <div className="modal-head">
          <strong>{ru ? 'Панчанга на день' : 'Daily panchanga'}</strong>
          <button type="button" className="btn" onClick={onClose}>
            {ru ? 'Закрыть' : 'Close'} <X size={14} />
          </button>
        </div>
        <div className="modal-body">
          <div className="day-tools">
            <div className="day-city">
              <input
                type="search"
                placeholder={ru ? 'Найти другой город' : 'Find another city'}
                aria-label={ru ? 'Город дня' : 'Day location'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query.trim().length >= 2 && (
                <div className="day-matches">
                  {searchError
                    ? ru
                      ? 'Справочник временно недоступен'
                      : 'City index unavailable'
                    : !matches
                      ? '…'
                      : !matches.length
                        ? ru
                          ? 'Город не найден'
                          : 'No matches'
                        : matches.map((c) => (
                            <button
                              type="button"
                              key={c.latitude + '_' + c.longitude + c.nameEn}
                              onClick={() => {
                                const {
                                  nameRu,
                                  nameEn,
                                  country,
                                  latitude,
                                  longitude,
                                  ianaTimezone,
                                } = c;
                                onCity({
                                  nameRu: nameRu || nameEn,
                                  nameEn,
                                  country,
                                  latitude,
                                  longitude,
                                  ianaTimezone,
                                });
                                setQuery('');
                              }}
                            >
                              {label(c)} · {c.ianaTimezone}
                            </button>
                          ))}
                </div>
              )}
            </div>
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
              <input
                type="date"
                aria-label={ru ? 'Дата дня' : 'Day date'}
                min="1800-01-01"
                max="2100-12-31"
                value={date}
                onChange={(e) => {
                  if (e.target.validity.valid) pick(e.target.value || null);
                }}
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
              <span>{ru ? ' · пример, выберите свой город' : ' · example, choose your city'}</span>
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
                    {ru ? 'Раху-кала' : 'Rahu Kalam'}{' '}
                    <b>
                      {time(result.rahu.start)}–{time(result.rahu.end)}
                    </b>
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
                <div className="day-prompt">
                  <div className="day-controls">
                    {goals.map((item) => (
                      <button
                        type="button"
                        key={item.lord}
                        aria-pressed={item === goal}
                        className={'btn ' + (item === goal ? 'btn-active' : '')}
                        onClick={() => setGoal(item)}
                      >
                        {item[locale]}
                      </button>
                    ))}
                  </div>
                  <p>
                    <strong>
                      {ru ? 'Дневная хора' : 'Daytime hora'} ·{' '}
                      {formatGrahaName(goal.lord, locale, 'localized')}
                    </strong>{' '}
                    {windows.length
                      ? windows.map((h) => time(h.start) + '–' + time(h.end)).join(' · ')
                      : ru
                        ? 'Нет интервала вне Раху-калы'
                        : 'No interval outside Rahu Kalam'}
                  </p>
                  <p>
                    {ru
                      ? 'В традиции джйотиш новые начинания откладывают на время после Раху-калы. Этот интервал исключён из подсказки.'
                      : 'Traditionally, new beginnings are deferred during Rahu Kalam. That interval is excluded above.'}
                  </p>
                  <small>
                    {ru
                      ? 'Ориентир по планетарным часам для выбранного города. Без привязки к карте рождения.'
                      : 'Based on planetary hours in the selected city, independent of the birth chart.'}
                  </small>
                </div>
              )}
              <details className="day-method">
                <summary>{ru ? 'Все 12 дневных хор' : 'All 12 daytime horas'}</summary>
                {result.horas.map((h) => (
                  <div key={h.start} className="day-row">
                    <span>
                      {time(h.start)}–{time(h.end)}
                    </span>
                    <b>{formatGrahaName(h.lord, locale, 'localized')}</b>
                  </div>
                ))}
                {!result.horas.length && (
                  <p>{ru ? 'Нет данных о восходе или закате' : 'Sunrise or sunset unavailable'}</p>
                )}
              </details>
              <div className="day-schedule">
                {LIMBS.map((key) => (
                  <div className="day-row" key={key}>
                    <strong>{limbLabels[key]}</strong>
                    <div>
                      {result.spans[key].length
                        ? result.spans[key].map((span) => {
                            const active = span.start <= clock && clock < span.end;
                            return (
                              <div key={span.start} className={active ? 'day-active' : ''}>
                                <span className="tabular">
                                  {time(span.start)}–
                                  {span.end === result.end ? '24:00' : time(span.end)}
                                </span>
                                <span>
                                  {span[locale]} {active && <small>{ru ? 'сейчас' : 'now'}</small>}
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
                    ? 'Показаны местные гражданские сутки. Вара меняется на восходе. Титхи и карана зависят от разности долгот Луны и Солнца, йога — от суммы, накшатра — от долготы Луны. Моменты перехода показаны с точностью до минуты.'
                    : 'Local civil day. Vara changes at sunrise. Tithi and karana use the Moon–Sun longitude difference, yoga their sum and nakshatra the Moon’s longitude. Times are shown to the minute.'}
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
                    ? 'Хора — двенадцатая часть времени от восхода до заката. Первая принадлежит управителю дня. Подбор занятия — редакционный пример традиционных ассоциаций, без гарантии результата.'
                    : 'Each daytime hora spans one twelfth of daylight. The weekday lord starts the sequence. Suggested activities illustrate traditional associations and do not guarantee an outcome.'}{' '}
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
