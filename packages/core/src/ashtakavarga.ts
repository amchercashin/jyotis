import { RASHIS, SEVEN_GRAHAS, type RashiIndex, type SevenGraha } from './zodiac.ts';

export type AshtakavargaContributor = SevenGraha | 'Lagna';

// Bṛhat Jātaka IX.1–7, N. Chidambaram Aiyar, cross-checked against
// M. S. Mehta, Ashtakvarga: Concept and Application, Table I.
// https://chestofbooks.com/new-age/astrology/Brihat-Jataka/Chapter-IX-On-Ashtakavargas.html
// One-based favourable distances, counted from the contributor's D-1 sign.
// Use numbers instead of dot/line symbols. BPHS 66.69 reverses the symbols
// used in Aiyar's example. No node, separate Lagna BAV or reductions in SAV.
const PLACES: Readonly<Record<SevenGraha, Record<AshtakavargaContributor, readonly number[]>>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Lagna: [1, 3, 4, 6, 10, 11],
  },
};

interface Point {
  readonly signIndex: RashiIndex;
}

export interface AshtakavargaInput {
  readonly lagna: Point;
  readonly grahas: Readonly<Record<SevenGraha, Point>>;
}

const contributors: readonly AshtakavargaContributor[] = [...SEVEN_GRAHAS, 'Lagna'];

/** Prastara for one BAV cell, including the zeroes and the rule behind each point. */
export function explainAshtakavargaCell(
  chart: AshtakavargaInput,
  body: SevenGraha,
  sign: RashiIndex,
) {
  return contributors.map((source) => {
    const origin = (source === 'Lagna' ? chart.lagna : chart.grahas[source]).signIndex;
    const distance = ((sign - origin + 12) % 12) + 1;
    const places = PLACES[body][source];
    return {
      source,
      origin,
      distance,
      places,
      point: places.includes(distance) ? (1 as const) : (0 as const),
    };
  });
}

export interface Ashtakavarga {
  /** Points by zodiac sign from Aries (0), irrespective of ascendant. */
  readonly bav: Readonly<Record<SevenGraha, readonly number[]>>;
  readonly sav: readonly number[];
}

export function calculateAshtakavarga(chart: AshtakavargaInput): Ashtakavarga {
  const bav = {} as Record<SevenGraha, number[]>;
  const sav: number[] = Array(12).fill(0);
  for (const body of SEVEN_GRAHAS) {
    bav[body] = RASHIS.map(({ index }) => {
      const sum = explainAshtakavargaCell(chart, body, index).reduce((n, c) => n + c.point, 0);
      sav[index] = sav[index]! + sum;
      return sum;
    });
  }
  return { bav, sav };
}
