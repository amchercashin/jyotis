/**
 * Static counts for lightweight UI badges/settings cards without pulling
 * the full 180+ kB knowledge corpus into the initial entry chunk.
 * Verified against ALL_KNOWLEDGE_ENTRIES.length and TREATISE_LIST.length in unit tests.
 */
export const KNOWLEDGE_COUNTS = {
  entries: 142,
  treatises: 7,
} as const;
