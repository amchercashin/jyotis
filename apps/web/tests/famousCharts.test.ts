import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import { PRESET_CLASSIC_RU, calculateFullChart, localToUtDateTime } from '@jyotish/core';
import { getKnowledgeEntry } from '@jyotish/knowledge';
import {
  FAMOUS_CHARTS,
  FAMOUS_CHARTS_BY_ID,
  FAMOUS_CHARTS_COUNT,
  famousChartToSavedRecord,
  formatRoddenLabel,
  getRoddenKnowledgeId,
  getRoddenQuickTip,
  getRoddenTooltip,
  matchesFamousQuery,
} from '../src/data/famousCharts.ts';
import { extractSourceSentence } from '../src/components/RoddenBadge.tsx';
import {
  DEMO_CHARTS,
  isUntouchedDemoChart,
  isUntouchedLegacyV1DemoChart,
} from '../src/services/chartDb.ts';

describe('FAMOUS_CHARTS dataset integrity & astronomical verification', () => {
  const provider = new SwissEphemerisWasmProvider();

  beforeAll(async () => {
    await provider.init();
  });

  afterAll(() => {
    provider.dispose();
  });

  it('has unique IDs, complete bilingual metadata, and valid ranges for every entry', () => {
    expect(FAMOUS_CHARTS.length).toBeGreaterThanOrEqual(25);
    expect(FAMOUS_CHARTS_COUNT).toBe(FAMOUS_CHARTS.length);
    expect(FAMOUS_CHARTS_BY_ID.size).toBe(FAMOUS_CHARTS.length);

    for (const c of FAMOUS_CHARTS) {
      expect(c.id).toMatch(/^famous-[a-z0-9-]+$/);
      expect(c.nameRu.trim().length).toBeGreaterThan(2);
      expect(c.nameEn.trim().length).toBeGreaterThan(2);
      expect(c.localDateTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
      expect(c.coordinates.latitude).toBeGreaterThanOrEqual(-90);
      expect(c.coordinates.latitude).toBeLessThanOrEqual(90);
      expect(c.coordinates.longitude).toBeGreaterThanOrEqual(-180);
      expect(c.coordinates.longitude).toBeLessThanOrEqual(180);
      expect(c.utcOffsetMinutes).toBeGreaterThanOrEqual(-840);
      expect(c.utcOffsetMinutes).toBeLessThanOrEqual(840);
      expect(c.summaryRu.trim().length).toBeGreaterThan(5);
      expect(c.summaryEn.trim().length).toBeGreaterThan(5);
      expect(c.notesRu.trim().length).toBeGreaterThan(20);
      expect(c.notesEn.trim().length).toBeGreaterThan(20);
      expect(c.tagsRu.length).toBeGreaterThan(0);
      expect(c.tagsEn.length).toBeGreaterThan(0);
      expect(getRoddenTooltip(c.rodden, 'ru').length).toBeGreaterThan(10);
      expect(getRoddenTooltip(c.rodden, 'en').length).toBeGreaterThan(10);
      expect(getKnowledgeEntry(getRoddenKnowledgeId(c.rodden))).toBeDefined();
      expect(formatRoddenLabel(c.rodden, 'ru').length).toBeGreaterThan(0);
      expect(getRoddenQuickTip(c.rodden, 'ru').title.length).toBeGreaterThan(4);
      expect(getRoddenQuickTip(c.rodden, 'en').title.length).toBeGreaterThan(4);
    }
    expect(getKnowledgeEntry('concept.rodden_scale')).toBeDefined();
    expect(formatRoddenLabel('Rect', 'ru')).toBe('Рект.');
    expect(formatRoddenLabel('Rect', 'en')).toBe('Rect');
  });

  it('matches calculated Standard Lahiri D-1 Lagna sign for every library chart', () => {
    for (const entry of FAMOUS_CHARTS) {
      const ut = localToUtDateTime(entry.localDateTime, entry.utcOffsetMinutes, entry.calendar);
      const chart = calculateFullChart(
        provider,
        ut,
        entry.coordinates,
        PRESET_CLASSIC_RU,
        entry.utcOffsetMinutes,
      );
      expect(
        chart.lagna.signIndex,
        `${entry.nameEn} (${entry.localDateTime} offset=${entry.utcOffsetMinutes})`,
      ).toBe(entry.lagnaSignIndex);
    }
  });

  it('seeds compact starter DEMO_CHARTS in Einstein → Putin → Trump order with descending updatedAt', () => {
    expect(DEMO_CHARTS.map((c) => c.id)).toEqual([
      'famous-einstein-1879',
      'famous-putin-1952',
      'famous-trump-1946',
    ]);
    expect(DEMO_CHARTS[0]!.updatedAt > DEMO_CHARTS[1]!.updatedAt).toBe(true);
    expect(DEMO_CHARTS[1]!.updatedAt > DEMO_CHARTS[2]!.updatedAt).toBe(true);
    for (const demo of DEMO_CHARTS) {
      expect(isUntouchedDemoChart(demo)).toBe(true);
    }
    expect(FAMOUS_CHARTS_BY_ID.get('famous-einstein-1879')?.isStarter).toBe(true);
    expect(DEMO_CHARTS.map((c) => c.name)).toEqual([
      'Альберт Эйнштейн',
      'Владимир Владимирович Путин',
      'Дональд Трамп',
    ]);
  });

  it('keeps the original Rodden ratings and retains Musk in Famous Charts only', () => {
    const starters = FAMOUS_CHARTS.filter((c) => c.isStarter).map((c) => c.id);
    expect(starters).toEqual(['famous-einstein-1879', 'famous-putin-1952', 'famous-trump-1946']);
    const einstein = FAMOUS_CHARTS[0]!;
    expect(einstein.id).toBe('famous-einstein-1879');
    expect(einstein.rodden).toBe('AA');
    const putin = FAMOUS_CHARTS_BY_ID.get('famous-putin-1952');
    expect(putin).toBeDefined();
    expect(putin?.rodden).toBe('DD');
    expect(putin?.reliability).toBe('rectified');
    expect(FAMOUS_CHARTS_BY_ID.get('famous-musk-1971')?.nameRu).toBe('Илон Маск');
    expect(FAMOUS_CHARTS_BY_ID.get('famous-musk-1971')?.isStarter).toBeUndefined();
  });

  it('still recognizes untouched legacy v1 demo charts without triggering false own-chart counts', () => {
    const legacyMoscow = {
      id: 'demo-moscow-1986',
      schemaVersion: 1,
      name: 'Пример · Москва (1986)',
      localDateTime: '1986-07-14T14:25:00',
      calendar: 'auto' as const,
      locationName: 'Москва, RU',
      countryCode: 'RU',
      regionCode: 'RU-MOW',
      coordinates: { latitude: 55.7522, longitude: 37.6156, elevationMeters: 156 },
      ianaTimezone: 'Europe/Moscow',
      utcOffsetMinutes: 240,
      isManualOffset: false,
      tags: ['пример', 'СССР'],
      notes:
        "Демо-карта: пограничная Лагна Весы 00°08', стационарный ретро-Юпитер и Раху в Ганданте.",
      presetId: 'classic_ru',
      createdAt: '2026-12-03T12:00:00Z',
      updatedAt: '2026-12-03T12:00:00Z',
    };
    expect(isUntouchedLegacyV1DemoChart(legacyMoscow)).toBe(true);
    expect(isUntouchedDemoChart(legacyMoscow)).toBe(true);
    expect(isUntouchedDemoChart({ ...legacyMoscow, notes: 'Мои правки' })).toBe(false);
  });

  it('searches across Russian/English names, Lagnas, yogas, and Rodden ratings', () => {
    const putin = FAMOUS_CHARTS_BY_ID.get('famous-putin-1952')!;
    const einstein = FAMOUS_CHARTS_BY_ID.get('famous-einstein-1879')!;
    const ronaldo = FAMOUS_CHARTS_BY_ID.get('famous-ronaldo-1985')!;
    const buffett = FAMOUS_CHARTS_BY_ID.get('famous-buffett-1930')!;

    expect(matchesFamousQuery(putin, 'путин')).toBe(true);
    expect(matchesFamousQuery(putin, 'весы')).toBe(true);
    expect(matchesFamousQuery(einstein, 'паривартана')).toBe(true);
    expect(matchesFamousQuery(ronaldo, 'граха-юддха')).toBe(true);
    expect(matchesFamousQuery(buffett, 'омаха')).toBe(true);
    expect(matchesFamousQuery(buffett, 'trump')).toBe(false);

    const enRec = famousChartToSavedRecord(buffett, 'en');
    expect(enRec.name).toBe('Warren Buffett');
    expect(enRec.isManualOffset).toBe(true);
    expect(enRec.utcOffsetMinutes).toBe(-360);
  });

  it('RoddenBadge extractSourceSentence never truncates mid-abbreviation across all 72 RU/EN famous chart notes', () => {
    for (const entry of FAMOUS_CHARTS) {
      for (const notes of [entry.notesRu, entry.notesEn]) {
        const s = extractSourceSentence(notes);
        expect(s.length, `${entry.id}: "${s}"`).toBeGreaterThan(15);
        expect(s, `${entry.id}: "${s}"`).not.toMatch(
          /(?:^|\s)(?:[A-ZА-ЯЁ]|г|д-ра|Dr|Mr|Ms|St|Prof)\.$/u,
        );
      }
    }
  });
});
