import { RASHIS, type CelestialBody, type RashiIndex, type SevenGraha } from '@jyotish/core';

export type RulesTerminology = 'localized' | 'sanskrit';

export const GRAHA_LABELS: Record<CelestialBody, { readonly ru: string; readonly en: string }> = {
  Sun: { ru: 'Солнце', en: 'Sun' },
  Moon: { ru: 'Луна', en: 'Moon' },
  Mars: { ru: 'Марс', en: 'Mars' },
  Mercury: { ru: 'Меркурий', en: 'Mercury' },
  Jupiter: { ru: 'Юпитер', en: 'Jupiter' },
  Venus: { ru: 'Венера', en: 'Venus' },
  Saturn: { ru: 'Сатурн', en: 'Saturn' },
  Rahu: { ru: 'Раху', en: 'Rahu' },
  Ketu: { ru: 'Кету', en: 'Ketu' },
};

export const SANSKRIT_GRAHA_LABELS: Record<
  CelestialBody,
  { readonly ru: string; readonly en: string }
> = {
  Sun: { ru: 'Сурья', en: 'Surya' },
  Moon: { ru: 'Чандра', en: 'Chandra' },
  Mars: { ru: 'Мангала', en: 'Mangala' },
  Mercury: { ru: 'Будха', en: 'Budha' },
  Jupiter: { ru: 'Гуру', en: 'Guru' },
  Venus: { ru: 'Шукра', en: 'Shukra' },
  Saturn: { ru: 'Шани', en: 'Shani' },
  Rahu: { ru: 'Раху', en: 'Rahu' },
  Ketu: { ru: 'Кету', en: 'Ketu' },
};

export function getGrahaLabels(
  terminology: RulesTerminology = 'localized',
): Record<CelestialBody, { readonly ru: string; readonly en: string }> {
  return terminology === 'sanskrit' ? SANSKRIT_GRAHA_LABELS : GRAHA_LABELS;
}

export const EXALTATION_SIGN: Record<SevenGraha, RashiIndex> = {
  Sun: 0, // Aries
  Moon: 1, // Taurus
  Mars: 9, // Capricorn
  Mercury: 5, // Virgo
  Jupiter: 3, // Cancer
  Venus: 11, // Pisces
  Saturn: 6, // Libra
};

export function houseOffset(fromSign: RashiIndex, toSign: RashiIndex): number {
  return ((toSign - fromSign + 12) % 12) + 1;
}

export function getFullAspectOffsets(body: CelestialBody, ketuAspects = true): readonly number[] {
  switch (body) {
    case 'Mars':
      return [3, 6, 7]; // 4th, 7th, 8th house
    case 'Jupiter':
    case 'Rahu':
      return [4, 6, 8]; // 5th, 7th, 9th house
    case 'Ketu':
      return ketuAspects ? [4, 6, 8] : [];
    case 'Saturn':
      return [2, 6, 9]; // 3rd, 7th, 10th house
    default:
      return [6]; // 7th house
  }
}

export function castsFullAspect(
  body: CelestialBody,
  fromSign: RashiIndex,
  toSign: RashiIndex,
  ketuAspects = true,
): boolean {
  const diff = (toSign - fromSign + 12) % 12;
  return getFullAspectOffsets(body, ketuAspects).includes(diff);
}

export function isMutualAspect(
  bodyA: CelestialBody,
  signA: RashiIndex,
  bodyB: CelestialBody,
  signB: RashiIndex,
  ketuAspects = true,
): boolean {
  if (signA === signB) return false;
  return (
    castsFullAspect(bodyA, signA, signB, ketuAspects) &&
    castsFullAspect(bodyB, signB, signA, ketuAspects)
  );
}

export function isParivartanaPair(
  bodyA: SevenGraha,
  signA: RashiIndex,
  bodyB: SevenGraha,
  signB: RashiIndex,
): boolean {
  if (bodyA === bodyB || signA === signB) return false;
  return RASHIS[signA]!.lord === bodyB && RASHIS[signB]!.lord === bodyA;
}

export type SambandhaKind = 'parivartana' | 'conjunction' | 'mutual_aspect';

export function detectSambandha(
  bodyA: SevenGraha,
  signA: RashiIndex,
  bodyB: SevenGraha,
  signB: RashiIndex,
  ketuAspects = true,
): SambandhaKind | null {
  if (bodyA === bodyB) return null;
  if (isParivartanaPair(bodyA, signA, bodyB, signB)) return 'parivartana';
  if (signA === signB) return 'conjunction';
  if (isMutualAspect(bodyA, signA, bodyB, signB, ketuAspects)) return 'mutual_aspect';
  return null;
}

export function rashiLabel(
  sign: RashiIndex,
  locale: 'ru' | 'en',
  terminology: RulesTerminology = 'localized',
): string {
  const r = RASHIS[sign]!;
  if (terminology === 'sanskrit') {
    return locale === 'ru' ? r.sanskritRu : r.sanskritEn;
  }
  return r[locale];
}

export function uniqueSigns(signs: readonly RashiIndex[]): RashiIndex[] {
  return Array.from(new Set(signs));
}

export function uniqueHouses(houses: readonly number[]): number[] {
  return Array.from(new Set(houses)).sort((a, b) => a - b);
}
