import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRESET_JHORA_SJC } from '@jyotish/core';
import { gzipSync } from 'node:zlib';
import {
  DEMO_CHARTS,
  isUntouchedDemoChart,
  parseChartsBackupJson,
} from '../src/services/chartDb.ts';
import { DEFAULT_UI_PREFS, loadUiPrefs, saveUiPrefs } from '../src/services/uiPrefs.ts';
import { decodeMaybeGzipJson } from '../src/utils/gzipJson.ts';

describe('parseChartsBackupJson', () => {
  it('round-trips custom calculations, without accepting partial, mismatched or extra settings', () => {
    const calcConfig = { ...PRESET_JHORA_SJC, presetId: 'custom', ketuAspects: false };
    const demo = DEMO_CHARTS[0]!;
    const custom = { ...demo, presetId: 'custom', calcConfig };
    const backup = {
      charts: [
        { ...custom, calcConfig: { ...calcConfig, bogus: 'ignored' } },
        { ...custom, id: 'bad-scheme', calcConfig: { ...calcConfig, charaKarakaScheme: 0 } },
        { ...custom, id: 'bad-preset', presetId: 'classic_ru' },
        { ...custom, id: 'bad-date', localDateTime: '1900-02-29T00:00', calendar: 'gregorian' },
        { ...custom, id: 'valid-julian', localDateTime: '1900-02-29T00:00', calendar: 'julian' },
        { ...demo, id: 'legacy', presetId: 'custom' },
      ],
    };
    const { valid, skipped } = parseChartsBackupJson(JSON.stringify(backup));
    expect(skipped).toBe(3);
    expect(valid).toHaveLength(3);
    expect(valid[0]?.calcConfig).toStrictEqual(calcConfig);
    expect(valid[0]?.seedFingerprint).toBeUndefined();
    expect(valid[1]?.calendar).toBe('julian');
    expect(valid[2]?.calcConfig).toBeUndefined();
  });

  it('parses valid charts and strips deletedAt', () => {
    const raw = JSON.stringify({
      app: 'jyotish-workbench',
      schemaVersion: 1,
      exportedAt: '2026-12-06T12:00:00Z',
      charts: [
        {
          id: 'chart-1',
          name: 'Алиса',
          localDateTime: '1991-08-24T09:30:00',
          utcOffsetMinutes: 180,
          coordinates: { latitude: 55.75, longitude: 37.61 },
          deletedAt: '2026-12-01T00:00:00Z',
        },
      ],
    });
    const parsed = parseChartsBackupJson(raw);
    expect(parsed.valid).toHaveLength(1);
    expect(parsed.skipped).toBe(0);
    expect(parsed.valid[0]!.id).toBe('chart-1');
    expect(parsed.valid[0]!.deletedAt).toBeUndefined();
    expect(parsed.valid[0]!.calendar).toBe('auto');
    expect(parsed.valid[0]!.ianaTimezone).toBe('UTC');
  });

  it('skips malformed entries while keeping valid charts', () => {
    const raw = JSON.stringify({
      charts: [
        null,
        { id: '', name: 'bad' },
        {
          id: 'ok-1',
          name: 'Ок',
          localDateTime: '1986-07-14T14:25',
          utcOffsetMinutes: 240,
          coordinates: { latitude: 55.75, longitude: 37.61 },
        },
        {
          id: 'bad-coords',
          name: 'Bad',
          localDateTime: '1986-07-14T14:25:00',
          utcOffsetMinutes: 240,
          coordinates: { latitude: 120, longitude: 37.61 },
        },
      ],
    });
    const parsed = parseChartsBackupJson(raw);
    expect(parsed.valid).toHaveLength(1);
    expect(parsed.valid[0]!.id).toBe('ok-1');
    expect(parsed.skipped).toBe(3);
  });

  it('throws clear errors on null, non-object, invalid JSON, or empty charts', () => {
    expect(() => parseChartsBackupJson('not json')).toThrow(/JSON/);
    expect(() => parseChartsBackupJson('null')).toThrow(/charts/);
    expect(() => parseChartsBackupJson('[]')).toThrow(/charts/);
    expect(() => parseChartsBackupJson('{}')).toThrow(/charts/);
    expect(() => parseChartsBackupJson(JSON.stringify({ charts: [] }))).toThrow(/корректной/);
  });

  it('strips untrusted keys and rejects impossible calendar dates', () => {
    const raw = JSON.stringify({
      charts: [
        {
          id: 'bad-date',
          name: 'Impossible',
          localDateTime: '9999-99-99T99:99:99',
          utcOffsetMinutes: 0,
          coordinates: { latitude: 0, longitude: 0 },
        },
        {
          id: 'clean-1',
          name: 'Clean',
          localDateTime: '1990-05-12T10:15:00',
          utcOffsetMinutes: 180,
          coordinates: { latitude: 55.75, longitude: 37.61, extraField: 999 },
          injectedProp: 'evil',
        },
      ],
    });
    const parsed = parseChartsBackupJson(raw);
    expect(parsed.skipped).toBe(1);
    expect(parsed.valid).toHaveLength(1);
    expect('injectedProp' in (parsed.valid[0] as unknown as Record<string, unknown>)).toBe(false);
    expect(
      'extraField' in (parsed.valid[0]!.coordinates as unknown as Record<string, unknown>),
    ).toBe(false);
  });
});

describe('decodeMaybeGzipJson', () => {
  it('decodes both raw gzip payloads and already-decompressed UTF-8 JSON payloads', async () => {
    const payload = { ok: true, cities: ['Москва', 'London'] };
    const jsonBytes = Buffer.from(JSON.stringify(payload), 'utf8');
    const gzBytes = gzipSync(jsonBytes);

    const gzResp = new Response(new Uint8Array(gzBytes));
    const plainResp = new Response(new Uint8Array(jsonBytes));

    expect(await decodeMaybeGzipJson<typeof payload>(gzResp)).toEqual(payload);
    expect(await decodeMaybeGzipJson<typeof payload>(plainResp)).toEqual(payload);
  });
});

describe('isUntouchedDemoChart', () => {
  it('returns true for built-in demo records and false once modified or custom', () => {
    expect(isUntouchedDemoChart(DEMO_CHARTS[0]!)).toBe(true);
    expect(isUntouchedDemoChart(DEMO_CHARTS[1]!)).toBe(true);
    expect(isUntouchedDemoChart({ ...DEMO_CHARTS[0]!, name: 'Изменённая' })).toBe(false);
    expect(isUntouchedDemoChart({ ...DEMO_CHARTS[0]!, id: 'custom-uuid' })).toBe(false);
  });
});

describe('uiPrefs', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves and restores valid UI preferences and falls back safely on invalid JSON', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    });

    expect(loadUiPrefs()).toEqual(DEFAULT_UI_PREFS);

    const custom = {
      ...DEFAULT_UI_PREFS,
      theme: 'graphite' as const,
      hideIdentity: true,
      locale: 'en' as const,
      chartStyle: 'south' as const,
      retroStyle: 'rx' as const,
      drawerPinned: true,
      enDateFormatOverride: 'ymd-dash' as const,
      clockFormatOverrides: { ru: '24h' as const, en: '12h' as const },
      tableView: 'vargas' as const,
      pinnedCharts: ['chart-1', 'chart-2'],
      dismissedHints: {
        privacy: true,
        transits: true,
        periodLookup: true,
        chartHighlight: true,
        positions: true,
        houses: true,
        ashtakavarga: true,
        vargas: true,
        nakshatras: true,
      },
    };
    saveUiPrefs(custom);
    expect(loadUiPrefs()).toEqual(custom);

    store.set(
      'jyotish_ui_prefs_v1',
      JSON.stringify({
        pinnedCharts: [null, '', 'abc', 'abc', {}],
        tableView: 'obsolete',
        dismissedHints: { positions: 'yes', transits: 'true' },
      }),
    );
    expect(loadUiPrefs().pinnedCharts).toEqual(['abc']);
    expect(loadUiPrefs().tableView).toBe('positions');
    expect(loadUiPrefs().dismissedHints.positions).toBeUndefined();
    expect(loadUiPrefs().dismissedHints.transits).toBeUndefined();

    // Legacy prefs JSON without dismissedHints falls back cleanly
    store.set(
      'jyotish_ui_prefs_v1',
      JSON.stringify({ theme: 'graphite', locale: 'ru', drawerPinned: true }),
    );
    expect(loadUiPrefs().dismissedHints).toEqual({ chartHighlight: false });

    // Legacy separate date/clock format keys migrate smoothly when missing from jyotish_ui_prefs_v1
    store.clear();
    store.set('jyotish_en_date_format', 'mdy-slash');
    store.set('jyotish_clock_format', JSON.stringify({ en: '12h' }));
    const migrated = loadUiPrefs();
    expect(migrated.enDateFormatOverride).toBe('mdy-slash');
    expect(migrated.clockFormatOverrides).toEqual({ en: '12h' });

    // Legacy 'dual' terminology & unknown retroStyle migrate safely to defaults
    store.set(
      'jyotish_ui_prefs_v1',
      JSON.stringify({ terminology: 'dual', retroStyle: 'unknown' }),
    );
    expect(loadUiPrefs().terminology).toBe('localized');
    expect(loadUiPrefs().retroStyle).toBe('parentheses');

    store.set('jyotish_ui_prefs_v1', '{broken');
    expect(loadUiPrefs()).toEqual(DEFAULT_UI_PREFS);
  });
});
