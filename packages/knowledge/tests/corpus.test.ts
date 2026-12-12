import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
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
      expect(doc.attribution?.sanskritSource).toMatch(/^https:\/\/sa\.wikisource\.org\/w\/index\.php\?oldid=\d+$/);
      expect(doc.passages).toHaveLength(meta.verseCount);
      expect(new Set(doc.passages.map((v) => v.id)).size).toBe(meta.verseCount);
      expect(doc.passages.every((v) => v.iast && v.devanagari && v.verseStart)).toBe(true);
      expect(doc.passages.every((v) => !v.translations)).toBe(true);
      expect(doc.passages.filter((v) => v.synopses?.en && v.synopses.ru)).toHaveLength(meta.synopsisCount ?? 0);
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
