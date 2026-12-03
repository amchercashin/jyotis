import { useEffect, useMemo, useState } from 'react';
import {
  ALL_GRAHAS,
  PRESET_CLASSIC_RU,
  PRESET_JHORA_SJC,
  RASHIS,
  formatDms,
  type BasicChartResult,
} from '@jyotish/core';
import { LocalWorkerComputeService } from './services/computeService.ts';

const PRESETS = {
  classic_ru: PRESET_CLASSIC_RU,
  jhora_sjc: PRESET_JHORA_SJC,
} as const;

export function App() {
  const compute = useMemo(() => new LocalWorkerComputeService(), []);
  const [presetKey, setPresetKey] = useState<'classic_ru' | 'jhora_sjc'>('classic_ru');
  const [state, setState] = useState<{
    loading: boolean;
    error?: string;
    version?: string;
    computeMs?: number;
    result?: BasicChartResult;
  }>({ loading: true });

  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true }));
    // Demo Moscow chart: 1986-07-14 14:25 MSK (UTC+4 -> 10:25 UT)
    compute
      .calcBasicChart(
        { year: 1986, month: 7, day: 14, hourDecimal: 10 + 25 / 60 },
        { latitude: 55.7558, longitude: 37.6173 },
        PRESETS[presetKey],
      )
      .then((res) => {
        if (!active) return;
        setState({
          loading: false,
          version: res.version,
          computeMs: res.computeMs,
          result: res.result,
        });
      })
      .catch((err) => {
        if (!active) return;
        setState({
          loading: false,
          error: err instanceof Error ? err.message : String(err),
        });
      });
    return () => {
      active = false;
    };
  }, [compute, presetKey]);

  useEffect(() => () => compute.dispose(), [compute]);

  const res = state.result;

  return (
    <main
      style={{
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif',
        maxWidth: 780,
        margin: '32px auto',
        padding: '0 20px',
        color: '#1f2421',
        background: '#faf8f4',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <h1 style={{ marginBottom: 4 }}>Jyotish PWA · Stage 0 WASM Bench</h1>
      <p style={{ color: '#555', marginTop: 0 }}>
        Web Worker + однопоточный Swiss Ephemeris WASM (без COOP/COEP)
      </p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button
          onClick={() => setPresetKey('classic_ru')}
          style={{ fontWeight: presetKey === 'classic_ru' ? 700 : 400 }}
        >
          Классика (Astro.Expert / Vedic-Horo)
        </button>
        <button
          onClick={() => setPresetKey('jhora_sjc')}
          style={{ fontWeight: presetKey === 'jhora_sjc' ? 700 : 400 }}
        >
          JHora / SJC (True Chitrapaksha)
        </button>
      </div>

      {state.loading && <p>Загрузка WASM и расчёт...</p>}
      {state.error && <p style={{ color: 'crimson' }}>Ошибка: {state.error}</p>}

      {res && (
        <section>
          <p data-testid="worker-status">
            <strong>Swiss Ephemeris:</strong> {state.version} ·{' '}
            <strong>Время расчёта:</strong> {state.computeMs?.toFixed(2)} мс ·{' '}
            <strong>Аянамша:</strong> {formatDms(res.ayanamshaDeg)} ·{' '}
            <strong>Лагна:</strong> {RASHIS[res.lagna.signIndex]?.ru}{' '}
            {formatDms(res.lagna.degreeInSign)} ({res.lagna.nakshatra.ru} п.{res.lagna.pada})
          </p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #ccc', textAlign: 'left' }}>
                <th>Граха</th>
                <th>Знак</th>
                <th>Градусы</th>
                <th>Дом</th>
                <th>Накшатра</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {ALL_GRAHAS.map((body) => {
                const g = res.grahas[body];
                const flags = [
                  g.isRetrograde ? 'R' : '',
                  g.isStationary ? 'S' : '',
                  g.isCombust ? '^' : '',
                  g.isGandanta ? 'Ганд.' : '',
                  g.dignity !== 'neutral' ? g.dignity : '',
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <tr key={body} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: '5px 0', fontWeight: 600 }}>{body}</td>
                    <td>{RASHIS[g.signIndex]?.ru}</td>
                    <td>{formatDms(g.degreeInSign)}</td>
                    <td>{g.wholeSignHouse}</td>
                    <td>
                      {g.nakshatra.ru} ({g.pada})
                    </td>
                    <td>{flags || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
