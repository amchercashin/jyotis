import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ALL_KNOWLEDGE_ENTRIES,
  BUNDLED_CHAPTERS,
  getEntriesForPassage,
  parseVerseRanges,
  sourceRefToPediaRoute,
  doesPassageMatchVerseRef,
  validateChapterDoc,
  validateCorpusManifest,
} from '../src/index.ts';

function read(asset: string): unknown {
  return JSON.parse(readFileSync(new URL(`../texts/${asset}`, import.meta.url), 'utf8'));
}

const manifest = validateCorpusManifest(read('manifest.json'));
const docs = (id: 'bphs' | 'muhurta_chintamani') =>
  manifest.treatises[id]!.chapters.map((chapter) => validateChapterDoc(read(chapter.assetPath)));
const bphs = docs('bphs');
const muhurta = docs('muhurta_chintamani');

describe('Sanskrit reading editions', () => {
  it.each([
    ['bphs', bphs, 3904, 174, 498],
    ['muhurta_chintamani', muhurta, 488, 29, 0],
  ] as const)(
    'checks the pinned sources, layers and anchors in %s',
    (id, documents, total, notes, workings) => {
      const chapters = manifest.treatises[id]!.chapters;
      expect(chapters).toHaveLength(BUNDLED_CHAPTERS[id]!);
      for (const [i, doc] of documents.entries()) {
        const meta = chapters[i]!;
        expect(doc.chapter).toBe(String(i + 1));
        expect(doc.title).toEqual(meta.title);
        expect(doc.treatiseId).toBe(id);
        expect(doc.edition).toBe(manifest.treatises[id]?.edition);
        expect(doc.attribution?.sanskritSource).toMatch(
          /^https:\/\/sa\.wikisource\.org\/w\/index\.php\?oldid=\d+$/,
        );
        expect(doc.passages).toHaveLength(meta.verseCount);
        expect(new Set(doc.passages.map((v) => v.id)).size).toBe(meta.verseCount);
        expect(doc.passages.every((v) => v.iast && v.devanagari && v.verseStart)).toBe(true);
        expect(doc.passages.every((v) => !v.translations)).toBe(true);
        expect(doc.passages.filter((v) => v.synopses?.en && v.synopses.ru)).toHaveLength(
          meta.synopsisCount ?? 0,
        );
        expect(
          doc.passages.filter((v) => v.workingTranslation?.en && v.workingTranslation.ru),
        ).toHaveLength(meta.workingTranslationCount ?? 0);
      }
      const verses = documents.flatMap((doc) => doc.passages);
      expect(verses).toHaveLength(total);
      expect(verses.filter((v) => v.synopses)).toHaveLength(notes);
      expect(verses.filter((v) => v.workingTranslation)).toHaveLength(workings);
    },
  );

  it('retains irregular numbering and labels the epilogue in Muhurta Chintamani', () => {
    expect(muhurta.every((doc) => doc.attribution?.sanskritSource?.endsWith('oldid=84877'))).toBe(
      true,
    );
    expect(muhurta[1]!.intro?.ru).toContain('Þ');
    expect(muhurta[5]!.passages[22]!.id).toBe('v24');
    expect(muhurta[10]!.passages[14]!.id).toBe('v158');
    for (const n of ['53', '62']) {
      const vs = muhurta[10]!.passages.filter((v) => doesPassageMatchVerseRef(v, n));
      expect(vs.map((v) => v.id)).toEqual([`v${n}`, `v${n}b`]);
    }
    expect(muhurta[13]!.intro?.en).toContain('epilogue');
  });

  it('documents the broken ending in 25 and distinguishes both verses numbered 60.12', () => {
    expect(bphs[24]?.passages.at(-1)?.number).toBe('87');
    expect(bphs[24]?.intro?.ru).toContain('87');
    const verses = bphs[59]!.passages;
    expect(verses.filter((v) => doesPassageMatchVerseRef(v, '12'))).toHaveLength(2);
    for (const id of ['v12', 'v12b']) {
      expect(verses.filter((v) => doesPassageMatchVerseRef(v, id)).map((v) => v.id)).toEqual([id]);
    }
  });

  it('keeps the chapter 3 pilot fully translated and surfaces its six open uncertainties', () => {
    const chapter3 = bphs[2]!;
    expect(chapter3.intro?.ru).toContain('Пилотный AI-перевод');
    expect(chapter3.passages.filter((v) => v.workingTranslation?.ru)).toHaveLength(74);
    for (const doc of bphs.slice(0, 19)) {
      expect(doc.passages.every((v) => v.workingTranslation?.ru && v.workingTranslation.en)).toBe(
        true,
      );
    }
    expect(chapter3.passages.filter((v) => v.commentary?.ru && v.commentary.en)).toHaveLength(6);
    expect(chapter3.passages.filter((v) => v.commentary?.ru).map((v) => v.number)).toEqual([
      '22',
      '55',
      '71',
      '72',
      '73',
      '74',
    ]);
    // Batch 1 (chapters 1–2, 4–19): all 170 translator uncertainties surfaced as bilingual commentary
    const batch1Commentary = bphs
      .slice(0, 19)
      .filter((doc) => doc.chapter !== '3')
      .flatMap((doc) => doc.passages)
      .filter((v) => v.commentary?.ru && v.commentary.en);
    expect(batch1Commentary).toHaveLength(170);
    // Chapters 16 and 18 disclose verbatim Wikisource duplication of chapters 15 and 17
    expect(bphs[15]?.intro?.ru).toContain('главы 15');
    expect(bphs[15]?.intro?.en).toContain('chapter 15');
    expect(bphs[17]?.intro?.ru).toContain('главы 17');
    expect(bphs[17]?.intro?.en).toContain('chapter 17');
  });
});

describe('verified citations', () => {
  it('verifies 100% of bundled treatise citations against pinned edition, verses, synopses and reverse links', () => {
    for (const entry of ALL_KNOWLEDGE_ENTRIES) {
      for (const source of entry.sources) {
        if (!BUNDLED_CHAPTERS[source.treatiseId]) continue;
        const documents = source.treatiseId === 'bphs' ? bphs : muhurta;
        expect(
          source.edition,
          `Unverified bundled citation on ${entry.id}: ${source.treatiseId} ch.${source.chapter}`,
        ).toBe('sa-wikisource');
        const doc = documents.find((item) => item.chapter === String(source.chapter))!;
        expect(doc, `Missing chapter ${source.chapter} for ${entry.id}`).toBeDefined();
        for (const { start, end } of parseVerseRanges(source.verses)) {
          for (let n = start; n <= end; n++) {
            const verse = doc.passages.find((v) => v.number === String(n));
            expect(verse?.synopses?.ru, `${entry.id} ${doc.chapter}.${n}`).toBeTruthy();
            const links = getEntriesForPassage([entry], source.treatiseId, doc.chapter, verse!);
            expect(links).toHaveLength(source.contextOnly ? 0 : 1);
          }
        }
      }
    }
    expect(ALL_KNOWLEDGE_ENTRIES.find((e) => e.id === 'chart.D9')?.sources[0]?.verses).toBe('12');
    expect(
      sourceRefToPediaRoute({ treatiseId: 'bphs', chapter: 5, verses: '1-6' }, 'test').view,
    ).toBe('treatise');
  });
});
