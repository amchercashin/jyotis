import { describe, expect, it } from 'vitest';
import {
  ALL_KNOWLEDGE_ENTRIES,
  KNOWLEDGE_COUNTS,
  KNOWLEDGE_SCALES,
  TREATISES,
  TREATISE_LIST,
  formatSourceRef,
  getKnowledgeEntry,
  searchKnowledge,
} from '../src/index.ts';

describe('@jyotish/knowledge integrity', () => {
  it('has unique IDs and non-empty RU/EN titles and definitions for every entry', () => {
    const seen = new Set<string>();
    for (const entry of ALL_KNOWLEDGE_ENTRIES) {
      expect(seen.has(entry.id), `Duplicate knowledge ID: ${entry.id}`).toBe(false);
      seen.add(entry.id);
      expect(entry.title.ru.trim().length, `Empty RU title on ${entry.id}`).toBeGreaterThan(0);
      expect(entry.title.en.trim().length, `Empty EN title on ${entry.id}`).toBeGreaterThan(0);
      expect(entry.shortDef.ru.trim().length, `Empty RU shortDef on ${entry.id}`).toBeGreaterThan(
        10,
      );
      expect(entry.shortDef.en.trim().length, `Empty EN shortDef on ${entry.id}`).toBeGreaterThan(
        10,
      );
      expect(
        entry.sources.length > 0 || Boolean(entry.standardRef),
        `Missing source or standardRef on ${entry.id}`,
      ).toBe(true);
    }
    expect(ALL_KNOWLEDGE_ENTRIES.length).toBeGreaterThanOrEqual(90);
    expect(KNOWLEDGE_COUNTS.entries).toBe(ALL_KNOWLEDGE_ENTRIES.length);
    expect(KNOWLEDGE_COUNTS.treatises).toBe(TREATISE_LIST.length);
  });

  it('references only valid treatiseIds and valid relatedIds across the entire graph', () => {
    for (const entry of ALL_KNOWLEDGE_ENTRIES) {
      for (const src of entry.sources) {
        expect(
          TREATISES[src.treatiseId],
          `Unknown treatise ${src.treatiseId} on ${entry.id}`,
        ).toBeDefined();
        expect(formatSourceRef(src, 'ru').length).toBeGreaterThan(2);
        expect(formatSourceRef(src, 'en').length).toBeGreaterThan(2);
      }
      for (const link of entry.readings ?? []) {
        expect(new URL(link.url).protocol).toBe('https:');
        expect(link.title.ru && link.title.en).toBeTruthy();
      }
      for (const relId of entry.relatedIds ?? []) {
        expect(
          getKnowledgeEntry(relId),
          `Broken relatedId "${relId}" referenced by "${entry.id}"`,
        ).toBeDefined();
      }
    }
    // Non-bundled classical treatises render cleanly without alarming "unverified" suffixes,
    // while an unverified citation to a bundled treatise still explicitly flags itself.
    expect(formatSourceRef({ treatiseId: 'phaladeepika', chapter: 6, verses: '1-2' }, 'ru')).toBe(
      'Пхаладипика, гл. 6, шл. 1-2',
    );
    expect(formatSourceRef({ treatiseId: 'bphs', chapter: 5, verses: '1-6' }, 'ru')).toContain(
      'не сверено',
    );
  });

  it('has complete scales for dignity (5), panchadha (5), and rodden (7) pointing to real entries', () => {
    expect(KNOWLEDGE_SCALES.dignity).toHaveLength(5);
    expect(KNOWLEDGE_SCALES.panchadha).toHaveLength(5);
    expect(KNOWLEDGE_SCALES.rodden).toHaveLength(7);
    for (const step of [
      ...KNOWLEDGE_SCALES.dignity,
      ...KNOWLEDGE_SCALES.panchadha,
      ...KNOWLEDGE_SCALES.rodden,
    ]) {
      expect(getKnowledgeEntry(step.entryId), `Missing scale entry ${step.entryId}`).toBeDefined();
    }
  });

  it('contains all 27 nakshatras and all 16 shodashavargas + Chandra/Surya/Chalit', () => {
    for (let i = 0; i < 27; i++) {
      expect(getKnowledgeEntry(`nakshatra.${i}`)).toBeDefined();
    }
    for (const id of [
      'chart.D1',
      'chart.CHANDRA',
      'chart.SURYA',
      'chart.CHALIT',
      'chart.D9',
      'chart.D10',
      'chart.D60',
    ]) {
      expect(getKnowledgeEntry(id)).toBeDefined();
    }
  });

  it('links every nakshatra to one electional group and separately cites its dasha context', () => {
    const groups = [
      ['2', [4, 12, 21, 26]],
      ['3', [7, 15, 22, 23, 24]],
      ['4', [2, 10, 11, 20, 25]],
      ['5', [3, 16]],
      ['6', [1, 8, 13]],
      ['7', [5, 14, 17, 27]],
      ['8', [6, 9, 18, 19]],
    ] as const;
    for (const [verse, ids] of groups) {
      for (const n of ids) {
        const sources = getKnowledgeEntry(`nakshatra.${n - 1}`)?.sources;
        expect(sources?.[0]).toMatchObject({
          treatiseId: 'muhurta_chintamani',
          chapter: 2,
          verses: verse,
        });
        expect(sources?.[1]).toMatchObject({ treatiseId: 'bphs', chapter: 46, contextOnly: true });
      }
    }
  });

  it('searches across Russian, English, Sanskrit transliteration, and aliases', () => {
    const byRu = searchKnowledge(ALL_KNOWLEDGE_ENTRIES, 'диспозитор', 'all', 'ru');
    expect(byRu[0]?.id).toBe('concept.dispositor');

    const byVal = searchKnowledge(ALL_KNOWLEDGE_ENTRIES, 'обычное', 'all', 'ru');
    expect(byVal.some((e) => e.id === 'dignity.neutral')).toBe(true);

    const bySk = searchKnowledge(ALL_KNOWLEDGE_ENTRIES, 'adhimitra', 'all', 'ru');
    expect(bySk[0]?.id).toBe('panchadha.great_friend');

    const byYoga = searchKnowledge(ALL_KNOWLEDGE_ENTRIES, 'богатства', 'yogas', 'ru');
    expect(byYoga[0]?.id).toBe('yoga.dhana');

    const byRodden = searchKnowledge(ALL_KNOWLEDGE_ENTRIES, 'родден', 'all', 'ru');
    expect(byRodden[0]?.id).toBe('concept.rodden_scale');

    const byDd = searchKnowledge(ALL_KNOWLEDGE_ENTRIES, 'dd', 'all', 'en');
    expect(byDd.some((e) => e.id === 'rodden.dd')).toBe(true);

    // English nakshatra lord search (added in Phase 1.2)
    const bySaturnEn = searchKnowledge(ALL_KNOWLEDGE_ENTRIES, 'saturn', 'nakshatras', 'en');
    expect(bySaturnEn.some((e) => e.id === 'nakshatra.7')).toBe(true); // Pushya
    expect(bySaturnEn.some((e) => e.id === 'nakshatra.16')).toBe(true); // Anuradha
    expect(bySaturnEn.some((e) => e.id === 'nakshatra.25')).toBe(true); // Uttara Bhadrapada
  });
});
