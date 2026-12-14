export type KnowledgeLocale = 'ru' | 'en';

export interface LocalizedText {
  readonly ru: string;
  readonly en: string;
}

export interface SanskritTerm {
  readonly ru: string;
  readonly en: string;
  readonly iast: string;
  readonly devanagari: string;
}

export type TreatiseId =
  | 'bphs'
  | 'phaladeepika'
  | 'saravali'
  | 'brihat_jataka'
  | 'surya_siddhanta'
  | 'jaimini_sutras'
  | 'muhurta_chintamani';

export interface TreatiseMeta {
  readonly id: TreatiseId;
  readonly shortName: LocalizedText;
  readonly fullName: LocalizedText;
  readonly sanskrit: SanskritTerm;
  readonly author: LocalizedText;
  readonly era: LocalizedText;
  /** Конкретное издание для воспроизводимой нумерации глав и шлок */
  readonly edition: string;
  readonly description: LocalizedText;
}

export interface SourceRef {
  /** Only set after checking the actual passage in this text edition. */
  readonly edition?: 'sa-wikisource';
  /** A related rule such as the dasha order, not evidence for the whole entry. */
  readonly contextOnly?: boolean;
  readonly treatiseId: TreatiseId;
  readonly chapter?: number | string;
  readonly verses?: string;
  readonly note?: LocalizedText;
  /** Задел для прямой привязки к тексту шлоки в будущей Библиотеке первоисточников */
  readonly shlokaId?: string;
}

export type KnowledgeKind =
  | 'concept'
  | 'dignity'
  | 'panchadha'
  | 'status'
  | 'chart'
  | 'varga'
  | 'panchanga'
  | 'dasha'
  | 'nakshatra'
  | 'yoga'
  | 'rodden';

export type KnowledgeCategory =
  | 'core'
  | 'dignity_relations'
  | 'statuses'
  | 'charts_vargas'
  | 'panchanga'
  | 'dashas'
  | 'nakshatras'
  | 'yogas';

export type DifficultyLevel = 'basic' | 'intermediate' | 'advanced';

export type ReliabilityTier =
  | 'classical_shloka'
  | 'school_commentary'
  | 'heuristic';

export type ScaleGroupId = 'dignity' | 'panchadha' | 'rodden';

export interface KnowledgeScaleStep {
  readonly entryId: string;
  readonly shortLabel: LocalizedText;
  readonly sanskritLabel: LocalizedText;
  readonly tone: 'benefic' | 'neutral' | 'warn' | 'malefic';
}

/** Curated references for checking calculations separately from classical passages. */
export interface ReadingLink {
  readonly url: `https://${string}`;
  readonly title: LocalizedText;
}

export interface KnowledgeEntry {
  readonly id: string;
  readonly kind: KnowledgeKind;
  readonly category: KnowledgeCategory;
  readonly level: DifficultyLevel;
  readonly reliability: ReliabilityTier;
  readonly title: LocalizedText;
  readonly sanskrit?: SanskritTerm;
  /** Короткое ясное объяснение для всплывающего поповера (1–3 предложения) */
  readonly shortDef: LocalizedText;
  /** Развёрнутая статья для Джйотишпедии и будущего режима обучения */
  readonly details?: LocalizedText;
  /** Практическая подсказка «как читать в карте» */
  readonly howToRead?: LocalizedText;
  readonly scaleGroup?: ScaleGroupId;
  readonly scaleOrder?: number;
  readonly sources: readonly SourceRef[];
  /** Методологический стандарт или не-санскритский источник (например, шкала Лоис Родден / Astro-Databank) */
  readonly standardRef?: LocalizedText;
  readonly readings?: readonly ReadingLink[];
  readonly relatedIds?: readonly string[];
  readonly aliases?: readonly string[];
}
