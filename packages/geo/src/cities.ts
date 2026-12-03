export interface CityRecord {
  readonly id: number;
  readonly nameRu: string;
  readonly nameEn: string;
  readonly country: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly ianaTimezone: string;
  readonly population: number;
}

export interface CompactCitiesDataset {
  readonly tzs: readonly string[];
  /** [nameRu, nameEn, country, lat, lon, tzIdx, pop] */
  readonly cities: readonly (readonly [string, string, string, number, number, number, number])[];
}

export function unpackCitiesDataset(data: CompactCitiesDataset): CityRecord[] {
  return data.cities.map((c, idx) => ({
    id: idx + 1,
    nameRu: c[0],
    nameEn: c[1],
    country: c[2],
    latitude: c[3],
    longitude: c[4],
    ianaTimezone: data.tzs[c[5]] ?? 'UTC',
    population: c[6],
  }));
}

export function normalizeCityQuery(q: string): string {
  return q.trim().toLowerCase().replace(/ё/g, 'е');
}

/**
 * Быстрый префиксный + подстрочный поиск по распакованному списку городов (отсортирован по населению).
 */
export function searchCitiesList(
  cities: readonly CityRecord[],
  rawQuery: string,
  limit = 15,
): CityRecord[] {
  const q = normalizeCityQuery(rawQuery);
  if (!q) return cities.slice(0, limit);

  const prefixMatches: CityRecord[] = [];
  const containsMatches: CityRecord[] = [];

  for (let i = 0; i < cities.length; i++) {
    const city = cities[i]!;
    const ru = city.nameRu ? normalizeCityQuery(city.nameRu) : '';
    const en = normalizeCityQuery(city.nameEn);

    if (ru.startsWith(q) || en.startsWith(q)) {
      prefixMatches.push(city);
      if (prefixMatches.length >= limit) break;
    } else if (
      containsMatches.length < limit &&
      (ru.includes(q) || en.includes(q))
    ) {
      containsMatches.push(city);
    }
  }

  return [...prefixMatches, ...containsMatches].slice(0, limit);
}
