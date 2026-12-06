export interface CityRecord {
  readonly id: number;
  readonly nameRu: string;
  readonly nameEn: string;
  readonly aliases: readonly string[];
  readonly country: string;
  /** ISO 3166-2 region code (e.g. 'RU-TA', 'RU-KO', 'US-CA') for regional timezone accuracy */
  readonly regionCode?: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly ianaTimezone: string;
  readonly population: number;
}

export interface CompactCitiesDataset {
  readonly tzs: readonly string[];
  readonly regs?: readonly string[];
  /** [nameRu, nameEn, country, lat, lon, tzIdx, pop, aliasesPipe?, regIdx?] */
  readonly cities: readonly (readonly [
    string,
    string,
    string,
    number,
    number,
    number,
    number,
    string?,
    number?,
  ])[];
}

export function unpackCitiesDataset(data: CompactCitiesDataset): CityRecord[] {
  const regs = data.regs;
  return data.cities.map((c, idx) => {
    const regIdx = c[8];
    const regionCode = regIdx && regs?.[regIdx] ? regs[regIdx] : undefined;
    return {
      id: idx + 1,
      nameRu: c[0],
      nameEn: c[1],
      aliases: c[7] ? c[7].split('|').filter(Boolean) : [],
      country: c[2],
      ...(regionCode ? { regionCode } : {}),
      latitude: c[3],
      longitude: c[4],
      ianaTimezone: data.tzs[c[5]] ?? 'UTC',
      population: c[6],
    };
  });
}

export function normalizeCityQuery(q: string): string {
  return q
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[-–—]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Разбивает названия и исторические алиасы города на поисковые токены (слова + полная строка)
 * для мгновенного префиксного поиска без пропусков («мо» -> Москва, «петербург» / «ленинград» -> Санкт-Петербург,
 * «санкт петербург» / «санкт-петербург» -> Санкт-Петербург).
 */
export function buildCitySearchTokens(
  nameRu: string,
  nameEn: string,
  aliases: readonly string[],
): string[] {
  const tokenSet = new Set<string>();
  const sources = [nameRu, nameEn, ...aliases].filter(Boolean);
  for (const src of sources) {
    const norm = normalizeCityQuery(src);
    if (norm) tokenSet.add(norm);
    for (const part of norm.split(/[\s/,()]+/)) {
      if (part.length >= 2) tokenSet.add(part);
    }
  }
  return Array.from(tokenSet);
}

/**
 * Вычисляет релевантность города для поискового запроса с учётом совпадения и населения:
 * 5-миллионный «Санкт-Петербург» (совпадение по слову «петербург») выше 33-тысячного «Петербург» (США),
 * а «Ставрополь» (текущее имя) выше «Тольятти» (исторический алиас «Ставрополь»).
 */
export function scoreCityMatch(
  city: Pick<CityRecord, 'nameRu' | 'nameEn' | 'aliases' | 'population'> & {
    readonly tokens?: readonly string[];
  },
  normalizedQuery: string,
): number {
  const q = normalizedQuery;
  const ru = city.nameRu ? normalizeCityQuery(city.nameRu) : '';
  const en = normalizeCityQuery(city.nameEn);
  const aliasNorms = city.aliases.length > 0 ? city.aliases.map(normalizeCityQuery) : [];

  let bonus = -1;
  if (ru === q || en === q) {
    bonus = 4.5;
  } else if (aliasNorms.some((a) => a === q)) {
    bonus = 3.2;
  } else if (ru.startsWith(q) || en.startsWith(q)) {
    bonus = 2.6;
  } else if (aliasNorms.some((a) => a.startsWith(q))) {
    bonus = 2.1;
  } else {
    const tokens =
      city.tokens && city.tokens.length > 0
        ? city.tokens
        : buildCitySearchTokens(city.nameRu, city.nameEn, city.aliases);
    if (tokens.some((tok) => tok === q)) {
      bonus = 2.3;
    } else if (tokens.some((tok) => tok.startsWith(q))) {
      bonus = 1.6;
    } else if (ru.includes(q) || en.includes(q) || aliasNorms.some((a) => a.includes(q))) {
      bonus = 0.0;
    }
  }
  if (bonus < 0) return -1;
  return bonus + Math.log10(Math.max(city.population, 100)) * 2;
}

export function searchCitiesList(
  cities: readonly CityRecord[],
  rawQuery: string,
  limit = 15,
): CityRecord[] {
  const q = normalizeCityQuery(rawQuery);
  if (!q) return cities.slice(0, limit);

  const scored: { city: CityRecord; score: number }[] = [];
  for (let i = 0; i < cities.length; i++) {
    const city = cities[i]!;
    const score = scoreCityMatch(city, q);
    if (score >= 0) {
      scored.push({ city, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.city);
}
