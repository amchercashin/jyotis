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
const jha = new Map([
  [16, [32, 98, 15]],
  [18, [42, 107, 17]],
  [20, [32, 115, 19]],
  [22, [11, 122, 21]],
  [23, [14, 124, 21]],
  [35, [50, 216, 34]],
]);

describe('Sanskrit reading editions', () => {
  it.each([
    ['bphs', bphs, 3938, 174, 3938],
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
        expect(doc.edition).toBe(meta.edition ?? manifest.treatises[id]?.edition);
        const restored = id === 'bphs' && jha.get(i + 1);
        if (restored) {
          const [count, scan, duplicate] = restored;
          expect(meta.verseCount).toBe(count);
          expect(doc.edition).toContain('Sītārāma Jhā');
          expect(doc.attribution?.sanskritSource).toBe(
            `https://archive.org/details/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh/page/n${scan}/mode/1up`,
          );
          expect(doc.intro?.ru).toContain(`главы ${duplicate}`);
          expect(doc.intro?.en).toContain(`chapter ${duplicate}`);
        } else {
          expect(doc.edition).toContain('Wikisource');
          expect(doc.attribution?.sanskritSource).toMatch(
            /^https:\/\/sa\.wikisource\.org\/w\/index\.php\?oldid=\d+$/,
          );
        }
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
    const pair = verses.filter((v) => doesPassageMatchVerseRef(v, '12'));
    expect(pair).toHaveLength(2);
    expect(pair[0]?.workingTranslation).not.toEqual(pair[1]?.workingTranslation);
    for (const id of ['v12', 'v12b']) {
      expect(verses.filter((v) => doesPassageMatchVerseRef(v, id)).map((v) => v.id)).toEqual([id]);
    }
  });

  it('keeps the chapter 3 pilot fully translated and surfaces its six open uncertainties', () => {
    const chapter3 = bphs[2]!;
    expect(chapter3.intro?.ru).toContain('Пилотный AI-перевод');
    expect(chapter3.passages.filter((v) => v.workingTranslation?.ru)).toHaveLength(74);
    for (const doc of bphs) {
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
  });

  it('retains the bilingual notes, the normalized spelling and the three editorial decisions', () => {
    const notes = bphs.flatMap((c) => c.passages).filter((v) => v.commentary);
    expect(notes).toHaveLength(1281);
    expect(notes.every((v) => v.commentary?.en && v.commentary.ru)).toBe(true);
    expect(bphs[42]?.passages[17]?.devanagari).toMatch(/^अथांशायु/);
    expect(bphs[28]?.passages[28]?.iast).toContain('bāṃdhavarjitāḥ');
    expect(bphs[28]?.passages[28]?.commentary?.ru).toContain('bādhavarjitāḥ');
    expect(bphs[34]?.passages[37]?.workingTranslation?.ru).toContain('Чхатра');
    expect(bphs[34]?.passages[37]?.commentary?.en).toContain('ātapatre');
    expect(bphs[42]?.passages[57]?.commentary?.en).toContain('applies only to Guru');
  });

  it.each([
    [16, 23, 'соединена с Манди', 'joined with Māndi'],
    [35, 27, 'привязаны к родным', 'Attached to relatives'],
    [43, 66, 'третьем и одиннадцатом', 'third and eleventh'],
    [66, 64, 'кроме Гуру и Ситы', 'except Guru and Sita'],
    [80, 34, 'пятый дом', 'fifth house'],
    [82, 12, 'и внизу живота.', 'lower abdomen is auspicious'],
  ] as const)('retains the reviewed meaning of %i.%i in both languages', (ch, n, ru, en) => {
    const pair = bphs[ch - 1]?.passages[n - 1]?.workingTranslation;
    expect(pair?.ru).toContain(ru);
    expect(pair?.en).toContain(en);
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
        expect(doc.edition).toContain('Wikisource');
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
