import { describe, expect, it } from 'vitest';
import {
  ALL_KNOWLEDGE_ENTRIES,
  buildCanonicalPassageKey,
  buildStandalonePediaUrl,
  compareChapterKeys,
  createChapterTemplate,
  decodePediaHash,
  doesPassageMatchVerseRef,
  encodePediaHash,
  getEntriesForChapter,
  getEntriesForPassage,
  getReferencedChaptersByTreatise,
  isStandalonePediaSearch,
  parseVerseRanges,
  sourceRefToPediaRoute,
  validateChapterDoc,
  type PediaRoute,
  type TextPassage,
} from '../src/index.ts';

describe('@jyotish/knowledge full-text engine & routing', () => {
  it('parses single verses, ranges, en-dashes, lists, and sub-verse suffixes cleanly', () => {
    expect(parseVerseRanges('4')).toEqual([{ start: 4, end: 4 }]);
    expect(parseVerseRanges('1-2')).toEqual([{ start: 1, end: 2 }]);
    expect(parseVerseRanges('шл. 63–69')).toEqual([{ start: 63, end: 69 }]);
    expect(parseVerseRanges('v. 1-2, 5; 12a-13b')).toEqual([
      { start: 1, end: 2 },
      { start: 5, end: 5 },
      { start: 12, end: 13 },
    ]);
    expect(parseVerseRanges('')).toEqual([]);
  });

  it('matches passages by exact ID, verse number, and overlapping verse ranges', () => {
    const p1: TextPassage = {
      id: 'v1-2',
      number: '1-2',
      verseStart: 1,
      verseEnd: 2,
      kind: 'shloka',
      translations: { ru: 'Шлоки 1–2' },
    };
    const p4: TextPassage = {
      id: 'v4',
      number: '4',
      kind: 'shloka',
      translations: { ru: 'Шлока 4' },
    };

    expect(doesPassageMatchVerseRef(p1, '1')).toBe(true);
    expect(doesPassageMatchVerseRef(p1, '2-3')).toBe(true);
    expect(doesPassageMatchVerseRef(p1, 'v1-2')).toBe(true);
    expect(doesPassageMatchVerseRef(p1, '4')).toBe(false);
    expect(doesPassageMatchVerseRef(p4, '3-5')).toBe(true);
    expect(doesPassageMatchVerseRef(p4, '1-2')).toBe(false);
  });

  it('encodes and decodes all PediaRoute variants without colliding with #chart= hashes', () => {
    const routes: PediaRoute[] = [
      { view: 'glossary' },
      { view: 'glossary', termId: 'yoga.pancha_mahapurusha' },
      { view: 'glossary', category: 'yogas' },
      { view: 'treatise', treatiseId: 'bphs' },
      { view: 'chapter', treatiseId: 'bphs', chapter: '75' },
      { view: 'chapter', treatiseId: 'bphs', chapter: '11', verseRef: '2', edition: 'local' },
      {
        view: 'chapter',
        treatiseId: 'bphs',
        chapter: '6',
        highlightTermId: 'chart.D9',
        edition: 'corpus',
      },
      {
        view: 'chapter',
        treatiseId: 'bphs',
        chapter: '75',
        verseRef: '1-2',
        highlightTermId: 'yoga.pancha_mahapurusha',
      },
    ];

    for (const r of routes) {
      const hash = encodePediaHash(r);
      expect(hash.startsWith('#pedia')).toBe(true);
      expect(decodePediaHash(hash)).toEqual(r);
    }

    // Must ignore shared chart hashes and empty hashes
    expect(decodePediaHash('')).toBeNull();
    expect(decodePediaHash('#chart=eyJ2IjoxfQ')).toBeNull();
    expect(decodePediaHash('#other')).toBeNull();

    expect(isStandalonePediaSearch('?window=pedia')).toBe(true);
    expect(isStandalonePediaSearch('?foo=1')).toBe(false);
    expect(
      buildStandalonePediaUrl('https://example.com', '/jyotis/', {
        view: 'chapter',
        treatiseId: 'bphs',
        chapter: '39',
        verseRef: '1-5',
      }),
    ).toBe('https://example.com/jyotis/?window=pedia#pedia/text/bphs/39/1-5');
    expect(buildCanonicalPassageKey('bphs', 75, '1-2')).toBe('bphs:75:1-2');
    expect(
      sourceRefToPediaRoute(
        { treatiseId: 'phaladeepika', chapter: 6, verses: '1-3' },
        'yoga.ruchaka',
      ),
    ).toEqual({
      view: 'chapter',
      treatiseId: 'phaladeepika',
      chapter: '6',
      verseRef: '1-3',
      highlightTermId: 'yoga.ruchaka',
    });
  });

  it('indexes referenced chapters across treatises in natural numeric order and reverse-links passages', () => {
    const bphsChapters = getReferencedChaptersByTreatise(ALL_KNOWLEDGE_ENTRIES, 'bphs');
    expect(bphsChapters.length).toBeGreaterThan(5);

    // Ensure natural numeric ordering (e.g. chapter 3 comes before chapter 39 and 75)
    const keys = bphsChapters.map((c) => c.chapter);
    const sorted = [...keys].sort(compareChapterKeys);
    expect(keys).toEqual(sorted);

    // Verify reverse lookup for Phaladeepika Ch. 6 v. 1-2 matches Pancha Mahapurusha yogas
    const phalaCh6 = getEntriesForChapter(ALL_KNOWLEDGE_ENTRIES, 'phaladeepika', 6);
    expect(phalaCh6.some((e) => e.id === 'yoga.ruchaka')).toBe(true);

    const samplePassage: TextPassage = {
      id: 'v1-2',
      number: '1-2',
      verseStart: 1,
      verseEnd: 2,
      kind: 'shloka',
      translations: { ru: 'Тестовая шлока' },
    };
    const linked = getEntriesForPassage(ALL_KNOWLEDGE_ENTRIES, 'phaladeepika', '6', samplePassage);
    expect(linked.some((e) => e.id === 'yoga.ruchaka')).toBe(true);
    expect(linked.some((e) => e.id === 'yoga.pancha_mahapurusha')).toBe(true);
  });

  it('validates chapter JSON documents strictly and generates valid pre-filled chapter templates', () => {
    const template = createChapterTemplate(ALL_KNOWLEDGE_ENTRIES, 'bphs', '75');
    const validated = validateChapterDoc(template);
    expect(validated.treatiseId).toBe('bphs');
    expect(validated.chapter).toBe('75');
    expect(validated.passages.length).toBeGreaterThan(0);

    // Rejects invalid schema / missing passages / unknown treatise
    expect(() => validateChapterDoc({ schemaVersion: 2 })).toThrow();
    expect(() =>
      validateChapterDoc({ schemaVersion: 1, treatiseId: 'unknown', chapter: '1', passages: [] }),
    ).toThrow();
    expect(() =>
      validateChapterDoc({
        schemaVersion: 1,
        treatiseId: 'bphs',
        chapter: '1',
        passages: [{ id: 'v1', kind: 'shloka' }],
      }),
    ).toThrow();
  });
});
