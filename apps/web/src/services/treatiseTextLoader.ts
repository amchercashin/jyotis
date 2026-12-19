import { channelKey } from './channel.ts';
import {
  normalizeChapterKey,
  validateChapterDoc,
  validateCorpusManifest,
  type ChapterSummary,
  type CorpusManifest,
  type TreatiseChapterDoc,
  type TreatiseId,
} from '@jyotish/knowledge';

const LOCAL_DB_NAME = channelKey('jyotish_local_texts_v1');
const LOCAL_STORE_NAME = 'chapters';

export interface LoadedChapterResult {
  readonly doc: TreatiseChapterDoc;
  readonly source: 'corpus' | 'local';
}

export interface LocalChapterSummary extends ChapterSummary {
  readonly source: 'local';
  readonly updatedAt: string;
}

interface StoredLocalChapterRecord {
  readonly key: string;
  readonly treatiseId: TreatiseId;
  readonly chapter: string;
  readonly updatedAt: string;
  readonly doc: TreatiseChapterDoc;
}

let manifestCache: CorpusManifest | null = null;
let manifestPromise: Promise<CorpusManifest> | null = null;
const corpusChapterCache = new Map<string, TreatiseChapterDoc>();

function chapterKey(treatiseId: TreatiseId, chapter: string): string {
  return `${treatiseId}:${normalizeChapterKey(chapter)}`;
}

function getBaseUrl(): string {
  try {
    return import.meta.env?.BASE_URL ?? '/';
  } catch {
    return '/';
  }
}

function openLocalTextsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(LOCAL_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(LOCAL_STORE_NAME)) {
          const store = db.createObjectStore(LOCAL_STORE_NAME, { keyPath: 'key' });
          store.createIndex('treatiseId', 'treatiseId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadCorpusManifest(): Promise<CorpusManifest> {
  if (manifestCache) return manifestCache;
  if (!manifestPromise) {
    const url = `${getBaseUrl()}texts/manifest.json`;
    manifestPromise = fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Corpus manifest unavailable');
        }
        const json: unknown = await res.json();
        const validated = validateCorpusManifest(json);
        manifestCache = validated;
        return validated;
      })
      .catch(() => {
        manifestPromise = null;
        return { schemaVersion: 1 as const, updatedAt: '', treatises: {} };
      });
  }
  return manifestPromise;
}

export async function listLocalChapters(
  treatiseId?: TreatiseId,
): Promise<readonly LocalChapterSummary[]> {
  const db = await openLocalTextsDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LOCAL_STORE_NAME, 'readonly');
      const store = tx.objectStore(LOCAL_STORE_NAME);
      const req = treatiseId ? store.index('treatiseId').getAll(treatiseId) : store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredLocalChapterRecord[] | undefined) ?? [];
        const summaries: LocalChapterSummary[] = rows.map((row) => {
          const hasSanskrit = row.doc.passages.some((p) => Boolean(p.devanagari || p.iast));
          const langs: ('ru' | 'en')[] = [];
          if (row.doc.passages.some((p) => Boolean(p.translations?.ru))) langs.push('ru');
          if (row.doc.passages.some((p) => Boolean(p.translations?.en))) langs.push('en');
          return {
            chapter: row.chapter,
            title: row.doc.title,
            ...(row.doc.sanskritTitle ? { sanskritTitle: row.doc.sanskritTitle } : {}),
            verseCount: row.doc.passages.length,
            hasSanskrit,
            languages: langs,
            assetPath: `local:${row.key}`,
            source: 'local',
            updatedAt: row.updatedAt,
          };
        });
        resolve(summaries);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    } finally {
      db.close();
    }
  });
}

export async function getLocalChapter(
  treatiseId: TreatiseId,
  chapter: string,
): Promise<TreatiseChapterDoc | null> {
  const db = await openLocalTextsDb();
  if (!db) return null;
  const key = chapterKey(treatiseId, chapter);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LOCAL_STORE_NAME, 'readonly');
      const req = tx.objectStore(LOCAL_STORE_NAME).get(key);
      req.onsuccess = () => {
        const rec = req.result as StoredLocalChapterRecord | undefined;
        resolve(rec?.doc ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      db.close();
    }
  });
}

export async function saveLocalChapter(raw: unknown): Promise<TreatiseChapterDoc> {
  const doc = validateChapterDoc(raw);
  const db = await openLocalTextsDb();
  if (!db) {
    throw new Error('IndexedDB is unavailable in this browser context');
  }
  const key = chapterKey(doc.treatiseId, doc.chapter);
  const record: StoredLocalChapterRecord = {
    key,
    treatiseId: doc.treatiseId,
    chapter: doc.chapter,
    updatedAt: new Date().toISOString(),
    doc,
  };
  await new Promise<void>((resolve, reject) => {
    try {
      const tx = db.transaction(LOCAL_STORE_NAME, 'readwrite');
      tx.objectStore(LOCAL_STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to store local chapter'));
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)));
    } finally {
      db.close();
    }
  });
  return doc;
}

export async function deleteLocalChapter(treatiseId: TreatiseId, chapter: string): Promise<void> {
  const db = await openLocalTextsDb();
  if (!db) return;
  const key = chapterKey(treatiseId, chapter);
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(LOCAL_STORE_NAME, 'readwrite');
      tx.objectStore(LOCAL_STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      db.close();
    }
  });
}

/**
 * Loads a digitized treatise chapter from local IndexedDB overlay first (if user imported one),
 * falling back to the lazy static corpus under `/texts/<assetPath>`.
 * A direct citation may explicitly request the numbered corpus edition.
 */
export async function loadTreatiseChapter(
  treatiseId: TreatiseId,
  chapter: string,
  edition: 'corpus' | 'local' | 'auto' = 'auto',
): Promise<LoadedChapterResult | null> {
  const normChapter = normalizeChapterKey(chapter);

  const localDoc = edition === 'corpus' ? null : await getLocalChapter(treatiseId, normChapter);
  if (localDoc) {
    return { doc: localDoc, source: 'local' };
  }
  if (edition === 'local') return null;

  const key = chapterKey(treatiseId, normChapter);
  if (corpusChapterCache.has(key)) {
    const cached = corpusChapterCache.get(key) ?? null;
    return cached ? { doc: cached, source: 'corpus' } : null;
  }

  const manifest = await loadCorpusManifest();
  const trManifest = manifest.treatises[treatiseId];
  const chapterMeta = trManifest?.chapters.find(
    (c) => normalizeChapterKey(c.chapter) === normChapter,
  );
  if (!chapterMeta) {
    return null;
  }

  try {
    if (!/^[a-z0-9_-]+\/[a-z0-9_.-]+\.json$/i.test(chapterMeta.assetPath)) return null;
    const url = `${getBaseUrl()}texts/${chapterMeta.assetPath}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const raw: unknown = await res.json();
    const doc = validateChapterDoc(raw);
    if (
      doc.chapter !== normChapter ||
      doc.treatiseId !== treatiseId ||
      doc.edition !== (chapterMeta.edition ?? trManifest?.edition) ||
      doc.passages.length !== chapterMeta.verseCount
    )
      return null;
    corpusChapterCache.set(key, doc);
    return { doc, source: 'corpus' };
  } catch {
    return null;
  }
}

export function resetTextLoaderCachesForTests(): void {
  manifestCache = null;
  manifestPromise = null;
  corpusChapterCache.clear();
}
