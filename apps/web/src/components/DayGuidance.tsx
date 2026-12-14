import type { DayResult, SevenGraha } from '@jyotish/core';
import { type Locale, type TerminologyStyle, formatGrahaName } from '../i18n/terms.ts';
import { daySuggestions, type dayClock } from '../utils/daySchedule.ts';
import { InfoPopover } from './InfoPopover.tsx';

const themes = {
  Mercury: {
    ru: [
      'Письма и учёба',
      'Можно разобрать почту, отредактировать текст или потренировать новый навык.',
    ],
    en: [
      'Writing and learning',
      'Catch up on correspondence, edit a draft or practise a new skill.',
    ],
  },
  Venus: {
    ru: ['Творчество', 'Выделите время для музыки, рисования или работы над оформлением.'],
    en: ['Creative work', 'Make time for music, drawing or design.'],
  },
  Jupiter: {
    ru: [
      'Планирование поездки',
      'Можно наметить маршрут поездки или посвятить время духовной практике.',
    ],
    en: ['Planning a trip', 'Sketch out a travel itinerary or make time for spiritual practice.'],
  },
  Moon: {
    ru: ['Кухня и сад', 'Можно составить меню или заняться растениями.'],
    en: ['Cooking and gardening', 'Plan a meal or tend to your plants.'],
  },
  Sun: {
    ru: [
      'Распределение задач',
      'Удобный повод обсудить обязанности и договориться, кто за что отвечает.',
    ],
    en: ['Delegating tasks', 'Review responsibilities and agree on who will do what.'],
  },
  Mars: {
    ru: ['Спорт', 'Можно посвятить время тренировке или подготовке к соревнованиям.'],
    en: ['Sport', 'Make time for training or prepare for a competition.'],
  },
  Saturn: {
    ru: [
      'Долгий проект',
      'Разложите долгий проект на этапы. Для срочных дел традиция советует другой час.',
    ],
    en: [
      'Long-term work',
      'Break a long project into steps. Tradition favours a different hour for urgent tasks.',
    ],
  },
} satisfies Record<SevenGraha, Record<Locale, [string, string]>>;

const lords = Object.keys(themes) as SevenGraha[];
export interface DayGuidanceProps {
  result: DayResult;
  locale: Locale;
  terminology: TerminologyStyle;
  clock: number;
  display: ReturnType<typeof dayClock>;
  goal: SevenGraha | null;
  onGoal: (lord: SevenGraha | null) => void;
  nextDay: () => void;
}

export function DayGuidance({
  result,
  locale,
  terminology,
  clock,
  display,
  goal,
  onGoal,
  nextDay,
}: DayGuidanceProps) {
  const ru = locale === 'ru';
  const planet = (lord: SevenGraha) => formatGrahaName(lord, locale, terminology);
  const { current, inRahu, windows, today } = daySuggestions(result, goal ?? 'Mercury', clock);
  const { range, time } = display;
  const featured = today ? current : result.horas[0];
  const focus = goal ?? featured?.lord;
  const night = !goal && current?.night;
  const nextLight = night && result.horas.find((h) => h.start > clock);
  const theme = focus && themes[focus][locale][0].toLocaleLowerCase(locale);
  const heading = () => {
    if (inRahu && result.rahu)
      return (ru ? 'Раху-кала до ' : 'Rahu Kalam until ') + time(result.rahu.end);
    if (goal) return (ru ? 'Хора для занятия' : 'Planetary hour') + ' · ' + planet(goal);
    if (!featured) return ru ? 'На этот день' : 'For this date';
    const when = today
      ? (ru ? 'до ' : 'until ') + time(featured.end)
      : range(featured.start, featured.end);
    const kind = !today
      ? ru
        ? 'На восходе'
        : 'At sunrise'
      : featured.night
        ? ru
          ? 'Ночная хора'
          : 'Night hora'
        : ru
          ? 'Дневная хора'
          : 'Day hora';
    return [kind, planet(featured.lord), when].join(' · ');
  };
  const help = ru ? 'Как выбраны занятия и часы' : 'How activities and times are chosen';
  return (
    <div className="day-prompt">
      <div className="day-now">
        <strong>{heading()}</strong>
        <InfoPopover title={help} ariaLabel={help} width={350} align="right">
          <p>
            {ru
              ? 'Хора — одна из 12 равных частей светлого или тёмного времени суток. Длительность зависит от места и даты. У каждой хоры есть планета-управитель.'
              : 'A hora is one of 12 equal parts of daylight or of the night. Its duration varies by date and location. Each has a planetary ruler.'}
          </p>
          <p>
            {ru
              ? 'Занятия — редакционные примеры традиционных соответствий планетам. Выбор показывает оставшиеся интервалы этой планеты вне Раху-калы. На другую дату доступны все её интервалы за сутки.'
              : 'Activities illustrate traditional planetary associations. Choose one to find the remaining times ruled by that planet outside Rahu Kalam. On other dates the entire day is shown.'}
          </p>
          <a href="https://www.drikpanchang.com/muhurat/hora.html" target="_blank" rel="noreferrer">
            Drik Panchang · {ru ? 'Хоры и занятия' : 'Horas and activities'} ↗
          </a>
        </InfoPopover>
      </div>
      {(focus || inRahu) && (
        <p>
          {inRahu
            ? ru
              ? 'В это время по традиции завершают начатое, а новые дела откладывают до конца Раху-калы.'
              : 'Traditionally, this time is for work already under way. New beginnings wait until Rahu Kalam ends.'
            : night
              ? ru
                ? `Тема часа — ${theme}.`
                : `This hour is associated with ${theme}.`
              : focus && themes[focus][locale][1]}
          {nextLight &&
            (ru
              ? ` С восхода в ${time(nextLight.start)} — ${themes[nextLight.lord].ru[0].toLowerCase()}.`
              : ` From sunrise at ${time(nextLight.start)}, the theme is ${themes[nextLight.lord].en[0].toLowerCase()}.`)}
        </p>
      )}
      <div className="day-choices">
        <select
          aria-label={ru ? 'Найти время для занятия' : 'Find time for an activity'}
          value={goal ?? ''}
          onChange={(e) => onGoal(lords.find((l) => l === e.target.value) ?? null)}
        >
          <option value="">{ru ? 'Выбрать занятие' : 'Choose an activity'}</option>
          {lords.map((lord) => (
            <option key={lord} value={lord}>
              {themes[lord][locale][0]}
            </option>
          ))}
        </select>
        {night && !nextLight && (
          <button type="button" className="btn" onClick={nextDay}>
            {ru ? 'Посмотреть завтра' : 'See tomorrow'}
          </button>
        )}
        {goal && (
          <div className="day-windows tabular" role="status">
            {inRahu && <b>{planet(goal)}</b>}
            {windows.map((h) => (
              <span key={h.start}>
                {today && h.start <= clock
                  ? (ru ? 'Сейчас до ' : 'Now until ') + time(h.end)
                  : range(h.start, h.end)}
              </span>
            ))}
            {!windows.length &&
              (today ? (
                <>
                  <span>{ru ? 'На сегодня интервалы закончились.' : 'No more times today.'}</span>
                  <button type="button" className="btn" onClick={nextDay}>
                    {ru ? 'Посмотреть завтра' : 'See tomorrow'}
                  </button>
                </>
              ) : (
                <span>{ru ? 'Нет интервала вне Раху-калы' : 'No interval outside Rahu Kalam'}</span>
              ))}
          </div>
        )}
      </div>
      <small>
        {ru
          ? 'Традиционные ориентиры для города, без привязки к карте рождения. Раху-кала исключена из подбора.'
          : 'Traditional guidance for this city, independent of birth data. Suggested times exclude Rahu Kalam.'}
      </small>
    </div>
  );
}
