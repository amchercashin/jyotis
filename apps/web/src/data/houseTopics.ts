import type { VargaId } from '@jyotish/core';

// Short subject headings follow BPHS 11.2–13. Optional shortcuts are editorial
// routes by subject, not an equivalence between a house number and a division.
export const HOUSE_TOPICS: readonly { ru: string; en: string; chart?: VargaId }[] = [
  { ru: 'тело и характер', en: 'body and character' },
  { ru: 'семья и накопления', en: 'family and savings', chart: 'D2' },
  { ru: 'братья и сёстры', en: 'siblings', chart: 'D3' },
  { ru: 'жильё и земля', en: 'home and land', chart: 'D4' },
  { ru: 'дети и знания', en: 'children and learning', chart: 'D7' },
  { ru: 'противники', en: 'adversaries' },
  { ru: 'брак и торговля', en: 'marriage and trade' },
  { ru: 'наследство', en: 'inheritance' },
  { ru: 'удача и дхарма', en: 'fortune and dharma' },
  { ru: 'профессия и статус', en: 'career and status', chart: 'D10' },
  { ru: 'доходы', en: 'gains' },
  { ru: 'расходы и потери', en: 'expenses and losses' },
];

export interface HouseLookup {
  value: number | null;
  onChange: (house: number) => void;
}
