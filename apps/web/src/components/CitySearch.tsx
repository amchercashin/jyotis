import { useEffect, useId, useRef, useState } from 'react';
import type { CityRecord } from '@jyotish/geo/cities';
import type { Locale } from '../i18n/terms.ts';
import { searchOfflineCities } from '../services/geoService.ts';
import './citySearch.css';

interface Props {
  locale: Locale;
  label: string;
  onSelect: (city: CityRecord) => void;
  inline?: boolean;
}
export function CitySearch({ locale, label, onSelect, inline }: Props) {
  const ru = locale === 'ru';
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(-1);
  const [matches, setMatches] = useState<{ q: string; cities: CityRecord[] | null } | null>(null);
  const q = query.trim();
  const open = q.length >= 2;
  const cities = matches?.q === q ? matches.cities : undefined;
  const update = (text: string) => {
    setQuery(text);
    setIndex(-1);
  };
  const choose = (c: CityRecord) => {
    update('');
    input.current?.focus();
    onSelect(c);
  };
  useEffect(() => {
    if (q.length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void searchOfflineCities(q, 6).then(
        (cities) => {
          if (active) setMatches({ q, cities });
        },
        () => {
          if (active) setMatches({ q, cities: null });
        },
      );
    }, 160);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [q]);
  return (
    <div
      className={inline ? 'city-search inline' : 'city-search'}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) update('');
      }}
    >
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        autoComplete="off"
        aria-label={label}
        aria-controls={listId}
        aria-expanded={open}
        aria-activedescendant={cities?.[index] ? `${listId}-${index}` : undefined}
        placeholder={ru ? 'Найти другой город' : 'Find another city'}
        value={query}
        onChange={(e) => update(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && query) {
            e.stopPropagation();
            e.preventDefault();
            update('');
            return;
          }
          if (!open || !cities?.length) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const next =
              e.key === 'ArrowDown'
                ? (index + 1) % cities.length
                : index <= 0
                  ? cities.length - 1
                  : index - 1;
            setIndex(next);
            document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' });
          } else if (e.key === 'Enter' && (index !== -1 || cities.length === 1)) {
            e.preventDefault();
            choose(cities[index === -1 ? 0 : index]!);
          }
        }}
      />
      <div hidden={!open} className="city-matches">
        {open && !cities?.length && (
          <span role="status">
            {cities === undefined
              ? '…'
              : cities === null
                ? ru
                  ? 'Справочник временно недоступен'
                  : 'City index unavailable'
                : ru
                  ? 'Город не найден'
                  : 'No matches'}
          </span>
        )}
        <div role="listbox" aria-label={label} id={listId}>
          {open &&
            cities?.map((c, i) => (
              <button
                id={`${listId}-${i}`}
                type="button"
                role="option"
                tabIndex={-1}
                key={c.id}
                aria-selected={i === index}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(c)}
              >
                {ru ? c.nameRu || c.nameEn : c.nameEn}, {c.regionCode || c.country} ·{' '}
                {c.ianaTimezone}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
