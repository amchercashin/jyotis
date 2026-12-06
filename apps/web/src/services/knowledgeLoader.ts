export type KnowledgeModule = typeof import('@jyotish/knowledge');

let cachedModule: KnowledgeModule | null = null;
let loadPromise: Promise<KnowledgeModule> | null = null;

export function getLoadedKnowledgeModule(): KnowledgeModule | null {
  return cachedModule;
}

export function loadKnowledgeModule(): Promise<KnowledgeModule> {
  if (cachedModule) return Promise.resolve(cachedModule);
  if (!loadPromise) {
    loadPromise = import('@jyotish/knowledge')
      .then((mod) => {
        cachedModule = mod;
        return mod;
      })
      .catch((err) => {
        loadPromise = null;
        throw err;
      });
  }
  return loadPromise;
}

export function prefetchKnowledgeModule(): void {
  if (!cachedModule && !loadPromise) {
    void loadKnowledgeModule().catch(() => {
      // Prefetch failure is non-fatal; explicit open retries.
    });
  }
}
