import type { KnowledgeCategory, KnowledgeEntry, KnowledgeLocale } from './types.ts';

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ё/g, 'е')
    .trim();
}

export const CATEGORY_LABELS: Record<
  KnowledgeCategory,
  { readonly ru: string; readonly en: string }
> = {
  core: { ru: 'Основы', en: 'Core' },
  dignity_relations: { ru: 'Достоинства и отношения', en: 'Dignities & Maitri' },
  statuses: { ru: 'Статусы грах', en: 'Graha Statuses' },
  charts_vargas: { ru: 'Карты и варги', en: 'Charts & Vargas' },
  panchanga: { ru: 'Панчанга', en: 'Panchanga' },
  dashas: { ru: 'Даши', en: 'Dashas' },
  nakshatras: { ru: 'Накшатры', en: 'Nakshatras' },
  yogas: { ru: 'Йоги и связи', en: 'Yogas & Links' },
};

export const KNOWLEDGE_CATEGORIES: readonly KnowledgeCategory[] = [
  'core',
  'dignity_relations',
  'statuses',
  'charts_vargas',
  'panchanga',
  'dashas',
  'nakshatras',
  'yogas',
];

export function searchKnowledge(
  entries: readonly KnowledgeEntry[],
  query: string,
  category?: KnowledgeCategory | 'all',
  locale: KnowledgeLocale = 'ru',
): readonly KnowledgeEntry[] {
  const pool =
    category && category !== 'all'
      ? entries.filter((e) => e.category === category)
      : entries;

  const q = normalize(query);
  if (!q) return pool;

  const scored: { entry: KnowledgeEntry; score: number }[] = [];

  for (const entry of pool) {
    const titlePrimary = normalize(entry.title[locale]);
    const titleOther = normalize(entry.title[locale === 'ru' ? 'en' : 'ru']);
    const skRu = entry.sanskrit ? normalize(entry.sanskrit.ru) : '';
    const skEn = entry.sanskrit ? normalize(entry.sanskrit.en) : '';
    const skIast = entry.sanskrit ? normalize(entry.sanskrit.iast) : '';
    const aliases = (entry.aliases ?? []).map(normalize);
    const shortDef = normalize(entry.shortDef[locale]);
    const details = entry.details ? normalize(entry.details[locale]) : '';

    let score = 0;
    if (titlePrimary === q || skRu === q || skEn === q || skIast === q) {
      score = 100;
    } else if (titlePrimary.startsWith(q) || skRu.startsWith(q) || skEn.startsWith(q)) {
      score = 80;
    } else if (aliases.some((a) => a === q || a.startsWith(q))) {
      score = 70;
    } else if (
      titlePrimary.includes(q) ||
      titleOther.includes(q) ||
      skRu.includes(q) ||
      skEn.includes(q) ||
      skIast.includes(q) ||
      aliases.some((a) => a.includes(q))
    ) {
      score = 50;
    } else if (shortDef.includes(q) || details.includes(q)) {
      score = 20;
    }

    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.entry.title[locale].localeCompare(b.entry.title[locale]));
  return scored.map((s) => s.entry);
}
