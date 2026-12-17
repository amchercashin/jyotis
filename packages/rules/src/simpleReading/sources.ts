import type { CelestialBody, RashiIndex } from '@jyotish/core';
import { BUNDLED_CHAPTERS, sourceRefToPediaRoute } from '@jyotish/knowledge/routing';
import { TREATISES } from '@jyotish/knowledge/sources';
import type { KnowledgeLocale, SourceRef } from '@jyotish/knowledge';
import type { SimpleCitation } from './types.ts';

/**
 * Chapters in the bundled BPHS sa-wikisource edition that already carry full
 * working translations (chapters 1–19) or editorial synopses on key verses.
 * As parallel translations land in packages/knowledge/texts, links using the
 * same chapter/verse routes automatically display the new translations.
 */
const BPHS_TRANSLATED_CHAPTERS = new Set<number>([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
]);

const BPHS_SYNOPSIS_CHAPTERS = new Set<number>([
  3, 6, 7, 8, 11, 26, 27, 32, 34, 36, 37, 41, 44, 46, 51, 66, 72, 74, 75, 92,
]);

function formatShortRef(ref: SourceRef, locale: KnowledgeLocale): string {
  const tr = TREATISES[ref.treatiseId];
  const short = tr.shortName[locale];
  if (ref.chapter === undefined) return short;
  if (ref.verses) return `${short} ${ref.chapter}.${ref.verses}`;
  return locale === 'ru' ? `${short} гл. ${ref.chapter}` : `${short} Ch. ${ref.chapter}`;
}

function describeAvailability(ref: SourceRef, locale: KnowledgeLocale): string {
  const ru = locale === 'ru';
  if (ref.treatiseId === 'bphs' && ref.edition === 'sa-wikisource' && ref.chapter !== undefined) {
    const ch = Number(ref.chapter);
    if (BPHS_TRANSLATED_CHAPTERS.has(ch)) {
      return ru ? 'есть рабочий перевод' : 'working translation available';
    }
    if (BPHS_SYNOPSIS_CHAPTERS.has(ch)) {
      return ru ? 'санскрит и краткий пересказ' : 'Sanskrit and synopsis';
    }
    return ru ? 'санскрит (перевод в работе)' : 'Sanskrit text (translation in progress)';
  }
  if (ref.treatiseId === 'muhurta_chintamani' && ref.edition === 'sa-wikisource') {
    return ru ? 'санскрит и краткий пересказ' : 'Sanskrit and synopsis';
  }
  if (!BUNDLED_CHAPTERS[ref.treatiseId]) {
    return ru ? 'справка о трактате' : 'treatise overview';
  }
  return ru ? 'открыть в читалке' : 'open in reader';
}

export function makeCitation(
  source: SourceRef,
  locale: KnowledgeLocale,
  knowledgeId?: string,
): SimpleCitation {
  const tr = TREATISES[source.treatiseId];
  const label = formatShortRef(source, locale);
  const avail = describeAvailability(source, locale);
  const openVerb = locale === 'ru' ? 'Открыть источник' : 'Open source';
  const title = `${openVerb}: ${tr.fullName[locale]}${source.chapter !== undefined ? (locale === 'ru' ? `, гл. ${source.chapter}` : `, Ch. ${source.chapter}`) : ''}${source.verses ? (locale === 'ru' ? `, ст. ${source.verses}` : `, v. ${source.verses}`) : ''} (${avail})`;

  // If a treatise has bundled chapters and this ref carries a verified edition,
  // route directly to the exact chapter + verse; otherwise route safely to the treatise card.
  const canOpenChapter = Boolean(source.edition && BUNDLED_CHAPTERS[source.treatiseId]);
  const route = canOpenChapter
    ? sourceRefToPediaRoute(source, knowledgeId)
    : { view: 'treatise' as const, treatiseId: source.treatiseId };

  return {
    source,
    label,
    title,
    route,
    ...(knowledgeId ? { knowledgeId } : {}),
  };
}

/** Deduplicate citations by treatise + chapter + verses. */
export function dedupeCitations(list: readonly SimpleCitation[]): readonly SimpleCitation[] {
  const seen = new Set<string>();
  const out: SimpleCitation[] = [];
  for (const c of list) {
    const key = `${c.source.treatiseId}:${c.source.chapter ?? ''}:${c.source.verses ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

// ============================================================================
// Verified sa-wikisource BPHS citations (checked by unit tests against corpus)
// ============================================================================

export const BPHS_GRAHA_VERSES: Record<CelestialBody, string> = {
  Sun: '12, 14',
  Moon: '12, 14',
  Mars: '12, 14',
  Mercury: '12, 14',
  Jupiter: '13-14',
  Venus: '13-14',
  Saturn: '13, 15',
  Rahu: '10-11, 15',
  Ketu: '10-11, 15',
};

export const BPHS_RASHI_VERSES: Record<RashiIndex, string> = {
  0: '6-7',
  1: '8',
  2: '9-10',
  3: '10-11',
  4: '12',
  5: '13-14',
  6: '15-16',
  7: '16-17',
  8: '17-19',
  9: '19-20',
  10: '21-22',
  11: '22-24',
};

export function grahaSourceRef(body: CelestialBody): SourceRef {
  return {
    treatiseId: 'bphs',
    edition: 'sa-wikisource',
    chapter: 3,
    verses: BPHS_GRAHA_VERSES[body],
  };
}

export function dignitySourceRef(): SourceRef {
  return {
    treatiseId: 'bphs',
    edition: 'sa-wikisource',
    chapter: 3,
    verses: '49-60',
  };
}

export function rashiSourceRef(signIndex: RashiIndex): SourceRef {
  return {
    treatiseId: 'bphs',
    edition: 'sa-wikisource',
    chapter: 4,
    verses: BPHS_RASHI_VERSES[signIndex],
  };
}

export function houseSourceRef(house: number): SourceRef {
  return {
    treatiseId: 'bphs',
    edition: 'sa-wikisource',
    chapter: 11,
    verses: String(house + 1),
  };
}

export function houseEvaluationSourceRef(): SourceRef {
  return {
    treatiseId: 'bphs',
    edition: 'sa-wikisource',
    chapter: 11,
    verses: '14-16',
  };
}

/**
 * BPHS Ch. 24 (Bhavesha-phala): 144 verses mapping lord of house 1..12
 * placed in house 1..12 via (fromHouse - 1) * 12 + toHouse.
 */
export function houseLordInHouseSourceRef(fromHouse: number, toHouse: number): SourceRef {
  const verse = (fromHouse - 1) * 12 + toHouse;
  return {
    treatiseId: 'bphs',
    edition: 'sa-wikisource',
    chapter: 24,
    verses: String(verse),
  };
}

export function aspectsSourceRef(): SourceRef {
  return {
    treatiseId: 'bphs',
    edition: 'sa-wikisource',
    chapter: 26,
    verses: '4',
  };
}

export function vimshottariSourceRef(): SourceRef {
  return {
    treatiseId: 'bphs',
    edition: 'sa-wikisource',
    chapter: 46,
    verses: '12-16',
  };
}

export function gandantaSourceRef(): SourceRef {
  return {
    treatiseId: 'bphs',
    edition: 'sa-wikisource',
    chapter: 92,
    verses: '1-4',
  };
}

export function nakshatraMuhurtaSourceRef(muhurtaVerse: string): SourceRef {
  return {
    treatiseId: 'muhurta_chintamani',
    edition: 'sa-wikisource',
    chapter: 2,
    verses: muhurtaVerse,
  };
}

export function pickYogaCitations(
  sources: readonly SourceRef[],
  locale: KnowledgeLocale,
  knowledgeId?: string,
): readonly SimpleCitation[] {
  const bundled = sources.filter((s) => Boolean(s.edition && BUNDLED_CHAPTERS[s.treatiseId]));
  const chosen = bundled.length > 0 ? bundled.slice(0, 2) : sources.slice(0, 1);
  return dedupeCitations(chosen.map((s) => makeCitation(s, locale, knowledgeId)));
}
