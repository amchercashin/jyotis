import type {
  CelestialBody,
  DashaPeriod,
  FullChartResult,
  RashiIndex,
  SensitivityAssessment,
} from '@jyotish/core';
import type { KnowledgeLocale, PediaRoute, SourceRef } from '@jyotish/knowledge';
import type { RulesTerminology } from '../aspects.ts';
import type { ChartYogaReport, DetectedYoga } from '../types.ts';

export type SimpleReadingLocale = KnowledgeLocale;

/**
 * Treatise-agnostic classical citation attached to an interpretation item.
 * Built directly on @jyotish/knowledge SourceRef + PediaRoute so new treatises
 * or newly translated chapters plug in with zero schema changes.
 */
export interface SimpleCitation {
  readonly source: SourceRef;
  /** Compact chip label, e.g. "БПХШ 11.8" / "BPHS 11.8" or "Пхаладипика 6.1–2". */
  readonly label: string;
  /** Human-friendly hover/title note indicating what opens in the reader. */
  readonly title: string;
  /** Direct route for TermContext.openPedia(...). */
  readonly route: PediaRoute;
  /** Optional glossary entry ID for deeper context. */
  readonly knowledgeId?: string;
}

export interface SimpleOverviewItem {
  readonly id: string;
  readonly kind: 'axis' | 'stellium' | 'moon' | 'yoga' | 'time_caveat';
  readonly heading: string;
  readonly text: string;
  readonly tone?: 'neutral' | 'positive' | 'caution';
  readonly focusGraha?: CelestialBody;
  readonly focusHouse?: number;
  readonly citations: readonly SimpleCitation[];
}

export interface SimpleTriadPoint {
  readonly title: string;
  readonly meaning: string;
  readonly secondary?: string;
  readonly citations: readonly SimpleCitation[];
}

export interface SimpleTriadReading {
  readonly lagna: SimpleTriadPoint;
  readonly moon: SimpleTriadPoint;
  readonly sun: SimpleTriadPoint;
}

export interface SimpleHighlightTag {
  readonly label: string;
  readonly tone: 'good' | 'warn' | 'neutral';
}

export interface SimpleHighlightChip {
  readonly body: CelestialBody;
  readonly tags: readonly SimpleHighlightTag[];
  readonly summary: string;
}

export interface SimpleYogaCard {
  readonly yoga: DetectedYoga;
  readonly title: string;
  readonly badge: string;
  readonly plainText: string;
  readonly citations: readonly SimpleCitation[];
}

export interface SimpleGrahaModifier {
  readonly code: string;
  readonly label: string;
  readonly detail: string;
  readonly tone: 'good' | 'warn' | 'neutral';
  readonly citations: readonly SimpleCitation[];
}

export interface SimpleGrahaReading {
  readonly body: CelestialBody;
  readonly house: number;
  readonly signIndex: RashiIndex;
  readonly archetype: string;
  readonly placementText: string;
  readonly roleText: string;
  readonly nakshatraLine: string;
  readonly modifiers: readonly SimpleGrahaModifier[];
  readonly citations: readonly SimpleCitation[];
}

export interface SimpleHouseOccupantNote {
  readonly body: CelestialBody;
  readonly text: string;
}

export interface SimpleHouseAspectNote {
  readonly body: CelestialBody;
  readonly text: string;
}

export interface SimpleHouseReading {
  readonly house: number;
  readonly signIndex: RashiIndex;
  readonly title: string;
  readonly scope: string;
  readonly emptyNote: string | null;
  readonly occupants: readonly SimpleHouseOccupantNote[];
  readonly ruler: CelestialBody;
  readonly rulerHouse: number;
  readonly rulerText: string;
  readonly parivartanaNote: string | null;
  readonly aspects: readonly SimpleHouseAspectNote[];
  readonly citations: readonly SimpleCitation[];
}

export interface SimpleDashaLevelReading {
  readonly lord: CelestialBody;
  readonly startDate: string;
  readonly endDate: string;
  readonly headline: string;
  readonly detail: string;
  readonly citations: readonly SimpleCitation[];
}

export interface SimplePeriodReading {
  readonly mahadasha: SimpleDashaLevelReading | null;
  readonly antardasha: SimpleDashaLevelReading | null;
}

export interface SimpleReadingInput {
  readonly chart: FullChartResult;
  readonly yogas?: ChartYogaReport;
  readonly assessment?: SensitivityAssessment | null;
  readonly activeMahadasha?: DashaPeriod | null;
  readonly activeAntardasha?: DashaPeriod | null;
  readonly locale: SimpleReadingLocale;
  readonly terminology?: RulesTerminology;
}

export interface SimpleReadingResult {
  readonly d1Unstable: boolean;
  readonly d9Unstable: boolean;
  readonly reliabilityNote: string | null;
  readonly hiddenD9Note: string | null;
  readonly overview: readonly SimpleOverviewItem[];
  readonly triad: SimpleTriadReading;
  readonly yogas: readonly SimpleYogaCard[];
  readonly highlights: readonly SimpleHighlightChip[];
  readonly period: SimplePeriodReading;
  readonly getGrahaReading: (body: CelestialBody) => SimpleGrahaReading;
  readonly getHouseReading: (house: number) => SimpleHouseReading;
}
