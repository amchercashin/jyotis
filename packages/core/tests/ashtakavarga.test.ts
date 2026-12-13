import { describe, expect, it } from 'vitest';
import {
  RASHIS,
  SEVEN_GRAHAS,
  calculateAshtakavarga,
  explainAshtakavargaCell,
  type AshtakavargaInput,
  type RashiIndex,
} from '../src/index.ts';

function chart(signs: RashiIndex[], lagna: RashiIndex): AshtakavargaInput {
  return {
    lagna: { signIndex: lagna },
    grahas: Object.fromEntries(
      SEVEN_GRAHAS.map((body, i) => [body, { signIndex: signs[i]! }]),
    ) as AshtakavargaInput['grahas'],
  };
}

describe('unreduced seven-graha ashtakavarga', () => {
  it('matches the Mars example in Bṛhat Jātaka IX.8 note b (Aiyar)', () => {
    // Pisces rising. South Indian diagram, read clockwise from Aries.
    const result = calculateAshtakavarga(chart([0, 1, 9, 1, 3, 11, 6], 11));
    expect(result.bav.Mars).toEqual([3, 3, 3, 4, 5, 2, 5, 1, 2, 5, 3, 3]);
  });

  it('reproduces the Cancer ascendant example from M. S. Mehta, Tables A and III-8', () => {
    const example = chart([7, 3, 5, 6, 8, 6, 4], 3);
    const result = calculateAshtakavarga(example);
    expect(result.sav).toEqual([26, 35, 30, 30, 31, 33, 30, 22, 32, 18, 24, 26]);
    expect(result.bav.Sun[9]).toBe(0);
    expect(result.bav.Jupiter[3]).toBe(7);
    expect(explainAshtakavargaCell(example, 'Sun', 9).every((x) => x.point === 0)).toBe(true);
    expect(explainAshtakavargaCell(example, 'Jupiter', 3).map((x) => x.distance)).toEqual([
      9, 1, 11, 10, 8, 10, 12, 1,
    ]);
  });

  it('counts from one, excludes the nodes and keeps the 337-point invariant under rotation', () => {
    const initial = calculateAshtakavarga(chart(Array(7).fill(0), 0));
    for (const { index } of RASHIS) {
      const result = calculateAshtakavarga(chart(Array(7).fill(index), index));
      expect(result.bav.Sun[index]).toBe(3);
      expect(
        SEVEN_GRAHAS.map((body) => result.bav[body].reduce((n, value) => n + value, 0)),
      ).toEqual([48, 49, 39, 54, 56, 52, 39]);
      expect(result.sav.reduce((n, value) => n + value, 0)).toBe(337);
      expect([...result.sav.slice(index), ...result.sav.slice(0, index)]).toEqual(initial.sav);
      for (const body of SEVEN_GRAHAS)
        expect(result.bav[body].every((n) => n >= 0 && n <= 8)).toBe(true);
    }
  });
});
