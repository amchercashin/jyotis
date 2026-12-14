import type { PediaRoute, VerseRange } from './textTypes.ts';
import type { KnowledgeCategory, SourceRef, TreatiseId } from './types.ts';

export type {
  PediaDockMode,
  PediaFontScale,
  PediaReadingMode,
  PediaRoute,
  SanskritScriptMode,
  VerseRange,
} from './textTypes.ts';

export const VALID_TREATISE_IDS: ReadonlySet<TreatiseId> = new Set<TreatiseId>([
  'bphs',
  'phaladeepika',
  'saravali',
  'brihat_jataka',
  'surya_siddhanta',
  'jaimini_sutras',
  'muhurta_chintamani',
]);

/** Numbered sections shipped with the app. Used before the asynchronous index arrives. */
export const BUNDLED_CHAPTERS: Readonly<Partial<Record<TreatiseId, number>>> = {
  bphs: 97,
  muhurta_chintamani: 14,
};

/** The glossary can also cite editions that use a different verse numbering. */
export function indexesSource(ref: SourceRef): boolean {
  return !ref.contextOnly && (!BUNDLED_CHAPTERS[ref.treatiseId] || ref.edition === 'sa-wikisource');
}

const VALID_CATEGORIES = new Set<KnowledgeCategory>([
  'core',
  'dignity_relations',
  'statuses',
  'charts_vargas',
  'panchanga',
  'dashas',
  'nakshatras',
  'yogas',
]);

export function isValidTreatiseId(value: string): value is TreatiseId {
  return VALID_TREATISE_IDS.has(value as TreatiseId);
}

/**
 * Normalizes a chapter identifier into a compact URL-safe string (e.g. 75 -> "75", "1.2" -> "1.2").
 */
export function normalizeChapterKey(chapter: number | string): string {
  return String(chapter).trim();
}

/**
 * Parses classical verse citations such as "4", "1-2", "3–4", "12, 15", "63a-69b"
 * into normalized inclusive numeric ranges.
 */
export function parseVerseRanges(ref?: string | null): readonly VerseRange[] {
  if (!ref) return [];
  const cleaned = ref
    .trim()
    .replace(/^[vV]\.?\s*/, '')
    .replace(/^шл\.?\s*/i, '')
    .replace(/[–—]/g, '-');
  if (!cleaned) return [];

  const ranges: VerseRange[] = [];
  for (const part of cleaned.split(/[,;]+/)) {
    const token = part.trim();
    if (!token) continue;
    const rangeMatch = token.match(/^(\d+)[a-zа-я]?\s*-\s*(\d+)[a-zа-я]?$/i);
    if (rangeMatch?.[1] && rangeMatch[2]) {
      const a = Number.parseInt(rangeMatch[1], 10);
      const b = Number.parseInt(rangeMatch[2], 10);
      if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
        ranges.push({ start: Math.min(a, b), end: Math.max(a, b) });
      }
      continue;
    }
    const singleMatch = token.match(/^(\d+)[a-zа-я]?$/i);
    if (singleMatch?.[1]) {
      const n = Number.parseInt(singleMatch[1], 10);
      if (Number.isFinite(n) && n > 0) {
        ranges.push({ start: n, end: n });
      }
    }
  }
  return ranges;
}

export function doVerseRangesOverlap(
  a: readonly VerseRange[],
  b: readonly VerseRange[],
): boolean {
  for (const ra of a) {
    for (const rb of b) {
      if (ra.start <= rb.end && rb.start <= ra.end) {
        return true;
      }
    }
  }
  return false;
}

export function buildCanonicalPassageKey(
  treatiseId: TreatiseId,
  chapter: number | string,
  verseRef?: string,
): string {
  const ch = normalizeChapterKey(chapter);
  return verseRef ? `${treatiseId}:${ch}:${verseRef.trim()}` : `${treatiseId}:${ch}`;
}

export function sourceRefToPediaRoute(
  ref: SourceRef,
  highlightTermId?: string,
): PediaRoute {
  if (BUNDLED_CHAPTERS[ref.treatiseId] && !ref.edition) {
    return { view: 'treatise', treatiseId: ref.treatiseId };
  }
  if (ref.chapter !== undefined && String(ref.chapter).trim().length > 0) {
    return {
      view: 'chapter',
      treatiseId: ref.treatiseId,
      chapter: normalizeChapterKey(ref.chapter),
      ...(ref.verses ? { verseRef: ref.verses.trim() } : {}),
      ...(highlightTermId ? { highlightTermId } : {}),
    };
  }
  return {
    view: 'treatise',
    treatiseId: ref.treatiseId,
  };
}

/**
 * Encodes a Jyotishpedia route into a human-readable URL hash that never collides
 * with shared chart hashes (`#chart=...`).
 *
 * Examples:
 * - `#pedia`
 * - `#pedia/term/yoga.gajakesari`
 * - `#pedia/treatise/bphs`
 * - `#pedia/text/bphs/75`
 * - `#pedia/text/bphs/75/1-2`
 */
export function encodePediaHash(route: PediaRoute): string {
  if (route.view === 'glossary') {
    if (route.termId) {
      return `#pedia/term/${encodeURIComponent(route.termId)}`;
    }
    if (route.category && route.category !== 'all') {
      return `#pedia/cat/${encodeURIComponent(route.category)}`;
    }
    return '#pedia';
  }
  if (route.view === 'treatise') {
    return `#pedia/treatise/${encodeURIComponent(route.treatiseId)}`;
  }
  const base = `#pedia/text/${encodeURIComponent(route.treatiseId)}/${encodeURIComponent(route.chapter)}`;
  const withVerse = route.verseRef ? `${base}/${encodeURIComponent(route.verseRef)}` : base;
  const query: string[] = [];
  if (route.highlightTermId) query.push(`from=${encodeURIComponent(route.highlightTermId)}`);
  if (route.edition) query.push(`edition=${route.edition}`);
  return query.length > 0 ? `${withVerse}?${query.join('&')}` : withVerse;
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function getQueryParam(query: string, key: string): string | null {
  const clean = query.replace(/^\?/, '');
  if (!clean) return null;
  for (const part of clean.split('&')) {
    if (!part) continue;
    const eq = part.indexOf('=');
    const k = safeDecode(eq >= 0 ? part.slice(0, eq) : part);
    if (k === key) {
      return safeDecode(eq >= 0 ? part.slice(eq + 1).replace(/\+/g, ' ') : '');
    }
  }
  return null;
}

/**
 * Decodes a `#pedia...` URL hash into a typed PediaRoute, or returns `null` for non-pedia hashes
 * (such as `#chart=...` or empty hashes).
 */
export function decodePediaHash(hash: string): PediaRoute | null {
  const clean = hash.replace(/^#/, '').trim();
  if (!clean || (clean !== 'pedia' && !clean.startsWith('pedia/'))) {
    return null;
  }

  const [pathPart = '', queryPart = ''] = clean.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  // segments[0] === 'pedia'
  if (segments.length === 1) {
    return { view: 'glossary' };
  }

  const kind = segments[1];
  if (kind === 'term' && segments[2]) {
    return { view: 'glossary', termId: safeDecode(segments[2]) };
  }

  if (kind === 'cat' && segments[2]) {
    const cat = safeDecode(segments[2]);
    if (VALID_CATEGORIES.has(cat as KnowledgeCategory)) {
      return { view: 'glossary', category: cat as KnowledgeCategory };
    }
    return { view: 'glossary' };
  }

  if (kind === 'treatise' && segments[2]) {
    const tr = safeDecode(segments[2]);
    if (isValidTreatiseId(tr)) {
      return { view: 'treatise', treatiseId: tr };
    }
    return { view: 'glossary' };
  }

  if (kind === 'text' && segments[2] && segments[3]) {
    const tr = safeDecode(segments[2]);
    const chapter = safeDecode(segments[3]).trim();
    if (isValidTreatiseId(tr) && chapter.length > 0) {
      const verseRef = segments[4] ? safeDecode(segments[4]).trim() : undefined;
      const edition = getQueryParam(queryPart, 'edition');
      let highlightTermId: string | undefined;
      if (queryPart) {
        const from = getQueryParam(queryPart, 'from')?.trim();
        if (from) highlightTermId = from;
      }
      return {
        view: 'chapter',
        treatiseId: tr,
        chapter,
        ...(verseRef ? { verseRef } : {}),
        ...(highlightTermId ? { highlightTermId } : {}),
        ...(edition === 'local' || edition === 'corpus' ? { edition } : {}),
      };
    }
    return { view: 'glossary' };
  }

  return { view: 'glossary' };
}

export function arePediaRoutesEqual(a: PediaRoute, b: PediaRoute): boolean {
  if (a.view !== b.view) return false;
  if (a.view === 'glossary' && b.view === 'glossary') {
    return a.termId === b.termId && a.category === b.category;
  }
  if (a.view === 'treatise' && b.view === 'treatise') {
    return a.treatiseId === b.treatiseId;
  }
  if (a.view === 'chapter' && b.view === 'chapter') {
    return (
      a.treatiseId === b.treatiseId &&
      a.chapter === b.chapter &&
      a.verseRef === b.verseRef &&
      a.highlightTermId === b.highlightTermId &&
      a.edition === b.edition
    );
  }
  return false;
}

export function isStandalonePediaSearch(search: string): boolean {
  return getQueryParam(search, 'window') === 'pedia';
}

export function buildStandalonePediaUrl(
  origin: string,
  pathname: string,
  route: PediaRoute,
): string {
  return `${origin}${pathname}?window=pedia${encodePediaHash(route)}`;
}
