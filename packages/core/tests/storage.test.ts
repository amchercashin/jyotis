import { describe, expect, it } from 'vitest';
import {
  PRESET_CLASSIC_RU,
  PRESET_JHORA_SJC,
  decodeChartFromHash,
  encodeChartToHash,
  isValidIsoLocalDateTime,
  parseCustomConfig,
  parseJhdFile,
  serializeToJhd,
  resolveChartConfig,
  type SharedChartPayload,
} from '../src/index.ts';

const custom = { ...PRESET_JHORA_SJC, presetId: 'custom', ketuAspects: false };
const example = {
  name: 'Тест',
  localDateTime: '1900-02-29T14:30:00',
  calendar: 'julian' as const,
  coordinates: { latitude: 55.755811, longitude: 37.617352, elevationMeters: 174 },
  utcOffsetMinutes: 150.25,
  ianaTimezone: 'Europe/Moscow',
  regionCode: 'RU-MOW',
  locationName: 'Москва',
  calcConfig: custom,
  presetId: 'custom',
};

describe('Reproducible chart inputs', () => {
  it('reads named presets explicitly, validates nested choices and strips extraneous fields', () => {
    expect(resolveChartConfig('classic_ru')).toEqual(PRESET_CLASSIC_RU);
    expect(resolveChartConfig('jhora_sjc')).toEqual(PRESET_JHORA_SJC);
    expect(resolveChartConfig('constructor')).toBeNull();
    expect(resolveChartConfig('custom')).toBeNull();
    const bloated = { ...custom, foo: 42, vargaVariants: { ...custom.vargaVariants, extra: 1 } };
    expect(parseCustomConfig(bloated)).toEqual(custom);
    expect(parseCustomConfig({ ...custom, charaKarakaScheme: '8' })).toBeNull();
    expect(parseCustomConfig({ ...custom, ketuAspects: 'false' })).toBeNull();
    expect(
      parseCustomConfig({ ...custom, vargaVariants: { ...custom.vargaVariants, D3: 'foo' } }),
    ).toBeNull();
  });

  it('keeps the calendar, fixed offset, precise location and calculation options in a regular link', () => {
    const raw = decodeChartFromHash(encodeChartToHash(example));
    expect(raw).toEqual({
      v: 1,
      n: 'Тест',
      dt: example.localDateTime,
      tz: 150.25,
      ia: 'Europe/Moscow',
      rc: 'RU-MOW',
      lat: 55.755811,
      lon: 37.617352,
      loc: 'Москва',
      p: 'custom',
      c: 'julian',
      el: 174,
      cfg: custom,
    });
    const anonymous = decodeChartFromHash(encodeChartToHash(example, true));
    expect(anonymous?.cfg).toEqual(custom);
    expect(anonymous?.lat).toBe(55.8);
    expect(anonymous?.el).toBeUndefined();
    expect(anonymous?.rc).toBeUndefined();
    expect(anonymous?.ia).toBe('UTC');
  });

  it('rejects invalid calendar dates, corrupted settings and invalid fields without normalising them', () => {
    const raw = decodeChartFromHash(encodeChartToHash(example));
    const alter = (fields: Partial<SharedChartPayload>) => {
      const encoded = Buffer.from(JSON.stringify({ ...raw, ...fields })).toString('base64url');
      return decodeChartFromHash('#chart=' + encoded);
    };
    expect(alter({ c: 'gregorian' })).toBeNull();
    expect(alter({ dt: '1900-02-29T24:01:01' })).toBeNull();
    expect(alter({ cfg: { ...custom, nodeType: 'invalid' as 'true' } })).toBeNull();
    expect(alter({ p: 'classic_ru' })).toBeNull();
    expect(alter({ el: -999999 })).toBeNull();
    expect(isValidIsoLocalDateTime('1582-10-10T12:00')).toBe(false);
    expect(isValidIsoLocalDateTime('1582-10-10T12:00', 'julian')).toBe(true);
    expect(isValidIsoLocalDateTime('1582-10-10T12:00', 'gregorian')).toBe(true);
    expect(isValidIsoLocalDateTime('1500-02-29T12:00')).toBe(true);
    expect(isValidIsoLocalDateTime('2026-04-31T12:00')).toBe(false);
    expect(isValidIsoLocalDateTime('2024-02-29T12:00')).toBe(true);
  });

  it('checks JHD month lengths and midnight in the same calendar as chart calculation', () => {
    const read = (m: number, d: number, y: number, time: string) =>
      parseJhdFile([m, d, y, time, 0, 0, 0].join('\n')).localDateTime;
    expect(() => read(2, 29, 2023, '12.00')).toThrow();
    expect(() => read(12, 1, 2023, '25.00')).toThrow();
    expect(read(2, 28, 1500, '24.00')).toBe('1500-02-29T00:00:00');
    expect(read(10, 4, 1582, '24.00')).toBe('1582-10-15T00:00:00');
  });
});

describe('Shared file data', () => {
  it('protects precise coordinates, city, country and height while retaining UTC seconds', () => {
    const hidden = serializeToJhd({ ...example, countryName: 'RU', hideIdentity: true });
    expect(hidden).not.toContain(example.locationName);
    expect(hidden).not.toContain('RU');
    const parsed = parseJhdFile(hidden);
    expect(parsed.coordinates.latitude).toBeCloseTo(55.8, 9);
    expect(parsed.coordinates.longitude).toBeCloseTo(37.6, 9);
    expect(parsed.coordinates.elevationMeters).toBe(0);
    expect(parsed.utcOffsetMinutes).toBe(150.25);
    expect(parsed.localDateTime).toBe('1900-03-13T14:30:00');
    expect(parseJhdFile(serializeToJhd(example)).coordinates.elevationMeters).toBe(174);
  });
  it('rejects faulty base-60 fields instead of silently carrying them over', () => {
    for (const field of ['12.65', '01.2460']) {
      expect(() => parseJhdFile([1, 1, 2027, field, 0, 0, 0].join('\n'))).toThrow();
    }
  });
});
