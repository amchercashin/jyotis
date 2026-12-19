import {
  doVerseRangesOverlap,
  indexesSource,
  isValidTreatiseId,
  normalizeChapterKey,
  parseVerseRanges,
} from './routing.ts';
import type { CorpusManifest, PassageKind, TextPassage, TreatiseChapterDoc } from './textTypes.ts';
import { TREATISES } from './treatises.ts';
import type { KnowledgeEntry, KnowledgeLocale, TreatiseId } from './types.ts';

const VALID_PASSAGE_KINDS = new Set<PassageKind>([
  'shloka',
  'sutra',
  'prose',
  'heading',
  'commentary',
]);

export interface ReferencedChapterInfo {
  readonly treatiseId: TreatiseId;
  readonly chapter: string;
  readonly entries: readonly KnowledgeEntry[];
  readonly verseRefs: readonly string[];
}

/**
 * Checks whether a single text passage matches a target verse citation or passage ID
 * (e.g. target "1-2" highlights passage with number "1", "2", "1-2", or id "v1-2").
 */
export function doesPassageMatchVerseRef(passage: TextPassage, verseRef?: string | null): boolean {
  if (!verseRef?.trim()) return false;
  const targetClean = verseRef.trim().toLowerCase();
  if (passage.id.toLowerCase() === targetClean) return true;
  // The reader copies exact IDs for duplicate verse numbers (e.g. 60.12).
  if (/^v\d+[a-z]?$/.test(targetClean)) return false;
  if (passage.number && passage.number.trim().toLowerCase() === targetClean) return true;

  const targetRanges = parseVerseRanges(verseRef);
  if (targetRanges.length === 0) return false;

  if (
    typeof passage.verseStart === 'number' &&
    typeof passage.verseEnd === 'number' &&
    Number.isFinite(passage.verseStart) &&
    Number.isFinite(passage.verseEnd)
  ) {
    return doVerseRangesOverlap(targetRanges, [
      {
        start: Math.min(passage.verseStart, passage.verseEnd),
        end: Math.max(passage.verseStart, passage.verseEnd),
      },
    ]);
  }

  const passageRanges = parseVerseRanges(passage.number ?? passage.id.replace(/^v/i, ''));
  if (passageRanges.length === 0) return false;
  return doVerseRangesOverlap(targetRanges, passageRanges);
}

/**
 * Natural chapter ordering: numeric chapters first in ascending order (1, 2, 10, 75),
 * followed by compound/alphanumeric chapter keys ("1.1", "1.2", "Appendix").
 */
export function compareChapterKeys(a: string, b: string): number {
  const numA = /^\d+(\.\d+)?$/.test(a) ? Number.parseFloat(a) : Number.NaN;
  const numB = /^\d+(\.\d+)?$/.test(b) ? Number.parseFloat(b) : Number.NaN;
  if (Number.isFinite(numA) && Number.isFinite(numB)) {
    if (numA !== numB) return numA - numB;
    return a.localeCompare(b, 'en', { numeric: true });
  }
  if (Number.isFinite(numA)) return -1;
  if (Number.isFinite(numB)) return 1;
  return a.localeCompare(b, 'en', { numeric: true });
}

/**
 * Builds a sorted chapter index for a treatise from all glossary & yoga source citations.
 * Works immediately even before full chapter text JSON files are populated.
 */
export function getReferencedChaptersByTreatise(
  entries: readonly KnowledgeEntry[],
  treatiseId: TreatiseId,
): readonly ReferencedChapterInfo[] {
  const map = new Map<string, { entries: Map<string, KnowledgeEntry>; verseRefs: Set<string> }>();

  for (const entry of entries) {
    for (const src of entry.sources) {
      if (src.treatiseId !== treatiseId || src.chapter === undefined) continue;
      if (!indexesSource(src)) continue;
      const ch = normalizeChapterKey(src.chapter);
      if (!ch) continue;
      let bucket = map.get(ch);
      if (!bucket) {
        bucket = { entries: new Map(), verseRefs: new Set() };
        map.set(ch, bucket);
      }
      bucket.entries.set(entry.id, entry);
      if (src.verses?.trim()) {
        bucket.verseRefs.add(src.verses.trim());
      }
    }
  }

  return [...map.entries()]
    .sort(([a], [b]) => compareChapterKeys(a, b))
    .map(([chapter, bucket]) => ({
      treatiseId,
      chapter,
      entries: [...bucket.entries.values()],
      verseRefs: [...bucket.verseRefs].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })),
    }));
}

export function getEntriesForChapter(
  entries: readonly KnowledgeEntry[],
  treatiseId: TreatiseId,
  chapter: number | string,
): readonly KnowledgeEntry[] {
  const target = normalizeChapterKey(chapter);
  return entries.filter((entry) =>
    entry.sources.some(
      (src) =>
        src.treatiseId === treatiseId &&
        indexesSource(src) &&
        src.chapter !== undefined &&
        normalizeChapterKey(src.chapter) === target,
    ),
  );
}

/**
 * Reverse-indexes glossary terms and yogas anchored to a specific passage inside a chapter,
 * merging explicit `passage.termIds` with overlapping `SourceRef` citations.
 */
export function getEntriesForPassage(
  entries: readonly KnowledgeEntry[],
  treatiseId: TreatiseId,
  chapter: number | string,
  passage: TextPassage,
): readonly KnowledgeEntry[] {
  const targetChapter = normalizeChapterKey(chapter);
  const explicitIds = new Set(passage.termIds ?? []);
  const matched: KnowledgeEntry[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    if (explicitIds.has(entry.id)) {
      if (!seen.has(entry.id)) {
        seen.add(entry.id);
        matched.push(entry);
      }
      continue;
    }

    const citedHere = entry.sources.some((src) => {
      if (src.treatiseId !== treatiseId || src.chapter === undefined) return false;
      if (!indexesSource(src)) return false;
      if (normalizeChapterKey(src.chapter) !== targetChapter) return false;
      if (src.shlokaId && src.shlokaId === passage.id) return true;
      if (src.verses && doesPassageMatchVerseRef(passage, src.verses)) return true;
      return false;
    });

    if (citedHere && !seen.has(entry.id)) {
      seen.add(entry.id);
      matched.push(entry);
    }
  }

  return matched;
}

export function formatChapterHeading(
  treatiseId: TreatiseId,
  chapter: string,
  locale: KnowledgeLocale,
): string {
  const tr = TREATISES[treatiseId];
  return locale === 'ru'
    ? `${tr.shortName.ru} · Глава ${chapter}`
    : `${tr.shortName.en} · Chapter ${chapter}`;
}

function asOptionalNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parsePassage(raw: unknown, idx: number): TextPassage {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Invalid passage at index ${idx}: expected object`);
  }
  const obj = raw as Record<string, unknown>;
  const id = asOptionalNonEmptyString(obj.id) ?? `p${idx + 1}`;
  const kindRaw = typeof obj.kind === 'string' ? obj.kind : 'shloka';
  if (!VALID_PASSAGE_KINDS.has(kindRaw as PassageKind)) {
    throw new Error(`Invalid passage kind "${kindRaw}" on passage "${id}"`);
  }
  const number =
    typeof obj.number === 'number' ? String(obj.number) : asOptionalNonEmptyString(obj.number);
  const devanagari = asOptionalNonEmptyString(obj.devanagari);
  const iast = asOptionalNonEmptyString(obj.iast);

  let translations: Partial<{ ru: string; en: string }> | undefined;
  if (obj.translations && typeof obj.translations === 'object') {
    const tr = obj.translations as Record<string, unknown>;
    const ru = asOptionalNonEmptyString(tr.ru);
    const en = asOptionalNonEmptyString(tr.en);
    if (ru || en) {
      translations = { ...(ru ? { ru } : {}), ...(en ? { en } : {}) };
    }
  } else {
    // Allow shorthand top-level `ru` / `en` strings for ergonomic authoring
    const ru = asOptionalNonEmptyString(obj.ru);
    const en = asOptionalNonEmptyString(obj.en);
    if (ru || en) {
      translations = { ...(ru ? { ru } : {}), ...(en ? { en } : {}) };
    }
  }

  let workingTranslation: Partial<{ ru: string; en: string }> | undefined;
  if (obj.workingTranslation && typeof obj.workingTranslation === 'object') {
    const wt = obj.workingTranslation as Record<string, unknown>;
    const ru = asOptionalNonEmptyString(wt.ru);
    const en = asOptionalNonEmptyString(wt.en);
    if (ru || en) {
      workingTranslation = { ...(ru ? { ru } : {}), ...(en ? { en } : {}) };
    }
  }

  if (!devanagari && !iast && !translations && !workingTranslation) {
    throw new Error(
      `Passage "${id}" must contain at least one text layer (devanagari, iast, ru, or en)`,
    );
  }

  const synopses = obj.synopses as Record<string, unknown> | undefined;
  const synopsisRu = asOptionalNonEmptyString(synopses?.ru);
  const synopsisEn = asOptionalNonEmptyString(synopses?.en);
  let commentary: Partial<{ ru: string; en: string }> | undefined;
  if (obj.commentary && typeof obj.commentary === 'object') {
    const cm = obj.commentary as Record<string, unknown>;
    const ru = asOptionalNonEmptyString(cm.ru);
    const en = asOptionalNonEmptyString(cm.en);
    if (ru || en) {
      commentary = { ...(ru ? { ru } : {}), ...(en ? { en } : {}) };
    }
  }

  const parsedRanges = parseVerseRanges(number);
  const firstRange = parsedRanges[0];
  const lastRange = parsedRanges[parsedRanges.length - 1];
  const verseStart =
    typeof obj.verseStart === 'number' && Number.isFinite(obj.verseStart)
      ? obj.verseStart
      : firstRange?.start;
  const verseEnd =
    typeof obj.verseEnd === 'number' && Number.isFinite(obj.verseEnd)
      ? obj.verseEnd
      : lastRange?.end;

  const termIds = Array.isArray(obj.termIds)
    ? obj.termIds.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : undefined;

  return {
    id,
    kind: kindRaw as PassageKind,
    ...(number ? { number } : {}),
    ...(verseStart !== undefined ? { verseStart } : {}),
    ...(verseEnd !== undefined ? { verseEnd } : {}),
    ...(devanagari ? { devanagari } : {}),
    ...(iast ? { iast } : {}),
    ...(translations ? { translations } : {}),
    ...(workingTranslation ? { workingTranslation } : {}),
    ...(synopsisRu || synopsisEn
      ? {
          synopses: {
            ...(synopsisRu ? { ru: synopsisRu } : {}),
            ...(synopsisEn ? { en: synopsisEn } : {}),
          },
        }
      : {}),
    ...(commentary ? { commentary } : {}),
    ...(termIds && termIds.length > 0 ? { termIds } : {}),
  };
}

/**
 * Validates and normalizes an untrusted JSON payload into a typed TreatiseChapterDoc.
 * Used both for static corpus chunks and locally imported user chapter files.
 */
export function validateChapterDoc(raw: unknown): TreatiseChapterDoc {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Chapter JSON must be an object');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1) {
    throw new Error(`Unsupported chapter schemaVersion: ${String(obj.schemaVersion)} (expected 1)`);
  }
  const treatiseRaw = typeof obj.treatiseId === 'string' ? obj.treatiseId.trim() : '';
  if (!isValidTreatiseId(treatiseRaw)) {
    throw new Error(`Unknown treatiseId: "${treatiseRaw}"`);
  }
  const chapter =
    typeof obj.chapter === 'number' || typeof obj.chapter === 'string'
      ? normalizeChapterKey(obj.chapter)
      : '';
  if (!chapter) {
    throw new Error('Missing or empty chapter identifier');
  }

  const treatiseMeta = TREATISES[treatiseRaw];
  const edition = asOptionalNonEmptyString(obj.edition) ?? treatiseMeta.edition;

  const titleObj =
    obj.title && typeof obj.title === 'object' ? (obj.title as Record<string, unknown>) : null;
  const titleRu = asOptionalNonEmptyString(titleObj?.ru) ?? `Глава ${chapter}`;
  const titleEn = asOptionalNonEmptyString(titleObj?.en) ?? `Chapter ${chapter}`;

  let sanskritTitle: { iast: string; devanagari: string } | undefined;
  if (obj.sanskritTitle && typeof obj.sanskritTitle === 'object') {
    const sk = obj.sanskritTitle as Record<string, unknown>;
    const iast = asOptionalNonEmptyString(sk.iast);
    const devanagari = asOptionalNonEmptyString(sk.devanagari);
    if (iast || devanagari) {
      sanskritTitle = { iast: iast ?? '', devanagari: devanagari ?? '' };
    }
  }

  let intro: Partial<{ ru: string; en: string }> | undefined;
  if (obj.intro && typeof obj.intro === 'object') {
    const inp = obj.intro as Record<string, unknown>;
    const ru = asOptionalNonEmptyString(inp.ru);
    const en = asOptionalNonEmptyString(inp.en);
    if (ru || en) {
      intro = { ...(ru ? { ru } : {}), ...(en ? { en } : {}) };
    }
  }

  let attribution: TreatiseChapterDoc['attribution'];
  if (obj.attribution && typeof obj.attribution === 'object') {
    const attr = obj.attribution as Record<string, unknown>;
    const sanskritSource = asOptionalNonEmptyString(attr.sanskritSource);
    const noteObj =
      attr.translationNote && typeof attr.translationNote === 'object'
        ? (attr.translationNote as Record<string, unknown>)
        : null;
    const noteRu = asOptionalNonEmptyString(noteObj?.ru);
    const noteEn = asOptionalNonEmptyString(noteObj?.en);
    if (sanskritSource || noteRu || noteEn) {
      attribution = {
        ...(sanskritSource ? { sanskritSource } : {}),
        ...(noteRu || noteEn
          ? {
              translationNote: {
                ...(noteRu ? { ru: noteRu } : {}),
                ...(noteEn ? { en: noteEn } : {}),
              },
            }
          : {}),
      };
    }
  }

  if (!Array.isArray(obj.passages) || obj.passages.length === 0) {
    throw new Error('Chapter JSON must include a non-empty "passages" array');
  }
  const passages = obj.passages.map((p, idx) => parsePassage(p, idx));

  return {
    schemaVersion: 1,
    treatiseId: treatiseRaw,
    edition,
    chapter,
    title: { ru: titleRu, en: titleEn },
    ...(sanskritTitle ? { sanskritTitle } : {}),
    ...(intro ? { intro } : {}),
    ...(attribution ? { attribution } : {}),
    passages,
  };
}

export function validateCorpusManifest(raw: unknown): CorpusManifest {
  if (!raw || typeof raw !== 'object') {
    return { schemaVersion: 1, updatedAt: '', treatises: {} };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1 || !obj.treatises || typeof obj.treatises !== 'object') {
    return { schemaVersion: 1, updatedAt: '', treatises: {} };
  }
  const treatises: CorpusManifest['treatises'] = {};
  const rawTreatises = obj.treatises as Record<string, unknown>;
  for (const [key, val] of Object.entries(rawTreatises)) {
    if (!isValidTreatiseId(key) || !val || typeof val !== 'object') continue;
    const trObj = val as Record<string, unknown>;
    if (!Array.isArray(trObj.chapters)) continue;
    const chapters = trObj.chapters
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c) => {
        const chapter =
          typeof c.chapter === 'number' || typeof c.chapter === 'string'
            ? normalizeChapterKey(c.chapter)
            : '';
        const edition = asOptionalNonEmptyString(c.edition);
        const assetPath = asOptionalNonEmptyString(c.assetPath) ?? '';
        const titleObj =
          c.title && typeof c.title === 'object' ? (c.title as Record<string, unknown>) : null;
        return {
          chapter,
          assetPath,
          ...(edition ? { edition } : {}),
          title: {
            ru: asOptionalNonEmptyString(titleObj?.ru) ?? `Глава ${chapter}`,
            en: asOptionalNonEmptyString(titleObj?.en) ?? `Chapter ${chapter}`,
          },
          verseCount:
            typeof c.verseCount === 'number' && Number.isFinite(c.verseCount) ? c.verseCount : 0,
          ...(typeof c.synopsisCount === 'number' ? { synopsisCount: c.synopsisCount } : {}),
          ...(typeof c.workingTranslationCount === 'number'
            ? { workingTranslationCount: c.workingTranslationCount }
            : {}),
          ...(typeof c.hasSanskrit === 'boolean' ? { hasSanskrit: c.hasSanskrit } : {}),
          ...(Array.isArray(c.languages)
            ? {
                languages: c.languages.filter((l): l is 'ru' | 'en' => l === 'ru' || l === 'en'),
              }
            : {}),
        };
      })
      .filter((c) => c.chapter.length > 0 && c.assetPath.length > 0);
    (treatises as Record<string, unknown>)[key] = {
      treatiseId: key,
      edition: asOptionalNonEmptyString(trObj.edition) ?? TREATISES[key].edition,
      chapters,
    };
  }
  return {
    schemaVersion: 1,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
    treatises,
  };
}

/**
 * Generates a ready-to-fill chapter JSON template pre-populated with referenced verses
 * and linked glossary IDs for a given treatise chapter.
 */
export function createChapterTemplate(
  entries: readonly KnowledgeEntry[],
  treatiseId: TreatiseId,
  chapter: string,
): TreatiseChapterDoc {
  const tr = TREATISES[treatiseId];
  const chapterEntries = getEntriesForChapter(entries, treatiseId, chapter);
  const refs = new Map<string, string[]>();

  for (const entry of chapterEntries) {
    for (const src of entry.sources) {
      if (src.treatiseId !== treatiseId || src.chapter === undefined) continue;
      if (!indexesSource(src) || normalizeChapterKey(src.chapter) !== normalizeChapterKey(chapter))
        continue;
      const key = src.verses?.trim() || '1';
      const list = refs.get(key) ?? [];
      if (!list.includes(entry.id)) list.push(entry.id);
      refs.set(key, list);
    }
  }

  const sortedRefs =
    refs.size > 0
      ? [...refs.entries()].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
      : [['1', [] as string[]] as const];

  const passages: TextPassage[] = sortedRefs.map(([verseNum, termIds]) => {
    const parsed = parseVerseRanges(verseNum);
    const first = parsed[0];
    const last = parsed[parsed.length - 1];
    return {
      id: `v${verseNum.replace(/[^a-zA-Z0-9-]+/g, '_')}`,
      number: verseNum,
      ...(first ? { verseStart: first.start } : {}),
      ...(last ? { verseEnd: last.end } : {}),
      kind: 'shloka',
      devanagari: '...',
      iast: '...',
      translations: {
        ru: 'Текст перевода шлоки или абзаца...',
        en: 'English translation of the verse or paragraph...',
      },
      ...(termIds.length > 0 ? { termIds } : {}),
    };
  });

  return {
    schemaVersion: 1,
    treatiseId,
    edition: tr.edition,
    chapter: normalizeChapterKey(chapter),
    title: {
      ru: `${tr.shortName.ru} — Глава ${chapter}`,
      en: `${tr.shortName.en} — Chapter ${chapter}`,
    },
    attribution: {
      sanskritSource: 'Public-domain Sanskrit corpus (fill source)',
      translationNote: {
        ru: 'Укажите источник перевода / комментарий',
        en: 'Specify translation source or editorial note',
      },
    },
    passages,
  };
}
