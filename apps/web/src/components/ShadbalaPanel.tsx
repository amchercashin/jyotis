import {
  type CelestialBody,
  calculateJaiminiSummary,
  calculateShadbala,
  type FullChartResult,
  getRashiDrishtiTargets,
  RASHIS,
  type SevenGraha,
} from '@jyotish/core';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatGrahaName,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { Term } from './Term.tsx';
import './shadbala.css';

interface ShadbalaPanelProps {
  chart: FullChartResult;
  locale: Locale;
  terminology: TerminologyStyle;
  selected: CelestialBody | null;
  select: (body: CelestialBody | null) => void;
  hint: boolean;
  dismiss: () => void;
}

type SubView = 'shadbala' | 'bhavabala' | 'jaimini';

export default function ShadbalaPanel({
  chart,
  locale,
  terminology,
  selected,
  select,
  hint,
  dismiss,
}: ShadbalaPanelProps) {
  const ru = locale === 'ru';
  const [subView, setSubView] = useState<SubView>('shadbala');
  const [expandedGraha, setExpandedGraha] = useState<SevenGraha | null>(null);

  const shadbala = useMemo(() => calculateShadbala(chart), [chart]);
  const jaimini = useMemo(() => calculateJaiminiSummary(chart), [chart]);

  const maxBhava = useMemo(
    () => Math.max(...shadbala.bhavas.map((b) => b.totalVirupas), 1),
    [shadbala.bhavas],
  );
  const shadbalaConventions = ru
    ? 'БПХШ 27 с зафиксированными допущениями: Натонната — видимое время от местной полуночи; Дриг и Бхава-дришти — единое правило: четверти ± плюс полный аспект Меркурия/Юпитера (у малефичного Меркурия −0.25d + 0.75d); Аяна — приближение через sin δ. Сверка с JHora не выполнялась.'
    : 'BPHS 27 with documented conventions: Natonnata = apparent time since local midnight; Drig & Bhava-drishti use one rule: quarter ± plus full Mercury/Jupiter aspect (malefic Mercury −0.25d + 0.75d); Ayana via sin δ. Not cross-checked against JHora.';

  return (
    <div className="shadbala-wrap">
      {hint && (
        <div className="pos-hint" style={{ marginBottom: 8 }}>
          <span>
            {ru
              ? 'Шадбала показывает 6 классических сил планет в рупах и % от нормы БПХШ. Нажмите на планету для полной разбивки или переключитесь на Бхавабалу и Джаймини.'
              : 'Shadbala scores all 6 classical planetary strengths in rupas and % of BPHS norm. Click a row to expand breakdown, or switch to Bhavabala and Jaimini.'}
          </span>
          <button type="button" onClick={dismiss}>
            {ru ? 'Понятно' : 'Got it'}
          </button>
        </div>
      )}

      <div className="shadbala-head">
        <div
          className="chip-group compact-chips"
          role="tablist"
          aria-label={ru ? 'Раздел сил' : 'Strength view'}
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'shadbala'}
            className={`chip ${subView === 'shadbala' ? 'active' : ''}`}
            onClick={() => setSubView('shadbala')}
          >
            {ru ? 'Шадбала (7)' : 'Shadbala (7)'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'bhavabala'}
            className={`chip ${subView === 'bhavabala' ? 'active' : ''}`}
            onClick={() => setSubView('bhavabala')}
          >
            {ru ? 'Бхавабала (12)' : 'Bhavabala (12)'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'jaimini'}
            className={`chip ${subView === 'jaimini' ? 'active' : ''}`}
            onClick={() => setSubView('jaimini')}
          >
            {ru ? 'Джаймини (AL/UL)' : 'Jaimini (AL/UL)'}
          </button>
        </div>
        <span className="shadbala-term-link">
          <Term id={subView === 'jaimini' ? 'concept.arudha' : 'concept.shadbala'}>
            {subView === 'jaimini'
              ? ru
                ? 'О системе Джаймини'
                : 'About Jaimini'
              : ru
                ? 'Методика БПХШ'
                : 'BPHS method'}
          </Term>
        </span>
      </div>

      {subView !== 'jaimini' && (
        <p className="shadbala-method-note" title={shadbalaConventions}>
          {shadbalaConventions}
        </p>
      )}

      {subView === 'shadbala' && (
        <div className="shadbala-list tabular">
          <div className="shadbala-cols-head">
            <span>{ru ? 'Граха' : 'Graha'}</span>
            <span>{ru ? '% от нормы' : '% of norm'}</span>
            <span>{ru ? 'Рупы' : 'Rupas'}</span>
            <span>{ru ? 'Ишта / Кашта' : 'Ishta / Kashta'}</span>
          </div>
          {shadbala.orderedGrahas.map((g) => {
            const pct = Math.round(g.strengthRatio * 100);
            const barW = Math.min(100, Math.round((pct / 160) * 100));
            const open = expandedGraha === g.body;
            const isSel = selected === g.body;
            return (
              <div key={g.body} className={`shadbala-item ${isSel ? 'is-selected' : ''}`}>
                <div className="shadbala-row">
                  <button
                    type="button"
                    className="shadbala-expand"
                    aria-expanded={open}
                    onClick={() => setExpandedGraha(open ? null : g.body)}
                  >
                    {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    <span className="shadbala-rank">#{g.rank}</span>
                    <strong>{formatGrahaName(g.body, locale, terminology)}</strong>
                  </button>
                  <div className="shadbala-bar-cell">
                    <div className="shadbala-track">
                      <div
                        className={`shadbala-fill ${g.isStrong ? 'is-strong' : 'is-weak'}`}
                        style={{ width: `${barW}%` }}
                      />
                      <span
                        className="shadbala-norm-tick"
                        style={{ left: `${Math.round((100 / 160) * 100)}%` }}
                        title={ru ? '100% минимальной нормы БПХШ' : '100% BPHS minimum'}
                      />
                    </div>
                    <span className={`shadbala-pct ${g.isStrong ? 'is-strong' : 'is-weak'}`}>
                      {pct}%
                    </span>
                  </div>
                  <span
                    className="shadbala-rupas"
                    title={`${g.totalVirupas.toFixed(1)} / ${g.requiredVirupas} ${ru ? 'вируп' : 'virupas'}`}
                  >
                    {g.totalRupas.toFixed(2)}
                    <small>/{g.requiredRupas.toFixed(1)}</small>
                  </span>
                  <span className="shadbala-ik">
                    <span
                      className="ik-ishta"
                      title={ru ? 'Ишта-пхала (0–60)' : 'Ishta Phala (0–60)'}
                    >
                      +{g.ishtaPhala.toFixed(0)}
                    </span>
                    /
                    <span
                      className="ik-kashta"
                      title={ru ? 'Кашта-пхала (0–60)' : 'Kashta Phala (0–60)'}
                    >
                      {g.kashtaPhala.toFixed(0)}
                    </span>
                  </span>
                </div>

                {open && (
                  <div className="shadbala-detail">
                    <div className="shadbala-six-grid">
                      <div>
                        <span>{ru ? 'Стхана (позиция)' : 'Sthana (position)'}</span>
                        <strong>{g.sthana.total.toFixed(1)}</strong>
                        <small>
                          {ru ? 'Учча' : 'Uchcha'} {g.sthana.uchcha.toFixed(1)} ·{' '}
                          {ru ? '7 варг' : '7-varga'} {g.sthana.saptavargaja.toFixed(1)} ·{' '}
                          {ru ? 'Кендр.' : 'Kendr.'} {g.sthana.kendradi} · {ru ? 'Одж.' : 'Oj.'}{' '}
                          {g.sthana.ojayugma} · {ru ? 'Дрек.' : 'Drek.'} {g.sthana.drekkana}
                        </small>
                      </div>
                      <div>
                        <span>{ru ? 'Диг (направление)' : 'Dig (direction)'}</span>
                        <strong>{g.dig.toFixed(1)}</strong>
                        <small>{ru ? 'Макс. 60 вируп' : 'Max 60 virupas'}</small>
                      </div>
                      <div>
                        <span>{ru ? 'Кала (время)' : 'Kala (time)'}</span>
                        <strong>{g.kala.total.toFixed(1)}</strong>
                        <small>
                          {ru ? 'Натон.' : 'Naton.'} {g.kala.natonnata.toFixed(0)} ·{' '}
                          {ru ? 'Пакша' : 'Paksha'} {g.kala.paksha.toFixed(0)} ·{' '}
                          {ru ? 'Трибх.' : 'Tribh.'} {g.kala.tribhaga} · {ru ? 'Аяна' : 'Ayana'}{' '}
                          {g.kala.ayana.toFixed(0)}
                          {g.kala.abda + g.kala.masa + g.kala.vara + g.kala.hora > 0
                            ? ` · ${ru ? 'АМВХ' : 'AMVH'} ${g.kala.abda + g.kala.masa + g.kala.vara + g.kala.hora}`
                            : ''}
                          {g.kala.yuddha !== 0
                            ? ` · ${ru ? 'Юддха' : 'Yuddha'} ${g.kala.yuddha.toFixed(1)}`
                            : ''}
                        </small>
                      </div>
                      <div>
                        <span>{ru ? 'Чешта (движение)' : 'Cheshta (motion)'}</span>
                        <strong>{g.cheshta.toFixed(1)}</strong>
                        <small>{ru ? 'Сила скорости и ретро' : 'Motion & retro strength'}</small>
                      </div>
                      <div>
                        <span>{ru ? 'Найсаргика (природа)' : 'Naisargika (natural)'}</span>
                        <strong>{g.naisargika.toFixed(1)}</strong>
                        <small>{ru ? 'Константа БПХШ' : 'BPHS constant'}</small>
                      </div>
                      <div>
                        <span>{ru ? 'Дриг (аспекты)' : 'Drig (aspects)'}</span>
                        <strong className={g.drig >= 0 ? 'ik-ishta' : 'ik-kashta'}>
                          {g.drig >= 0 ? `+${g.drig.toFixed(1)}` : g.drig.toFixed(1)}
                        </strong>
                        <small>{ru ? 'Сумма взглядов грах' : 'Net planetary aspects'}</small>
                      </div>
                    </div>
                    <div className="shadbala-detail-foot">
                      <span>
                        {ru ? 'Всего:' : 'Total:'} <strong>{g.totalVirupas.toFixed(1)}</strong>{' '}
                        {ru ? 'вирупы' : 'virupas'} ({ru ? 'норма' : 'norm'} {g.requiredVirupas})
                      </span>
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '2px 8px', fontSize: 11.2 }}
                        onClick={() => select(isSel ? null : g.body)}
                      >
                        {isSel
                          ? ru
                            ? 'Снять выделение на карте'
                            : 'Clear chart highlight'
                          : ru
                            ? 'Подсветить на карте'
                            : 'Highlight on chart'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {subView === 'bhavabala' && (
        <div className="bhavabala-table-wrap">
          <table className="bhavabala-table tabular">
            <thead>
              <tr>
                <th>{ru ? 'Дом' : 'House'}</th>
                <th>{ru ? 'Знак и упр.' : 'Sign & lord'}</th>
                <th>{ru ? 'Упр.' : 'Lord'}</th>
                <th>{ru ? 'Диг' : 'Dig'}</th>
                <th>{ru ? 'Дриг' : 'Drig'}</th>
                <th>{ru ? 'Итого (рупы)' : 'Total (rupas)'}</th>
              </tr>
            </thead>
            <tbody>
              {shadbala.bhavas.map((b) => {
                const w = Math.round((b.totalVirupas / maxBhava) * 100);
                return (
                  <tr key={b.house}>
                    <td>
                      <strong>{b.house}</strong>
                      <small className="bhava-rank"> #{b.rank}</small>
                    </td>
                    <td>
                      {formatRashiName(b.signIndex, locale, terminology)}{' '}
                      <small>({formatGrahaName(b.lord, locale, terminology)})</small>
                    </td>
                    <td>{b.bhavadhipati.toFixed(0)}</td>
                    <td>{b.bhavaDig}</td>
                    <td className={b.bhavaDrishti >= 0 ? 'ik-ishta' : 'ik-kashta'}>
                      {b.bhavaDrishti >= 0
                        ? `+${b.bhavaDrishti.toFixed(0)}`
                        : b.bhavaDrishti.toFixed(0)}
                    </td>
                    <td>
                      <div className="bhava-score-cell">
                        <div className="shadbala-track small">
                          <div
                            className={`shadbala-fill ${b.rank <= 4 ? 'is-strong' : 'is-neutral'}`}
                            style={{ width: `${w}%` }}
                          />
                        </div>
                        <strong>{b.totalRupas.toFixed(2)}</strong>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {subView === 'jaimini' && (
        <div className="jaimini-box">
          <div className="jaimini-highlights">
            <div className="jaimini-stat">
              <span>
                <Term id="concept.chara_karakas">{ru ? 'Атмакарака (AK)' : 'Atmakaraka (AK)'}</Term>
              </span>
              <strong>
                {jaimini.atmakaraka
                  ? formatGrahaName(jaimini.atmakaraka, locale, terminology)
                  : '—'}
              </strong>
              <small>
                {jaimini.karakamshaSign !== null
                  ? `${ru ? 'Каракамша (D-9):' : 'Karakamsha (D-9):'} ${formatRashiName(jaimini.karakamshaSign, locale, terminology)} (${jaimini.karakamshaHouseInD1} ${ru ? 'дом D-1' : 'house D-1'})`
                  : ''}
              </small>
            </div>
            <div className="jaimini-stat">
              <span>
                <Term id="concept.arudha">{ru ? 'Арудха-лагна (AL)' : 'Arudha Lagna (AL)'}</Term>
              </span>
              <strong>{formatRashiName(jaimini.arudhaLagna.signIndex, locale, terminology)}</strong>
              <small>
                {ru ? 'Образ, статус и восприятие в мире' : 'Public image, status & worldly rise'}
              </small>
            </div>
            <div className="jaimini-stat">
              <span>
                <Term id="concept.arudha">{ru ? 'Упапада-лагна (UL)' : 'Upapada Lagna (UL)'}</Term>
              </span>
              <strong>
                {formatRashiName(jaimini.upapadaLagna.signIndex, locale, terminology)}
              </strong>
              <small>
                {ru ? 'Брак, союз и долгосрочное партнёрство' : 'Marriage, partnership & bond'}
              </small>
            </div>
          </div>

          <div className="jaimini-section-title">
            <Term id="concept.arudha">
              {chart.config.arudhaException === 'no_exception'
                ? ru
                  ? 'Все 12 Арудха-пад (строго, без искл. 1/7)'
                  : 'All 12 Arudha Padas (strict, no 1/7 exception)'
                : ru
                  ? 'Все 12 Арудха-пад (Парашара)'
                  : 'All 12 Arudha Padas (Parashara)'}
            </Term>
            <small>
              {ru
                ? `Соуправители: Скорпион → ${formatGrahaName(jaimini.scorpioLord, locale, terminology)}, Водолей → ${formatGrahaName(jaimini.aquariusLord, locale, terminology)}`
                : `Co-lords: Scorpio → ${formatGrahaName(jaimini.scorpioLord, locale, terminology)}, Aquarius → ${formatGrahaName(jaimini.aquariusLord, locale, terminology)}`}
            </small>
          </div>
          <div className="jaimini-arudha-grid tabular">
            {jaimini.arudhas.map((p) => (
              <div
                key={p.code}
                className={`jaimini-arudha-cell ${p.code === 'AL' || p.code === 'UL' ? 'is-major' : ''}`}
                title={
                  ru
                    ? `${p.house}-й дом (${formatRashiName(p.houseSign, locale, terminology)}), упр. ${formatGrahaName(p.lord, locale, terminology)} в ${formatRashiName(p.lordSign, locale, terminology)}${p.exceptionApplied ? ' · применено исключение 1/7→10/4' : ''}`
                    : `House ${p.house} (${formatRashiName(p.houseSign, locale, terminology)}), lord ${formatGrahaName(p.lord, locale, terminology)} in ${formatRashiName(p.lordSign, locale, terminology)}${p.exceptionApplied ? ' · 1st/7th exception applied' : ''}`
                }
              >
                <span className="arudha-code">
                  {p.code}
                  {p.exceptionApplied && <sup>*</sup>}
                </span>
                <strong>{formatRashiName(p.signIndex, locale, terminology)}</strong>
              </div>
            ))}
          </div>

          <div className="jaimini-section-title" style={{ marginTop: 10 }}>
            <Term id="concept.rashi_drishti">
              {ru ? 'Раши-дришти от Лагны и Арудха-лагны' : 'Rashi Drishti from Lagna & AL'}
            </Term>
          </div>
          <div className="jaimini-rd-summary">
            <div>
              <strong>{ru ? 'Лагна' : 'Lagna'}</strong> (
              {formatRashiName(chart.lagna.signIndex, locale, terminology)}) →{' '}
              {getRashiDrishtiTargets(chart.lagna.signIndex)
                .map((s) => formatRashiName(s, locale, terminology))
                .join(', ')}
            </div>
            <div>
              <strong>AL</strong> (
              {formatRashiName(jaimini.arudhaLagna.signIndex, locale, terminology)}) →{' '}
              {getRashiDrishtiTargets(jaimini.arudhaLagna.signIndex)
                .map((s) => formatRashiName(s, locale, terminology))
                .join(', ')}
            </div>
            {jaimini.karakamshaSign !== null && (
              <div>
                <strong>{ru ? 'Каракамша' : 'Karakamsha'}</strong> (
                {formatRashiName(jaimini.karakamshaSign, locale, terminology)}) →{' '}
                {getRashiDrishtiTargets(jaimini.karakamshaSign)
                  .map((s) => formatRashiName(s, locale, terminology))
                  .join(', ')}
              </div>
            )}
            <div className="jaimini-rd-tip">
              {ru
                ? `Знаки зодиака (${RASHIS[chart.lagna.signIndex]!.modality === 'movable' ? 'подвижная' : RASHIS[chart.lagna.signIndex]!.modality === 'fixed' ? 'неподвижная' : 'двойственная'} Лагна): включите «Раши-дришти» в «Слоях» на карте D-1, чтобы видеть аспекты по клику.`
                : 'Enable "Rashi Drishti" in D-1 Layers to highlight sign aspects directly on the chart.'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
