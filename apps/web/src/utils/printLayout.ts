import type { VargaId } from '@jyotish/core';
import type { ChartYogaReport, DetectedYoga } from '@jyotish/rules';
import type { Locale } from '../i18n/terms.ts';
import { buildPrintDocumentTitle, type ChartSlotsTuple } from './chartHelpers.ts';

export { buildPrintDocumentTitle };

/** Physical A4 portrait geometry used for deterministic print sheet packing */
export const A4_GEOMETRY = {
  pageWidthMm: 210,
  pageHeightMm: 297,
  marginYmm: 9,
  marginXmm: 10,
  printableWidthMm: 190,
  printableHeightMm: 279,
  continuationHeaderMm: 7,
  continuationFooterMm: 5.5,
  /**
   * Safety room left between the planned block budget and the 279 mm printable
   * height (279 - 7 header - 5.5 footer - 244 budget = 22.5 mm), before the
   * inter-block gaps. Informational only: `continuationBudgetMm` is the value
   * used by the pagination planner; it was calibrated against the real 190 mm
   * print column, where wrapping is ~10% taller than at screen width.
   */
  safetyBufferMm: 22.5,
  /** Rendered `.print-page-body { gap: 2.8mm }` between adjacent blocks */
  bodyGapMm: 2.8,
  /**
   * Safe content budget per continuation page (Page 2+). Block estimates plus
   * the 2.8 mm body gaps must fit here. Verified against real A4 PDFs of all 36
   * famous charts: no page overflows and planner page count === PDF page count.
   */
  continuationBudgetMm: 244,
} as const;

/**
 * Reserved height (mm) for the compact v2.2 strength/Jaimini block
 * (Shadbala, Bhavabala, Jaimini, active Chara/Yogini dasha chains).
 * Measured against the real 190 mm print column: the section renders at ~39.8 mm
 * in RU; the planner adds the 2.8 mm `.print-page-body` gap separately. 40 mm
 * covers the section head, wrapping and rounding without over-reserving.
 */
export const STRENGTH_BLOCK_HEIGHT_MM = 40;

export type YogaRowPair = readonly [DetectedYoga] | readonly [DetectedYoga, DetectedYoga];

export type PrintBlock =
  | { readonly kind: 'dasha'; readonly heightMm: number }
  | { readonly kind: 'structure'; readonly heightMm: number }
  | { readonly kind: 'strength'; readonly heightMm: number }
  | { readonly kind: 'chalitCusps'; readonly heightMm: number }
  | {
      readonly kind: 'yogas';
      readonly continued: boolean;
      readonly dense: boolean;
      readonly rows: readonly YogaRowPair[];
      readonly totalMajorCount: number;
      readonly emptyNotice?: boolean;
      readonly heightMm: number;
    }
  | {
      readonly kind: 'sambandha';
      readonly items: readonly DetectedYoga[];
      readonly heightMm: number;
    }
  | {
      readonly kind: 'notes';
      readonly continued: boolean;
      readonly paragraphs: readonly string[];
      readonly heightMm: number;
    }
  | {
      readonly kind: 'blankNotes';
      readonly lineCount: number;
      readonly heightMm: number;
    };

export interface PrintContinuationPage {
  readonly pageNumber: number;
  readonly blocks: readonly PrintBlock[];
  readonly estimatedUsedMm: number;
}

export interface PlanContinuationInput {
  readonly hasActiveAntardashas: boolean;
  readonly includeChalitCusps: boolean;
  readonly yogaReport: ChartYogaReport | null;
  readonly notes: string;
  readonly anonymize: boolean;
  readonly locale: Locale;
  /** Optional override for the compact v2.2 strength/Jaimini block height. */
  readonly strengthHeightMm?: number;
}

const NON_VARGA_VIEWS = new Set<string>(['CHANDRA', 'SURYA', 'CHALIT']);

/**
 * Picks the extra varga column for the Page-1 Grahas table so it mirrors the user's
 * 4-chart grid (first non-D1/non-D9 varga among the 4 slots, defaulting to D10).
 */
export function resolvePrintExtraVarga(chartSlots: ChartSlotsTuple): VargaId {
  for (const slot of chartSlots) {
    if (slot !== 'D1' && slot !== 'D9' && !NON_VARGA_VIEWS.has(slot)) {
      return slot as VargaId;
    }
  }
  return 'D10';
}

/** Conservative physical height estimate (mm) for a single compact yoga card in a 2-col grid */
export function estimateYogaCardHeightMm(
  yoga: DetectedYoga,
  locale: Locale,
  dense = false,
): number {
  const ru = locale === 'ru';
  const name = ru ? yoga.nameRu : yoga.nameEn;
  const explanation = ru ? yoga.explanationRu : yoga.explanationEn;

  // Inner card width ~89mm: at 7.1pt ~60 chars/line; in dense 6.7pt ~65 chars/line
  const titleLimit = dense ? 30 : 28;
  const formulaCols = dense ? 63 : 58;
  const footCols = dense ? 68 : 62;

  const titleLines = name.length > titleLimit ? 2 : 1;
  const titleMm = titleLines * (dense ? 3.05 : 3.3);
  const formulaLines = Math.max(1, Math.ceil(explanation.length / formulaCols));
  const formulaMm = formulaLines * (dense ? 2.8 : 3.05);

  const modsChars = yoga.modifiers.reduce(
    (sum, m) => sum + (ru ? m.labelRu.length : m.labelEn.length) + 4,
    0,
  );
  const srcChars = yoga.sources.length * 13;
  const footerChars = modsChars + srcChars;
  const footerMm =
    footerChars > 0
      ? Math.max(1, Math.ceil(footerChars / footCols)) * (dense ? 2.55 : 2.8) + 0.4
      : 0;

  // Vertical padding + border + internal gaps
  const chromeMm = dense ? 2.6 : 3.5;
  return Math.ceil((titleMm + formulaMm + footerMm + chromeMm) * 10) / 10;
}

/** Conservative physical height estimate (mm) for a 2-column row of yoga cards */
function estimateYogaRowHeightMm(row: YogaRowPair, locale: Locale, dense = false): number {
  const left = estimateYogaCardHeightMm(row[0], locale, dense);
  const right = row[1] ? estimateYogaCardHeightMm(row[1], locale, dense) : 0;
  return Math.max(left, right) + (dense ? 1.45 : 2.0);
}

/** Splits consultation notes into paragraphs, safely wrapping oversized single-line walls of text */
export function splitNotesIntoPrintableParagraphs(rawNotes: string): string[] {
  const normalized = rawNotes.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const maxChunkChars = 900;
  const minTailChars = 160;
  const result: string[] = [];

  for (const rawLine of normalized.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.length <= maxChunkChars + minTailChars) {
      result.push(line);
      continue;
    }

    // Break very long single paragraphs on balanced word boundaries (never leaving a 1-word orphan)
    let remaining = line;
    while (remaining.length > maxChunkChars + minTailChars) {
      let cut = remaining.lastIndexOf(' ', maxChunkChars);
      if (cut < maxChunkChars * 0.5) {
        cut = maxChunkChars;
      }
      result.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).trim();
    }
    if (remaining) result.push(remaining);
  }

  return result;
}

function estimateNoteParagraphHeightMm(para: string): number {
  // Full 184mm inner width at 7.8pt -> ~116 chars/line safely, 3.55mm line-height
  const lines = Math.max(1, Math.ceil(para.length / 116));
  return lines * 3.55 + 1.5;
}

function estimateSambandhaHeightMm(items: readonly DetectedYoga[], locale: Locale): number {
  const ru = locale === 'ru';
  const totalChars = items.reduce(
    (sum, item) => sum + (ru ? item.nameRu.length : item.nameEn.length) + 10,
    0,
  );
  const lines = Math.max(1, Math.ceil(totalChars / 112));
  return 5.2 + lines * 3.1 + 3.4;
}

/**
 * Deterministically packs all analytical sections (Page 2+) into whole A4 pages so
 * any chart — minimal, yoga-heavy, historical, or note-heavy — always prints cleanly
 * on an exact integer number of balanced A4 sheets without awkward orphan spillovers.
 */
export function planPrintContinuationPages(input: PlanContinuationInput): PrintContinuationPage[] {
  const budget = A4_GEOMETRY.continuationBudgetMm;
  const gapMm = A4_GEOMETRY.bodyGapMm;
  const pages: { blocks: PrintBlock[]; usedMm: number }[] = [{ blocks: [], usedMm: 0 }];

  const currentPage = () => pages[pages.length - 1]!;
  const startNewPage = () => {
    if (currentPage().blocks.length > 0) {
      pages.push({ blocks: [], usedMm: 0 });
    }
  };
  const pushBlock = (block: PrintBlock) => {
    const page = currentPage();
    const gapBefore = page.blocks.length > 0 ? gapMm : 0;
    if (page.blocks.length > 0 && page.usedMm + gapBefore + block.heightMm > budget) {
      startNewPage();
    }
    const target = currentPage();
    const pageGap = target.blocks.length > 0 ? gapMm : 0;
    target.blocks.push(block);
    target.usedMm += pageGap + block.heightMm;
  };

  // 1. Vimshottari Dasha (Mahadashas + Active Antardashas when applicable)
  const dashaHeightMm = input.hasActiveAntardashas ? 50 : 33;
  pushBlock({ kind: 'dasha', heightMm: dashaHeightMm });

  // 2. Structural Passport (Functional Nature + Time Sensitivity)
  pushBlock({ kind: 'structure', heightMm: 20 });

  // 2b. v2.2 strength/Jaimini result: Shadbala, Bhavabala, Jaimini and current
  // Chara/Yogini chains. Always included: the consultation result must not omit
  // the verified v2.2 calculations.
  pushBlock({
    kind: 'strength',
    heightMm: input.strengthHeightMm ?? STRENGTH_BLOCK_HEIGHT_MM,
  });

  // 3. Sripati Bhava Chalit Cusps (when user enabled cusps or Chalit slot)
  if (input.includeChalitCusps) {
    pushBlock({ kind: 'chalitCusps', heightMm: 36 });
  }

  // 4. Classical Yogas (major yogas in 2-col rows + compact Sambandha strip)
  if (input.yogaReport) {
    const majorYogas = input.yogaReport.all.filter((y) => y.category !== 'sambandha');
    const sambandhaYogas = input.yogaReport.all.filter((y) => y.category === 'sambandha');

    if (majorYogas.length === 0 && sambandhaYogas.length === 0) {
      pushBlock({
        kind: 'yogas',
        continued: false,
        dense: false,
        rows: [],
        totalMajorCount: 0,
        emptyNotice: true,
        heightMm: 11,
      });
    } else {
      if (majorYogas.length > 0) {
        const dense = majorYogas.length > 8;
        const allRows: YogaRowPair[] = [];
        for (let i = 0; i < majorYogas.length; i += 2) {
          const left = majorYogas[i]!;
          const right = majorYogas[i + 1];
          allRows.push(right ? [left, right] : [left]);
        }

        const headingMm = 6.5;
        const trailingGapMm = 2.5;
        let idx = 0;
        let continued = false;

        while (idx < allRows.length) {
          const firstRowMm = estimateYogaRowHeightMm(allRows[idx]!, input.locale, dense);
          const gapBefore = currentPage().blocks.length > 0 ? gapMm : 0;
          // Avoid orphan heading: ensure at least heading + 1 full row + trailing gap fit on current page
          if (
            currentPage().blocks.length > 0 &&
            currentPage().usedMm + gapBefore + headingMm + trailingGapMm + firstRowMm > budget
          ) {
            startNewPage();
          }

          const page = currentPage();
          const pageGap = page.blocks.length > 0 ? gapMm : 0;
          const chunkRows: YogaRowPair[] = [];
          let chunkMm = headingMm + trailingGapMm;

          while (idx < allRows.length) {
            const row = allRows[idx]!;
            const rowMm = estimateYogaRowHeightMm(row, input.locale, dense);
            if (chunkRows.length > 0 && page.usedMm + pageGap + chunkMm + rowMm > budget) {
              break;
            }
            chunkRows.push(row);
            chunkMm += rowMm;
            idx++;
          }

          page.blocks.push({
            kind: 'yogas',
            continued,
            dense,
            rows: chunkRows,
            totalMajorCount: majorYogas.length,
            heightMm: chunkMm,
          });
          page.usedMm += pageGap + chunkMm;
          continued = true;
        }
      }

      if (sambandhaYogas.length > 0) {
        pushBlock({
          kind: 'sambandha',
          items: sambandhaYogas,
          heightMm: estimateSambandhaHeightMm(sambandhaYogas, input.locale),
        });
      }
    }
  }

  // 5. Consultation Notes (if present and not anonymized)
  const noteParagraphs = input.anonymize ? [] : splitNotesIntoPrintableParagraphs(input.notes);
  if (noteParagraphs.length > 0) {
    const headingMm = 7.5;
    const totalNotesMm =
      headingMm + noteParagraphs.reduce((sum, p) => sum + estimateNoteParagraphHeightMm(p), 0) + 4;

    const gapBeforeNotes = currentPage().blocks.length > 0 ? gapMm : 0;
    const freeNow = budget - currentPage().usedMm - gapBeforeNotes;
    // Anti-stub: if full notes fit on 1 fresh page and current page has very little room left,
    // move the whole Notes section cleanly onto the next sheet instead of a 2–3 line stub.
    if (
      currentPage().blocks.length > 0 &&
      totalNotesMm <= budget &&
      totalNotesMm > freeNow &&
      freeNow < 42
    ) {
      startNewPage();
    }

    let idx = 0;
    let continued = false;
    while (idx < noteParagraphs.length) {
      const firstParaMm = estimateNoteParagraphHeightMm(noteParagraphs[idx]!);
      const gapBefore = currentPage().blocks.length > 0 ? gapMm : 0;
      if (
        currentPage().blocks.length > 0 &&
        currentPage().usedMm + gapBefore + headingMm + firstParaMm + 4 > budget
      ) {
        startNewPage();
      }

      const page = currentPage();
      const pageGap = page.blocks.length > 0 ? gapMm : 0;
      const chunkParas: string[] = [];
      let chunkMm = headingMm + 4;

      while (idx < noteParagraphs.length) {
        const para = noteParagraphs[idx]!;
        const paraMm = estimateNoteParagraphHeightMm(para);
        if (chunkParas.length > 0 && page.usedMm + pageGap + chunkMm + paraMm > budget) {
          break;
        }
        chunkParas.push(para);
        chunkMm += paraMm;
        idx++;
      }

      page.blocks.push({
        kind: 'notes',
        continued,
        paragraphs: chunkParas,
        heightMm: chunkMm,
      });
      page.usedMm += pageGap + chunkMm;
      continued = true;
    }
  } else {
    // 6. Quiet ruled handwritten consultation-notes area on the final sheet ONLY if ample room remains
    const lastPage = currentPage();
    const gapBeforeNotes = lastPage.blocks.length > 0 ? gapMm : 0;
    const freeMm = budget - lastPage.usedMm - gapBeforeNotes;
    if (freeMm >= 38) {
      const lineCount = Math.min(7, Math.max(4, Math.floor((freeMm - 14) / 7.5)));
      const blockMm = 10 + lineCount * 7.5;
      lastPage.blocks.push({
        kind: 'blankNotes',
        lineCount,
        heightMm: blockMm,
      });
      lastPage.usedMm += gapBeforeNotes + blockMm;
    }
  }

  return pages.map((p, idx) => ({
    pageNumber: idx + 2,
    blocks: p.blocks,
    estimatedUsedMm: Math.round(p.usedMm * 10) / 10,
  }));
}
