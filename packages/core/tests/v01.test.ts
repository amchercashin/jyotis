import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import {
  PRESET_CLASSIC_RU,
  SHODASHAVARGAS,
  calcVargaSign,
  calculateFullChart,
  calculateVimshottariMahadashas,
  decodeChartFromHash,
  encodeChartToHash,
  expandVimshottariSubPeriods,
  findActiveVimshottariChain,
  localToUtDateTime,
  parseJhdFile,
  serializeToJhd,
} from '../src/index.ts';
import { serializeChartForAi } from '../src/aiPassport.ts';

describe('@jyotish/core v0.1 — Vargas, Vimshottari, Panchanga, Chalit, Formats', () => {
  const provider = new SwissEphemerisWasmProvider();

  beforeAll(async () => {
    await provider.init();
  });

  afterAll(() => {
    provider.dispose();
  });

  it('computes classical BPHS Shodashavargas (D-1..D-60) accurately', () => {
    // Aries (0, odd) 14°:
    // D-2 Parashara: 1st half odd -> Leo (4)
    expect(calcVargaSign(14, 'D2')).toBe(4);
    // D-2 Parashara: 2nd half odd (16°) -> Cancer (3)
    expect(calcVargaSign(16, 'D2')).toBe(3);
    // Taurus (1, even) 10°: 1st half even -> Cancer (3)
    expect(calcVargaSign(40, 'D2')).toBe(3);

    // D-3 Parashara: Aries 12° (2nd decan) -> Leo (4); Aries 25° (3rd decan) -> Sagittarius (8)
    expect(calcVargaSign(12, 'D3')).toBe(4);
    expect(calcVargaSign(25, 'D3')).toBe(8);

    // D-4 Chaturthamsha: Aries 8° (2nd part) -> Cancer (3)
    expect(calcVargaSign(8, 'D4')).toBe(3);

    // D-9 Navamsha:
    // Aries 0°..3°20' -> Aries (0, Vargottama)
    expect(calcVargaSign(2, 'D9')).toBe(0);
    // Taurus (1) 0°..3°20' -> Capricorn (9)
    expect(calcVargaSign(31, 'D9')).toBe(9);
    // Pisces (11) 29° -> Pisces (11, Vargottama)
    expect(calcVargaSign(359, 'D9')).toBe(11);

    // D-10 Dashamsha:
    // Aries (odd) 10° (part 3) -> Cancer (3)
    expect(calcVargaSign(10, 'D10')).toBe(3);
    // Taurus (even, 1) 1° (part 0) -> starts from 9th from Taurus = Capricorn (9)
    expect(calcVargaSign(31, 'D10')).toBe(9);

    // D-24 Siddhamsha variants on even sign Taurus 2° (part 1 -> 1.25°..2.5°):
    expect(
      calcVargaSign(32, 'D24', {
        D2: 'parashara',
        D3: 'parashara',
        D24: 'parashara_direct',
        D30: 'parashara',
      }),
    ).toBe(4); // Cancer(3) + 1 = Leo(4)
    expect(
      calcVargaSign(32, 'D24', {
        D2: 'parashara',
        D3: 'parashara',
        D24: 'even_reverse',
        D30: 'parashara',
      }),
    ).toBe(2); // Cancer(3) - 1 = Gemini(2)

    // D-30 Trimshamsha Parashara unequal vs Parivritti equal 1°:
    expect(calcVargaSign(12, 'D30')).toBe(8); // Odd 10..18° -> Sagittarius (8)
    expect(calcVargaSign(40, 'D30')).toBe(5); // Even (Taurus) 10° -> 5..12° -> Virgo (5)
    expect(
      calcVargaSign(40, 'D30', {
        D2: 'parashara',
        D3: 'parashara',
        D24: 'parashara_direct',
        D30: 'parivritti',
      }),
    ).toBe((30 + 10) % 12);

    // D-60 Shashtiamsha: Aries 0.2° -> Aries (0); Aries 0.7° -> Taurus (1)
    expect(calcVargaSign(0.2, 'D60')).toBe(0);
    expect(calcVargaSign(0.7, 'D60')).toBe(1);
  });

  it('computes 5-level Vimshottari Dasha with exact 120-year proportions and birth clipping', () => {
    // Moon at 0° Ashwini (0° Aries) -> exact start of Ketu (7y), full balance
    const birthJd = 2451545.0; // 2000-01-01 12:00 UT
    const full = calculateVimshottariMahadashas(birthJd, 0.0, 'tropical_365_2425');
    expect(full.birthLord).toBe('Ketu');
    expect(full.balanceYears).toBeCloseTo(7.0, 6);
    expect(full.mahadashas[0]?.startDate).toBe('2000-01-01');

    // First 9 Mahadashas span exactly 120 * 365.2425 days
    const span9 = full.mahadashas[8]!.endJd - full.mahadashas[0]!.rawStartJd;
    expect(span9).toBeCloseTo(120 * 365.2425, 6);

    // Moon midway through Ashwini (6°40') -> 50% Ketu balance = 3.5 years
    const half = calculateVimshottariMahadashas(birthJd, 360 / 54, 'tropical_365_2425');
    expect(half.birthLord).toBe('Ketu');
    expect(half.balanceYears).toBeCloseTo(3.5, 6);
    expect(half.mahadashas[0]?.startJd).toBe(birthJd);

    // Expand to 5 levels (Maha -> Antar -> Pratyantar -> Sookshma -> Prana)
    const chain = findActiveVimshottariChain(
      birthJd,
      360 / 54,
      birthJd + 365.2425 * 10, // 10 years after birth -> inside Venus Mahadasha
      'tropical_365_2425',
      5,
    );
    expect(chain).toHaveLength(5);
    expect(chain[0]?.lord).toBe('Venus');
    for (let i = 0; i < 4; i++) {
      expect(chain[i]!.level).toBe(i + 1);
      expect(chain[i + 1]!.startJd).toBeGreaterThanOrEqual(chain[i]!.startJd - 1e-9);
      expect(chain[i + 1]!.endJd).toBeLessThanOrEqual(chain[i]!.endJd + 1e-9);
    }

    // Sub-periods of a clipped first Mahadasha omit periods ending before birth
    const antars = expandVimshottariSubPeriods(half.mahadashas[0]!, birthJd);
    expect(antars.length).toBeLessThan(9);
    expect(antars[0]?.startJd).toBe(birthJd);
  });

  it('computes FullChartResult (16 vargas, Panchanga, Gulika/Mandi, Chalit, Vimshottari, AI passport)', () => {
    const ut = localToUtDateTime('1986-07-14T14:25:00', 240); // Moscow UTC+4 summer 1986
    const moscow = { latitude: 55.7558, longitude: 37.6173 };
    const full = calculateFullChart(provider, ut, moscow, PRESET_CLASSIC_RU);

    // All 16 vargas present
    expect(Object.keys(full.vargas)).toHaveLength(SHODASHAVARGAS.length);
    expect(full.vargas.D1.lagnaSign).toBe(full.lagna.signIndex);
    expect(full.panchanga.isDayBirth).toBe(true);
    expect(full.panchanga.gulika).not.toBeNull();
    expect(full.panchanga.mandi).not.toBeNull();
    expect(full.chalit.houses).toHaveLength(12);
    expect(full.vimshottari.mahadashas.length).toBeGreaterThanOrEqual(9);

    // AI passport serialization with anonymization
    const md = serializeChartForAi(full, {
      name: 'Иван Петров',
      localDateTime: '1986-07-14T14:25:00',
      locationName: 'Москва',
      utcOffsetMinutes: 240,
      anonymize: true,
    });
    expect(md).not.toContain('Иван Петров');
    expect(md).not.toContain('Москва');
    expect(md).toContain('Натив (обезличено)');
    expect(md).toContain('Вимшоттари-даша');
    const event = serializeChartForAi(full, {
      name: 'Secrets',
      locationName: 'Hidden city',
      localDateTime: '1986-07-14T14:25:00',
      anonymize: true,
      utcOffsetMinutes: 240,
      corridorMinutes: 5,
      eventLocalTime: '2000-11-16T09:15',
      nowJdUt: full.jdUt,
    });
    expect(event).toContain('Вимшоттари на дату 2000-11-16 09:15 UTC+04:00');
    expect(event).toContain('1986-07-14T14:25:00');
    expect(event).toContain('Чара-караки');
    expect(event).toContain('Устойчивость при ±5 мин');
    expect(event).toMatch(/Антардаша .*?\d{2}:\d{2} — \d{4}-/);
    const otherZone = serializeChartForAi(full, {
      name: 'Secrets',
      locationName: 'Hidden city',
      localDateTime: '1986-07-14T14:25:00',
      anonymize: true,
      utcOffsetMinutes: 240,
      eventLocalTime: '2000-11-16T00:15',
      eventOffsetMinutes: -300,
    });
    expect(otherZone).toContain('Вимшоттари на дату 2000-11-16 00:15 UTC-05:00');
    expect(otherZone).toContain('UTC+04:00');
    const periodLords = (s: string) =>
      [...s.matchAll(/^- \*\*(?:Махадаша|Антардаша|Пратьянтар).*? — (.*?):\*\*/gm)].map(
        (m) => m[1],
      );
    expect(periodLords(otherZone).length).toBeGreaterThanOrEqual(2);
    expect(periodLords(otherZone)).toEqual(periodLords(event));
    expect(event).not.toMatch(/Текущие активные|Secrets|Hidden city/);
  });

  it('round-trips .jhd (JHora) format including inverted East longitude/timezone signs', () => {
    const sampleJhd = [
      '7',
      '14',
      '1986',
      '14.2500',
      '-4.0000', // Moscow UTC+4 -> -4 in JHora!
      '-37.3700', // 37°37'E -> -37.37 in JHora!
      '55.4500', // 55°45'N
      '156.000000',
      '0.000000',
      '0.000000',
      '0',
      '0',
      'Moscow',
      'Russia',
    ].join('\r\n');

    const parsed = parseJhdFile(sampleJhd, 'MoscowTest.jhd');
    expect(parsed.name).toBe('MoscowTest');
    expect(parsed.localDateTime).toBe('1986-07-14T14:25:00');
    expect(parsed.utcOffsetMinutes).toBe(240);
    expect(parsed.coordinates.longitude).toBeCloseTo(37 + 37 / 60, 4);
    expect(parsed.coordinates.latitude).toBeCloseTo(55 + 45 / 60, 4);
    expect(parsed.locationName).toBe('Moscow');

    const exported = serializeToJhd(parsed);
    const reparsed = parseJhdFile(exported, 'RoundTrip');
    expect(reparsed.localDateTime).toBe(parsed.localDateTime);
    expect(reparsed.utcOffsetMinutes).toBe(parsed.utcOffsetMinutes);
    expect(reparsed.coordinates.longitude).toBeCloseTo(parsed.coordinates.longitude, 3);
    expect(reparsed.coordinates.latitude).toBeCloseTo(parsed.coordinates.latitude, 3);
  });

  it('encodes and decodes URL-hash sharing with Cyrillic and anonymization', () => {
    const hash = encodeChartToHash(
      {
        name: 'Александр Тест',
        localDateTime: '1986-07-14T14:25:00',
        utcOffsetMinutes: 240,
        ianaTimezone: 'Europe/Moscow',
        coordinates: { latitude: 55.7558, longitude: 37.6173 },
        locationName: 'Москва, Россия',
        presetId: 'classic_ru',
      },
      false,
    );
    const decoded = decodeChartFromHash(`#${hash}`);
    expect(decoded?.n).toBe('Александр Тест');
    expect(decoded?.loc).toBe('Москва, Россия');
    expect(decoded?.tz).toBe(240);

    const anonHash = encodeChartToHash(
      {
        name: 'Секретное Имя',
        localDateTime: '1986-07-14T14:25:00',
        utcOffsetMinutes: 240,
        ianaTimezone: 'Europe/Moscow',
        coordinates: { latitude: 55.7558, longitude: 37.6173 },
        locationName: 'Москва',
        presetId: 'classic_ru',
      },
      true,
    );
    const decodedAnon = decodeChartFromHash(anonHash);
    expect(decodedAnon?.n).toBe('Натив');
    expect(decodedAnon?.loc).toBe('Обезличено');
    expect(decodedAnon?.lat).toBe(55.8); // rounded to 0.1° for privacy
  });
});
