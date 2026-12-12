import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ALL_KNOWLEDGE_ENTRIES,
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
const chapters = manifest.treatises.bphs?.chapters ?? [];
const documents = chapters.map((chapter) => validateChapterDoc(read(chapter.assetPath)));

describe('Sanskrit reading edition', () => {
  it('links each chapter to its pinned source and preserves unique, stable anchors', () => {
    expect(chapters).toHaveLength(97);
    for (const [i, doc] of documents.entries()) {
      const meta = chapters[i]!;
      expect(doc.chapter).toBe(String(i + 1));
      expect(doc.title).toEqual(meta.title);
      expect(doc.edition).toBe(manifest.treatises.bphs?.edition);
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
    }
    expect(documents.flatMap((doc) => doc.passages)).toHaveLength(3904);
  });

  it('documents the broken ending in 25 and distinguishes both verses numbered 60.12', () => {
    expect(documents[24]?.passages.at(-1)?.number).toBe('87');
    expect(documents[24]?.intro?.ru).toContain('87');
    const verses = documents[59]!.passages;
    expect(verses.filter((v) => doesPassageMatchVerseRef(v, '12'))).toHaveLength(2);
    for (const id of ['v12', 'v12b']) {
      expect(verses.filter((v) => doesPassageMatchVerseRef(v, id)).map((v) => v.id)).toEqual([id]);
    }
  });
});

describe('verified citations', () => {
  it('matches the edition, verse ranges and reverse links, without promoting background reading to evidence', () => {
    for (const entry of ALL_KNOWLEDGE_ENTRIES) {
      for (const source of entry.sources) {
        if (source.treatiseId !== 'bphs') continue;
        if (!source.edition) {
          expect(sourceRefToPediaRoute(source, entry.id).view).toBe('treatise');
          continue;
        }
        const doc = documents.find((item) => item.chapter === String(source.chapter))!;
        for (const { start, end } of parseVerseRanges(source.verses)) {
          for (let n = start; n <= end; n++) {
            const verse = doc.passages.find((v) => v.number === String(n));
            expect(verse?.synopses?.ru, `${entry.id} ${doc.chapter}.${n}`).toBeTruthy();
            const links = getEntriesForPassage([entry], 'bphs', doc.chapter, verse!);
            expect(links).toHaveLength(source.contextOnly ? 0 : 1);
          }
        }
      }
    }
    expect(ALL_KNOWLEDGE_ENTRIES.find((e) => e.id === 'chart.D9')?.sources[0]?.verses).toBe('12');
  });
});
