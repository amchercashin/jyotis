import { expect, it } from 'vitest';
import { calcVargaSign, charaKarakas, getNakshatraPosition } from '../src/index.ts';

it('aligns D9 and all 108 padas at boundaries and one arcsecond either side', () => {
  for (let i = 0; i <= 108; i++) {
    for (const shift of [-1, 0, 1]) {
      const longitude = (i * 10) / 3 + shift / 3600;
      const quarter = (i + 108 - Number(shift < 0)) % 108;
      const pos = getNakshatraPosition(longitude);
      expect(pos.nakshatra.index).toBe(Math.floor(quarter / 4));
      expect(pos.pada).toBe((quarter % 4) + 1);
      expect(calcVargaSign(longitude, 'D9')).toBe(quarter % 12);
    }
  }
});

it('ranks the seven chara karakas by unrounded degree, excluding nodes and exact ties', () => {
  const pos = (degreeInSign: number) => ({ degreeInSign });
  const bodies = {
    Sun: pos(1),
    Moon: pos(5),
    Mars: pos(2),
    Mercury: pos(7),
    Jupiter: pos(6),
    Venus: pos(4),
    Saturn: pos(3),
    Rahu: pos(29),
  };
  expect(charaKarakas(bodies)).toEqual({
    Sun: 'DK',
    Moon: 'BK',
    Mars: 'GK',
    Mercury: 'AK',
    Jupiter: 'AmK',
    Venus: 'MK',
    Saturn: 'PK',
  });
  expect(charaKarakas({ ...bodies, Sun: pos(2) })).not.toHaveProperty('Mars');
});
