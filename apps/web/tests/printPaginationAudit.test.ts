import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import { PRESET_CLASSIC_RU, calculateFullChart, localToUtDateTime } from '@jyotish/core';
import { evaluateChartYogas } from '@jyotish/rules';
import { FAMOUS_CHARTS } from '../src/data/famousCharts.ts';
import { buildPrintBlocks } from '../src/utils/printLayout.ts';

// Real heights and physical PDF page counts are checked in e2e/print.spec.ts.
describe('Consultation content for the full famous chart library', () => {
  const provider = new SwissEphemerisWasmProvider();

  beforeAll(async () => {
    await provider.init();
  });

  afterAll(() => {
    provider.dispose();
  });

  it.each(FAMOUS_CHARTS)('preserves every yoga, link and localized note for $id', (entry) => {
    const ut = localToUtDateTime(entry.localDateTime, entry.utcOffsetMinutes, entry.calendar);
    const chart = calculateFullChart(
      provider,
      ut,
      entry.coordinates,
      PRESET_CLASSIC_RU,
      entry.utcOffsetMinutes,
    );
    const report = evaluateChartYogas(chart, 'localized');
    for (const notes of [entry.notesRu, entry.notesEn]) {
      const blocks = buildPrintBlocks(report, true, notes, false);
      expect(blocks.slice(0, 5).map((b) => b.kind)).toEqual([
        'overview',
        'dasha',
        'structure',
        'strength',
        'chalitCusps',
      ]);
      expect(blocks.flatMap((b) => (b.kind === 'yogas' ? b.rows.flat() : []))).toEqual(
        report.all.filter((y) => y.category !== 'sambandha'),
      );
      expect(blocks.flatMap((b) => (b.kind === 'sambandha' ? b.items : []))).toEqual(
        report.all.filter((y) => y.category === 'sambandha'),
      );
      const printed = blocks.flatMap((b) => (b.kind === 'notes' ? b.paragraphs : [])).join(' ');
      expect(printed.replace(/\s+/gu, ' ')).toBe(notes.trim().replace(/\s+/gu, ' '));
      expect(buildPrintBlocks(report, true, notes, true)).toEqual(
        blocks.filter((b) => b.kind !== 'notes'),
      );
    }
  });
});
