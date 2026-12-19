import type { KnowledgeCategory, LocalizedText, TreatiseId } from './types.ts';

export type PassageKind = 'shloka' | 'sutra' | 'prose' | 'heading' | 'commentary';

export type PediaReadingMode = 'translation' | 'parallel' | 'sanskrit';
export type SanskritScriptMode = 'both' | 'devanagari' | 'iast';
export type PediaFontScale = 'sm' | 'md' | 'lg';
export type PediaDockMode = 'auto' | 'docked' | 'workspace';

export interface SanskritHeading {
  readonly iast: string;
  readonly devanagari: string;
}

export interface TextPassage {
  /** Stable anchor ID within chapter, e.g. "v1", "v1-2", "p3" */
  readonly id: string;
  /** Human-readable shloka/sutra/paragraph number, e.g. "1", "1-2", "4" */
  readonly number?: string;
  /** Optional numeric verse bounds for deep-link range matching */
  readonly verseStart?: number;
  readonly verseEnd?: number;
  readonly kind: PassageKind;
  /** Original Sanskrit in Devanagari script */
  readonly devanagari?: string;
  /** Romanized IAST transliteration */
  readonly iast?: string;
  /** Localized translations; any subset of locales may be present */
  readonly translations?: Partial<LocalizedText>;
  /** Working translation directly from Sanskrit (unreviewed; separate from published/user translations and short synopses). */
  readonly workingTranslation?: Partial<LocalizedText>;
  /** Editorial reading aids, separate from translations of the source. */
  readonly synopses?: Partial<LocalizedText>;
  /** Optional scholarly commentary or gloss */
  readonly commentary?: Partial<LocalizedText>;
  /** Explicit knowledge entry IDs linked to this passage (merged with reverse source index) */
  readonly termIds?: readonly string[];
}

export interface ChapterAttribution {
  readonly sanskritSource?: string;
  readonly translationNote?: Partial<LocalizedText>;
}

export interface TreatiseChapterDoc {
  readonly schemaVersion: 1;
  readonly treatiseId: TreatiseId;
  readonly edition: string;
  readonly chapter: string;
  readonly title: LocalizedText;
  readonly sanskritTitle?: SanskritHeading;
  readonly intro?: Partial<LocalizedText>;
  readonly attribution?: ChapterAttribution;
  readonly passages: readonly TextPassage[];
}

export interface ChapterSummary {
  /** Overrides the book edition when chapters come from different sources. */
  readonly edition?: string;
  readonly chapter: string;
  readonly title: LocalizedText;
  readonly sanskritTitle?: SanskritHeading;
  readonly verseCount: number;
  readonly synopsisCount?: number;
  readonly workingTranslationCount?: number;
  readonly hasSanskrit?: boolean;
  readonly languages?: readonly ('ru' | 'en')[];
  /** Relative path inside static /texts/ directory, e.g. "bphs/ch-75.json" */
  readonly assetPath: string;
  readonly summary?: Partial<LocalizedText>;
}

export interface TreatiseTextManifest {
  readonly treatiseId: TreatiseId;
  readonly edition: string;
  readonly chapters: readonly ChapterSummary[];
}

export interface CorpusManifest {
  readonly schemaVersion: 1;
  readonly updatedAt: string;
  readonly treatises: Partial<Record<TreatiseId, TreatiseTextManifest>>;
}

export interface VerseRange {
  readonly start: number;
  readonly end: number;
}

export type PediaRoute =
  | {
      readonly view: 'glossary';
      readonly termId?: string;
      readonly category?: KnowledgeCategory | 'all';
    }
  | {
      readonly view: 'treatise';
      readonly treatiseId: TreatiseId;
    }
  | {
      readonly view: 'chapter';
      readonly treatiseId: TreatiseId;
      readonly chapter: string;
      readonly verseRef?: string;
      readonly highlightTermId?: string;
      /** A browser-local file is never sent with the URL. */
      readonly edition?: 'local' | 'corpus';
    };
