import { describe, it, expect } from 'vitest';
import {
  calculateVimshottariMahadashas,
  expandVimshottariSubPeriods,
  findActiveVimshottariChainFromSummary,
  jdUtToLocalDateTime,
  periodLocalTimeToJd,
} from '../src/index.ts';

describe('Vimshottari event lookup', () => {
  it('uses the exact fixed offset of the timeline and validates the displayed calendar', () => {
    expect(periodLocalTimeToJd('2000-01-01T17:30', 330)).toBe(2451545);
    for (const date of [
      '1500-02-29T01:52',
      '1582-10-04T23:59',
      '1582-10-15T00:00',
      '2024-02-29T13:34',
    ]) {
      for (const offset of [-480, 0, 180, 345, 332.25]) {
        const jd = periodLocalTimeToJd(date, offset)!;
        expect(jdUtToLocalDateTime(jd, offset).dateTime).toBe(date.replace('T', ' '));
      }
    }
    for (const bad of ['', '2023-02-29T00:00', '2024-08-26T24:00', '1582-10-10T00:00']) {
      expect(periodLocalTimeToJd(bad, 180)).toBeNull();
    }
  });

  it('covers all five levels with half-open intervals, clipped to birth', () => {
    const birth = 2451545;
    const result = calculateVimshottariMahadashas(birth, 127.12);
    const at = (jd: number) => findActiveVimshottariChainFromSummary(result, birth, jd);
    expect(at(birth - 0.01)).toEqual([]);
    expect(at(birth)).toHaveLength(5);
    expect(at(result.mahadashas.at(-1)!.endJd)).toEqual([]);
    for (const parent of result.mahadashas) {
      const children = expandVimshottariSubPeriods(parent, birth);
      expect(children[0]?.startJd).toBe(parent.startJd);
      expect(children.at(-1)?.endJd).toBe(parent.endJd);
      for (const child of children) {
        const chain = at(child.startJd);
        expect(chain).toHaveLength(5);
        expect(chain[1]?.lord).toBe(child.lord);
        expect(at(child.endJd - 1e-7)).toHaveLength(5);
      }
    }
  });
});
