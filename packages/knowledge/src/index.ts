import { CONCEPT_ENTRIES } from './entries/concepts.ts';
import { VALUE_ENTRIES, KNOWLEDGE_SCALES } from './entries/values.ts';
import { STATUS_ENTRIES } from './entries/statuses.ts';
import { CHART_AND_VARGA_ENTRIES } from './entries/chartsAndVargas.ts';
import { PANCHANGA_AND_DASHA_ENTRIES } from './entries/panchangaDasha.ts';
import { NAKSHATRA_ENTRIES } from './entries/nakshatras.ts';
import { YOGA_ENTRIES } from './entries/yogas.ts';
import { RODDEN_ENTRIES } from './entries/rodden.ts';
import type { KnowledgeEntry, ScaleGroupId } from './types.ts';

export * from './types.ts';
export * from './textTypes.ts';
export * from './routing.ts';
export * from './textIndex.ts';
export * from './treatises.ts';
export * from './meta.ts';
export * from './search.ts';
export { KNOWLEDGE_SCALES };

export const ALL_KNOWLEDGE_ENTRIES: readonly KnowledgeEntry[] = [
  ...CONCEPT_ENTRIES,
  ...VALUE_ENTRIES,
  ...STATUS_ENTRIES,
  ...CHART_AND_VARGA_ENTRIES,
  ...PANCHANGA_AND_DASHA_ENTRIES,
  ...NAKSHATRA_ENTRIES,
  ...YOGA_ENTRIES,
  ...RODDEN_ENTRIES,
];

const ENTRY_MAP = new Map<string, KnowledgeEntry>(
  ALL_KNOWLEDGE_ENTRIES.map((entry) => [entry.id, entry]),
);

export function getKnowledgeEntry(id: string): KnowledgeEntry | undefined {
  return ENTRY_MAP.get(id);
}

export function getKnowledgeScale(group: ScaleGroupId) {
  return KNOWLEDGE_SCALES[group];
}

export function getEntriesByTreatise(treatiseId: string): readonly KnowledgeEntry[] {
  return ALL_KNOWLEDGE_ENTRIES.filter((entry) =>
    entry.sources.some((s) => s.treatiseId === treatiseId),
  );
}
