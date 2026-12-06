import type { CelestialBody, RashiIndex } from '@jyotish/core';
import type { ReliabilityTier, SourceRef } from '@jyotish/knowledge';

export type YogaLens = 'D1' | 'CHANDRA' | 'D9';

export type YogaCategory =
  | 'mahapurusha'
  | 'raja'
  | 'dhana'
  | 'chandra'
  | 'parivartana'
  | 'bhanga'
  | 'sambandha'
  | 'dosha'
  | 'varga_feature';

export type YogaTone = 'benefic' | 'accent' | 'warn' | 'malefic';

export type YogaStrength = 'full' | 'modified' | 'cancelled';

export interface YogaChartLink {
  readonly kind: 'parivartana' | 'mutual_aspect' | 'conjunction' | 'kendra_link';
  readonly fromSign: RashiIndex;
  readonly toSign: RashiIndex;
  readonly glyph: '⇄' | '↔' | '☌' | '◇';
}

export interface YogaModifier {
  readonly code: string;
  readonly impact: 'boost' | 'weaken' | 'cancel';
  readonly labelRu: string;
  readonly labelEn: string;
}

export interface DetectedYoga {
  readonly id: string;
  /** ID статьи в @jyotish/knowledge для переходов в Джйотишпедию */
  readonly knowledgeId: string;
  /** Карта, к которой астрологически относится эта йога/особенность */
  readonly lens: YogaLens;
  readonly category: YogaCategory;
  readonly tone: YogaTone;
  readonly strength: YogaStrength;
  readonly reliability: ReliabilityTier;
  readonly nameRu: string;
  readonly nameEn: string;
  readonly sanskritIast?: string;
  readonly grahas: readonly CelestialBody[];
  readonly signs: readonly RashiIndex[];
  /** Номера домов в системе отсчёта своей lens (от D-1 Лагны, Луны или D-9 Лагны) */
  readonly houses: readonly number[];
  readonly links: readonly YogaChartLink[];
  readonly modifiers: readonly YogaModifier[];
  readonly explanationRu: string;
  readonly explanationEn: string;
  readonly summaryRu: string;
  readonly summaryEn: string;
  readonly sources: readonly SourceRef[];
}

export interface ChartYogaReport {
  readonly all: readonly DetectedYoga[];
  readonly byLens: Record<YogaLens, readonly DetectedYoga[]>;
}
