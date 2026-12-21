import type { ChartYogaReport, DetectedYoga } from '@jyotish/rules';

// The SVG viewBox and its HTML contents use the same unscaled CSS pixels.
// The browser fits the whole sheet to its printable area, including in WebKit.
export const PRINT_WIDTH = 720;
export const PRINT_HEIGHT = 1030;
export const PRINT_VIEWS = ['D1', 'D9', 'CHANDRA', 'D10'] as const;

export type PrintBlock =
  | { kind: 'dasha' | 'structure' | 'strength' | 'chalitCusps' | 'overview' }
  | {
      kind: 'yogas';
      continued: boolean;
      rows: readonly (readonly DetectedYoga[])[];
      totalMajorCount: number;
      format: 'list' | 'cards' | 'large';
    }
  | { kind: 'sambandha'; items: readonly DetectedYoga[] }
  | { kind: 'notes'; continued: boolean; paragraphs: readonly string[] };

export interface PrintPage {
  blocks: PrintBlock[];
  freeHeight: number;
}

// Keep long paragraphs small enough to move as units, including unbroken URLs.
// Prefer whitespace and don't strand the last word of a long paragraph.
export function splitNotesIntoPrintableParagraphs(notes: string): string[] {
  const result: string[] = [];
  for (const raw of notes.split(/\r\n?|\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const chars = Array.from(line);
    let start = 0;
    while (chars.length - start > 720) {
      let end = start + 600;
      while (end > start + 300 && chars[end] !== ' ') end--;
      if (end === start + 300) end = start + 600;
      result.push(chars.slice(start, end).join(''));
      start = end;
      if (chars[start] === ' ') start++;
    }
    result.push(chars.slice(start).join(''));
  }
  return result;
}

export function buildPrintBlocks(
  yogaReport: ChartYogaReport,
  includeChalitCusps: boolean,
  notes: string,
  anonymize: boolean,
): PrintBlock[] {
  const blocks: PrintBlock[] = [
    { kind: 'overview' },
    { kind: 'dasha' },
    { kind: 'structure' },
    { kind: 'strength' },
  ];
  if (includeChalitCusps) blocks.push({ kind: 'chalitCusps' });

  const major = yogaReport.all.filter((y) => y.category !== 'sambandha');
  const links = yogaReport.all.filter((y) => y.category === 'sambandha');
  if (major.length || !links.length) {
    const rows = [];
    const format = major.length > 12 ? 'list' : major.length <= 8 ? 'large' : 'cards';
    const columns = format === 'list' ? 1 : 2;
    for (let i = 0; i < major.length; i += columns) rows.push(major.slice(i, i + columns));
    blocks.push({ kind: 'yogas', continued: false, rows, totalMajorCount: major.length, format });
  }
  if (links.length) blocks.push({ kind: 'sambandha', items: links });
  const paragraphs = anonymize ? [] : splitNotesIntoPrintableParagraphs(notes);
  if (paragraphs.length) blocks.push({ kind: 'notes', continued: false, paragraphs });
  return blocks;
}

export interface MeasuredSection {
  block: PrintBlock;
  // Everything repeated when the section continues (title, borders, padding).
  overhead: number;
  heights: number[];
  gap: number;
}

export function measurePrintBody(body: HTMLElement, blocks: PrintBlock[]): PrintPage[] {
  const gap = (el: Element) => Number.parseFloat(getComputedStyle(el).rowGap) || 0;
  const height = (el: Element) => el.getBoundingClientRect().height;
  const sections = blocks.map((block, i) => {
    const section = body.children[i]!;
    const parts = section.querySelector('.print-yogas-rows, .print-notes-box');
    if (!parts) return { block, overhead: 0, heights: [height(section)], gap: 0 };
    const heights = Array.from(parts.children, height);
    const innerGap = gap(parts);
    return {
      block,
      overhead:
        height(section) - heights.reduce((a, b) => a + b, 0) - (heights.length - 1) * innerGap,
      heights,
      gap: innerGap,
    };
  });
  // Leave room for subpixel rounding when the printer scales the SVG.
  return paginatePrintBlocks(sections, height(body) - 6, gap(body));
}

function sliceBlock(block: PrintBlock, start: number, end: number): PrintBlock {
  if (block.kind === 'yogas') {
    return { ...block, continued: start > 0, rows: block.rows.slice(start, end) };
  }
  if (block.kind === 'notes') {
    return { ...block, continued: start > 0, paragraphs: block.paragraphs.slice(start, end) };
  }
  return block;
}

/**
 * Break only between sections, complete yoga rows or note paragraphs. Among
 * layouts with the fewest sheets, minimise squared unused space. This moves
 * material back from a full sheet when the next would contain a single line.
 */
export function paginatePrintBlocks(
  sections: MeasuredSection[],
  capacity: number,
  sectionGap: number,
): PrintPage[] {
  const units = sections.flatMap((section) =>
    section.heights.map((height, index) => ({ section, index, height })),
  );
  const firstVariable = units.findIndex(({ section: { block } }) =>
    ['yogas', 'sambandha', 'notes'].includes(block.kind),
  );
  type Break = { pages: number; cost: number; next: number; freeHeight: number };
  const best: Break[] = [];
  best[units.length] = { pages: 0, cost: 0, next: units.length, freeHeight: 0 };
  for (let i = units.length - 1; i >= 0; i--) {
    let used = 0;
    for (let j = i; j < units.length; j++) {
      const { section, height } = units[j]!;
      const starts = j === i || units[j - 1]!.section !== section;
      used += height + (starts ? section.overhead + (j === i ? 0 : sectionGap) : section.gap);
      if (used > capacity && j > i) break;
      const next = j + 1;
      // The reference tables belong on sheet 2. Split the core only if a
      // future section makes it physically impossible to keep it together.
      if (next < firstVariable && used + sectionGap + units[next]!.height <= capacity) continue;
      const rest = best[next]!;
      const freeHeight = capacity - used;
      const pages = 1 + rest.pages;
      const split = units[next]?.section === section;
      const cost = rest.cost + freeHeight ** 2 + (split ? (capacity * 0.18) ** 2 : 0);
      const old = best[i];
      if (!old || pages < old.pages || (pages === old.pages && cost < old.cost)) {
        best[i] = { pages, cost, next, freeHeight };
      }
    }
  }

  const pages: PrintPage[] = [];
  let i = 0;
  while (i < units.length) {
    const { next, freeHeight } = best[i]!;
    const blocks: PrintBlock[] = [];
    while (i < next) {
      const { section, index } = units[i]!;
      const count = Math.min(next - i, section.heights.length - index);
      blocks.push(sliceBlock(section.block, index, index + count));
      i += count;
    }
    pages.push({ blocks, freeHeight });
  }
  return pages;
}
