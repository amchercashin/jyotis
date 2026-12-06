import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import {
  PRESET_CLASSIC_RU,
  calculateFullChart,
  findActiveVimshottariChainFromSummary,
  localToUtDateTime,
} from '@jyotish/core';
import { evaluateChartYogas } from '@jyotish/rules';
import { FAMOUS_CHARTS } from '../src/data/famousCharts.ts';
import { A4_GEOMETRY, planPrintContinuationPages } from '../src/utils/printLayout.ts';

describe('Real-world A4 pagination audit across all 36 FAMOUS_CHARTS', () => {
  const provider = new SwissEphemerisWasmProvider();

  beforeAll(async () => {
    await provider.init();
  });

  afterAll(() => {
    provider.dispose();
  });

  it('packs every famous chart cleanly within A4 page budget, with starter charts fitting on 2 A4 sheets', () => {
    const nowJd = 2461380.5; // 2026-12-06
    let twoPageCount = 0;
    let threePlusCount = 0;
    const summaryRows: string[] = [];

    for (const entry of FAMOUS_CHARTS) {
      const ut = localToUtDateTime(entry.localDateTime, entry.utcOffsetMinutes, entry.calendar);
      const chart = calculateFullChart(
        provider,
        ut,
        entry.coordinates,
        PRESET_CLASSIC_RU,
        entry.utcOffsetMinutes,
      );
      const yogaReport = evaluateChartYogas(chart, 'localized');
      const activeChain = findActiveVimshottariChainFromSummary(
        chart.vimshottari,
        chart.jdUt,
        nowJd,
        3,
      );

      const contPages = planPrintContinuationPages({
        hasActiveAntardashas: activeChain.length > 0,
        includeChalitCusps: false,
        yogaReport,
        notes: entry.notesRu,
        anonymize: false,
        locale: 'ru',
      });

      const totalPages = 1 + contPages.length;
      if (totalPages === 2) twoPageCount++;
      else threePlusCount++;

      const majorCount = yogaReport.all.filter((y) => y.category !== 'sambandha').length;
      const sambCount = yogaReport.all.length - majorCount;
      summaryRows.push(
        `${entry.id}: ${totalPages}p (maj=${majorCount}, samb=${sambCount}, notes=${entry.notesRu.length}c, blocks=${contPages.map((p) => `[${p.blocks.map((b) => `${b.kind}:${b.heightMm}`).join(',')}]=>${p.estimatedUsedMm}`).join(' | ')})`,
      );

      for (const p of contPages) {
        expect(p.estimatedUsedMm, entry.id).toBeLessThanOrEqual(A4_GEOMETRY.continuationBudgetMm);
      }
    }

    const multiPage = summaryRows.filter((d) => !d.includes(': 2p '));
    console.log(
      `[A4 Audit] ${FAMOUS_CHARTS.length} charts: ${twoPageCount} on 2 sheets, ${threePlusCount} on 3+ sheets\n  ${summaryRows.slice(0, 5).join('\n  ')}` +
        (multiPage.length > 0 ? `\n--- 3+ pages ---\n  ${multiPage.join('\n  ')}` : ''),
    );
    for (const entry of FAMOUS_CHARTS.filter((c) => c.isStarter)) {
      const row = summaryRows.find((r) => r.startsWith(`${entry.id}:`));
      expect(row, `starter ${entry.id}`).toContain(': 2p ');
    }
    expect(twoPageCount).toBeGreaterThanOrEqual(Math.floor(FAMOUS_CHARTS.length * 0.8));
  });
});
