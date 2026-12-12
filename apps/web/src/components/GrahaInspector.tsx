import {
  RASHIS,
  SEVEN_GRAHAS,
  angularDistance,
  formatDms,
  getNaturalRelation,
  getVargaSignDignity,
  type CelestialBody,
  type FullChartResult,
  type SevenGraha,
  type VargaId,
} from '@jyotish/core';
import { X } from 'lucide-react';
import {
  UI_TEXT,
  formatDignity,
  formatDignityReferenceSub,
  formatDignityShortTag,
  formatGrahaName,
  formatGrahaReferenceSubtitle,
  formatGrahaShort,
  formatPanchadha,
  formatPanchadhaReferenceSub,
  formatRashiName,
  formatRashiReferenceSub,
  formatRetroInspectorBadge,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { Term } from './Term.tsx';
import { getAspectOffsets, type ChartViewId } from './VedicChartSvg.tsx';

export interface InspectorYogaChip {
  readonly id: string;
  readonly label: string;
  readonly tone: 'benefic' | 'accent' | 'warn' | 'malefic';
  readonly active?: boolean;
  readonly onClick: () => void;
}

interface GrahaInspectorProps {
  chart: FullChartResult;
  selectedGraha: CelestialBody | null;
  focusVarga?: ChartViewId;
  locale: Locale;
  terminology: TerminologyStyle;
  retroStyle?: RetrogradeStyle;
  onSelectGraha?: (body: CelestialBody | null) => void;
  onClose?: () => void;
  grahaYogas?: readonly InspectorYogaChip[];
  showChartHighlightHint?: boolean;
  onDismissChartHighlightHint?: () => void;
}

const TEMP_FRIEND_HOUSES = new Set([2, 3, 4, 10, 11, 12]);

export function GrahaInspector({
  chart,
  selectedGraha,
  focusVarga,
  locale,
  terminology,
  retroStyle = 'parentheses',
  onSelectGraha,
  onClose,
  grahaYogas,
  showChartHighlightHint = false,
  onDismissChartHighlightHint,
}: GrahaInspectorProps) {
  const t = UI_TEXT[locale];
  const ru = locale === 'ru';

  if (!selectedGraha) {
    const presetTermId =
      chart.config.presetId === 'jhora_sjc'
        ? 'concept.preset_jhora'
        : chart.config.presetId === 'classic_ru'
          ? 'concept.preset_classic'
          : 'concept.preset_custom';
    const presetTitle =
      chart.config.presetId === 'jhora_sjc'
        ? t.presetJhora
        : chart.config.presetId === 'classic_ru'
          ? t.presetClassic
          : t.presetCustom;

    const lagnesh = RASHIS[chart.lagna.signIndex]!.lord;
    return (
      <div>
        <div className="overview-triad">
          <div><Term id="concept.lagna">{ru?'Лагна':'Lagna'}</Term><strong>{formatRashiName(chart.lagna.signIndex,locale,terminology)}</strong></div>
          <button type="button" onClick={()=>onSelectGraha?.(lagnesh)}>
            {ru?'Управитель лагны':'Lagna lord'}<strong>{formatGrahaName(lagnesh,locale,terminology)} · {ru?'дом':'H'} {chart.grahas[lagnesh].wholeSignHouse}</strong>
          </button>
          <button type="button" onClick={()=>onSelectGraha?.('Moon')}>
            {formatGrahaName('Moon',locale,terminology)}<strong>{chart.grahas.Moon.nakshatra[locale]} ({chart.grahas.Moon.pada})</strong>
          </button>
        </div>
        <div className="panel-title" style={{ marginTop: 12 }}>
          <Term id="concept.functional_nature">
            {ru ? 'Функционально для Лагны' : 'Functional Nature for Lagna'}
          </Term>
        </div>
        <div className="inspector-kv tabular">
          <div className="inspector-kv-row">
            <span style={{ color: 'var(--muted)' }}>
              <Term id="concept.yogakaraka">{t.badgeYogakaraka}</Term>
            </span>
            <strong>
              {chart.functionalNature.yogakarakas.length > 0
                ? chart.functionalNature.yogakarakas.map((g, idx) => (
                    <span key={g}>
                      {idx > 0 ? ', ' : ''}
                      {onSelectGraha ? (
                        <button
                          type="button"
                          className="inspector-jump-link"
                          onClick={() => onSelectGraha(g)}
                        >
                          {formatGrahaName(g, locale, terminology)}
                        </button>
                      ) : (
                        formatGrahaName(g, locale, terminology)
                      )}
                    </span>
                  ))
                : ru
                  ? 'Нет'
                  : 'None'}
            </strong>
          </div>
          <div className="inspector-kv-row">
            <span style={{ color: 'var(--muted)' }}>
              <Term id="concept.maraka">{ru ? 'Мараки (2, 7)' : 'Marakas (2, 7)'}</Term>
            </span>
            <span>
              {chart.functionalNature.marakas.map((g, idx) => (
                <span key={g}>
                  {idx > 0 ? ', ' : ''}
                  {onSelectGraha ? (
                    <button
                      type="button"
                      className="inspector-jump-link"
                      onClick={() => onSelectGraha(g)}
                    >
                      {formatGrahaName(g, locale, terminology)}
                    </button>
                  ) : (
                    formatGrahaName(g, locale, terminology)
                  )}
                </span>
              ))}
            </span>
          </div>
          <div className="inspector-kv-row">
            <span style={{ color: 'var(--muted)' }}>
              <Term id="concept.badhakesha">
                {ru
                  ? `Бадхакеша (${chart.functionalNature.badhakaHouse}-й дом)`
                  : `Badhakesha (House ${chart.functionalNature.badhakaHouse})`}
              </Term>
            </span>
            <span>
              {onSelectGraha ? (
                <button
                  type="button"
                  className="inspector-jump-link"
                  onClick={() => onSelectGraha(chart.functionalNature.badhakesha)}
                >
                  {formatGrahaName(chart.functionalNature.badhakesha, locale, terminology)}
                </button>
              ) : (
                formatGrahaName(chart.functionalNature.badhakesha, locale, terminology)
              )}
            </span>
          </div>
          {chart.panchanga.gulika && (
            <div className="inspector-kv-row">
              <span style={{ color: 'var(--muted)' }}>
                <Term id="concept.gulika">{ru ? 'Гулика (Gk)' : 'Gulika (Gk)'}</Term>
              </span>
              <span>
                {formatRashiName(chart.panchanga.gulika.signIndex, locale, terminology)}{' '}
                {formatDms(chart.panchanga.gulika.degreeInSign)}
              </span>
            </div>
          )}
          {chart.panchanga.mandi && (
            <div className="inspector-kv-row">
              <span style={{ color: 'var(--muted)' }}>
                <Term id="concept.mandi">{ru ? 'Манди (Md)' : 'Mandi (Md)'}</Term>
              </span>
              <span>
                {formatRashiName(chart.panchanga.mandi.signIndex, locale, terminology)}{' '}
                {formatDms(chart.panchanga.mandi.degreeInSign)}
              </span>
            </div>
          )}
        </div>

        <div
          style={{
            marginTop: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            fontSize: 12,
            color: 'var(--muted)',
          }}
        >
          <Term id={presetTermId}>{presetTitle}</Term>
        </div>

      </div>
    );
  }

  const g = chart.grahas[selectedGraha];
  const rashi = RASHIS[g.signIndex]!;
  const dispositor = rashi.lord;
  const chalitHouse = chart.chalit.grahaChalitHouse[selectedGraha];
  const isSeven = (SEVEN_GRAHAS as readonly string[]).includes(selectedGraha);
  const ruledHouses = isSeven
    ? chart.functionalNature.ruledHouses[selectedGraha as SevenGraha]
    : [];
  const isYogakaraka =
    isSeven && chart.functionalNature.yogakarakas.includes(selectedGraha as SevenGraha);
  const isMaraka =
    isSeven && chart.functionalNature.marakas.includes(selectedGraha as SevenGraha);
  const isBadhakesha =
    isSeven && chart.functionalNature.badhakesha === (selectedGraha as SevenGraha);
  const relationToDispositor =
    isSeven && dispositor !== selectedGraha
      ? chart.panchadhaMaitri[selectedGraha as SevenGraha][dispositor as SevenGraha]
      : null;

  const grahaWar = chart.planetaryWars.find(
    (w) => w.winner === selectedGraha || w.loser === selectedGraha,
  );

  // Live contextual notes for the currently selected graha
  const grahaName = formatGrahaName(selectedGraha, locale, terminology);
  const signName = formatRashiName(g.signIndex, locale, terminology);
  const dispositorName = formatGrahaName(dispositor, locale, terminology);
  const dispositorInfo = chart.grahas[dispositor];
  const nakLordName = formatGrahaName(g.nakshatra.lord, locale, terminology);
  const nakLordInfo = chart.grahas[g.nakshatra.lord];

  const sunSeparation = angularDistance(g.longitude, chart.grahas.Sun.longitude);
  const combustContext = g.isCombust
    ? ru
      ? `${grahaName} находится в ${sunSeparation.toFixed(1)}° от Солнца (${formatDms(g.degreeInSign)} vs ${formatDms(chart.grahas.Sun.degreeInSign)}).`
      : `${grahaName} is ${sunSeparation.toFixed(1)}° from the Sun (${formatDms(g.degreeInSign)} vs ${formatDms(chart.grahas.Sun.degreeInSign)}).`
    : undefined;

  const warContext = grahaWar
    ? grahaWar.winner === selectedGraha
      ? ru
        ? `${grahaName} побеждает ${formatGrahaName(grahaWar.loser, locale, terminology)} по северной широте (сближение Δ${grahaWar.separationDeg.toFixed(2)}°).`
        : `${grahaName} defeats ${formatGrahaName(grahaWar.loser, locale, terminology)} by northern latitude (Δ${grahaWar.separationDeg.toFixed(2)}°).`
      : ru
        ? `${grahaName} уступает ${formatGrahaName(grahaWar.winner, locale, terminology)} в планетной войне (сближение Δ${grahaWar.separationDeg.toFixed(2)}°).`
        : `${grahaName} loses planetary war to ${formatGrahaName(grahaWar.winner, locale, terminology)} (Δ${grahaWar.separationDeg.toFixed(2)}°).`
    : undefined;

  // Cross-layer vertical slice: D-1 -> Moon (Chandra) -> D-9 -> active 4th varga (default D-10)
  const moonSign = chart.grahas.Moon.signIndex;
  const moonHouse = ((g.signIndex - moonSign + 12) % 12) + 1;
  const d9Sign = chart.vargas.D9.grahas[selectedGraha].signIndex;
  const d9House = ((d9Sign - chart.vargas.D9.lagnaSign + 12) % 12) + 1;
  const d9Dig = getVargaSignDignity(selectedGraha, d9Sign);

  const fourthVargaId: VargaId =
    focusVarga &&
    focusVarga !== 'D1' &&
    focusVarga !== 'D9' &&
    focusVarga !== 'CHANDRA' &&
    focusVarga !== 'SURYA' &&
    focusVarga !== 'CHALIT'
      ? focusVarga
      : 'D10';
  const fvChart = chart.vargas[fourthVargaId];
  const fvSign = fvChart.grahas[selectedGraha].signIndex;
  const fvHouse = ((fvSign - fvChart.lagnaSign + 12) % 12) + 1;
  const fvDig = getVargaSignDignity(selectedGraha, fvSign);

  const d1DigTag = formatDignityShortTag(g.dignity, locale, terminology);
  const d9DigTag = formatDignityShortTag(d9Dig, locale, terminology);
  const fvDigTag = formatDignityShortTag(fvDig, locale, terminology);
  const houseUnit = ru ? 'д' : 'H';
  const nakRefSub =
    g.nakshatra.iast !== g.nakshatra[locale]
      ? `${g.nakshatra.iast} · ${g.nakshatra.devanagari}`
      : g.nakshatra.devanagari;

  // Live dignity context note (especially helpful for "Обычное" / Neutral!)
  const d9SignName = formatRashiName(d9Sign, locale, terminology);
  const dignityContext = (() => {
    const relStr = relationToDispositor
      ? formatPanchadha(relationToDispositor, locale, terminology)
      : null;
    if (g.dignity === 'neutral' && relStr) {
      return ru
        ? `${grahaName} в знаке ${signName} (диспозитор — ${dispositorName}, отношение: ${relStr}). В D-9: ${d9SignName}.`
        : `${grahaName} in ${signName} (dispositor ${dispositorName}, relation: ${relStr}). In D-9: ${d9SignName}.`;
    }
    return ru
      ? `${grahaName} в знаке ${signName} (${formatDms(g.degreeInSign)}). В D-9 (Навамше): ${d9SignName}.`
      : `${grahaName} in ${signName} (${formatDms(g.degreeInSign)}). In D-9 (Navamsha): ${d9SignName}.`;
  })();

  // Live Panchadha Maitri formula breakdown
  const panchadhaContext = (() => {
    if (!relationToDispositor || !isSeven) return undefined;
    const nat = getNaturalRelation(selectedGraha as SevenGraha, dispositor as SevenGraha);
    const houseDiff = ((dispositorInfo.signIndex - g.signIndex + 12) % 12) + 1;
    const tempIsFriend = TEMP_FRIEND_HOUSES.has(houseDiff);
    const natStr =
      nat === 1
        ? ru
          ? 'Друг (+1)'
          : 'Friend (+1)'
        : nat === -1
          ? ru
            ? 'Враг (−1)'
            : 'Enemy (−1)'
          : ru
            ? 'Нейтрал (0)'
            : 'Neutral (0)';
    const formatEnOrdinal = (n: number): string => {
      if (n === 1) return '1st';
      if (n === 2) return '2nd';
      if (n === 3) return '3rd';
      return `${n}th`;
    };
    const tempStr = tempIsFriend
      ? ru
        ? `Друг (+1, ${houseDiff}-й дом от планеты)`
        : `Friend (+1, ${formatEnOrdinal(houseDiff)} house from planet)`
      : ru
        ? `Враг (−1, ${houseDiff}-й дом от планеты)`
        : `Enemy (−1, ${formatEnOrdinal(houseDiff)} house from planet)`;
    return ru
      ? `Найсаргика (естеств.): ${natStr} + Таткалика (времен.): ${tempStr} → ${formatPanchadha(relationToDispositor, locale, terminology)}.`
      : `Naisargika (natural): ${natStr} + Tatkalika (temporary): ${tempStr} → ${formatPanchadha(relationToDispositor, locale, terminology)}.`;
  })();

  const dispositorContext =
    dispositor === selectedGraha
      ? ru
        ? `${grahaName} находится в собственном знаке ${signName} и сам является своим диспозитором.`
        : `${grahaName} occupies its own sign ${signName} and acts as its own dispositor.`
      : ru
        ? `Знаком ${signName} управляет ${dispositorName} — в этой карте стоит в ${dispositorInfo.wholeSignHouse}-м доме (${formatRashiName(dispositorInfo.signIndex, locale, terminology)}).`
        : `${signName} is ruled by ${dispositorName}, placed in House ${dispositorInfo.wholeSignHouse} (${formatRashiName(dispositorInfo.signIndex, locale, terminology)}).`;

  const nakLordContext = ru
    ? `Накшатрой ${g.nakshatra.ru} управляет ${nakLordName} — в этой карте стоит в ${nakLordInfo.wholeSignHouse}-м доме (${formatRashiName(nakLordInfo.signIndex, locale, terminology)}).`
    : `${g.nakshatra.en} is ruled by ${nakLordName}, placed in House ${nakLordInfo.wholeSignHouse} (${formatRashiName(nakLordInfo.signIndex, locale, terminology)}).`;

  const ketuAspects = chart.config.ketuAspects !== false;
  const drishtiTargets = getAspectOffsets(selectedGraha, ketuAspects).map((asp) => ({
    label: asp.label,
    house: ((g.wholeSignHouse - 1 + asp.offset) % 12) + 1,
  }));

  const xrayItems = [
    {
      id: 'D-1',
      termId: 'chart.D1',
      label: ru ? 'D-1 Раши' : 'D-1 Rashi',
      house: `${g.wholeSignHouse}${houseUnit}`,
      sign: signName,
      tag: d1DigTag,
    },
    {
      id: 'CHANDRA',
      termId: 'chart.CHANDRA',
      label: ru ? 'От Луны ☾' : 'From Moon ☾',
      house: `${moonHouse}${houseUnit}`,
      sign: signName,
      tag: null,
    },
    {
      id: 'D-9',
      termId: 'chart.D9',
      label: ru ? 'D-9 Навамша' : 'D-9 Navamsha',
      house: `${d9House}${houseUnit}`,
      sign: d9SignName,
      tag: g.isVargottama
        ? { text: ru ? 'варготт. ▫' : 'vargott. ▫', tone: 'benefic' }
        : d9DigTag,
    },
    {
      id: fourthVargaId,
      termId: `chart.${fourthVargaId}`,
      label: fourthVargaId.replace(/^D/, 'D-'),
      house: `${fvHouse}${houseUnit}`,
      sign: formatRashiName(fvSign, locale, terminology),
      tag: fvDigTag,
    },
  ];

  return (
    <div className="tabular">
      <div className="inspector-graha-head">
        <div className="inspector-graha-top">
          <div className="inspector-graha-title">
            <strong>{grahaName}</strong>
            <span className="inspector-code-pill">{formatGrahaShort(selectedGraha)}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--muted)' }}>
              {ru ? 'Досье грахи' : 'Graha Dossier'}
            </span>
            {onClose && (
              <button
                type="button"
                className="btn btn-icon"
                style={{ padding: '2px 5px' }}
                onClick={onClose}
                aria-label={t.close}
                title={t.close}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
        <div className="inspector-graha-sub">
          {formatGrahaReferenceSubtitle(selectedGraha, locale, terminology)}
        </div>
      </div>

      {showChartHighlightHint && (
        <div className="chart-highlight-hint" role="note">
          <div className="chart-highlight-hint-top">
            <div className="chart-highlight-swatches">
              <span className="chart-highlight-key">
                <span className="legend-swatch own" aria-hidden="true" />
                <span>{ru ? 'Дом грахи' : "Graha's house"}</span>
              </span>
              <span className="chart-highlight-key">
                <span className="legend-swatch drishti tabular" aria-hidden="true">
                  7↗
                </span>
                <span>{ru ? 'Аспекты (дришти)' : 'Aspects (drishti)'}</span>
              </span>
            </div>
            {onDismissChartHighlightHint && (
              <button
                type="button"
                className="chart-highlight-dismiss"
                onClick={onDismissChartHighlightHint}
              >
                {ru ? 'Понятно' : 'Got it'}
              </button>
            )}
          </div>
          <p className="chart-highlight-hint-sub">
            {ru
              ? 'Подсветка работает сразу на всех картах. Повторный клик снимает выбор; полная легенда — в ⓘ.'
              : 'Synced across all visible charts. Click again to clear; full legend lives under ⓘ.'}
          </p>
        </div>
      )}

      {/* Uniform clickable status pills (Portal-powered, zero clipping!) */}
      <div style={{ marginBottom: 8, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {isYogakaraka && (
          <Term id="concept.yogakaraka" variant="badge" tone="benefic" showBadgeIcon>
            {t.badgeYogakaraka}
          </Term>
        )}
        {isBadhakesha && (
          <Term id="concept.badhakesha" variant="badge" tone="warn" showBadgeIcon>
            {t.badgeBadhakesha}
          </Term>
        )}
        {isMaraka && (
          <Term id="concept.maraka" variant="badge" showBadgeIcon>
            {t.badgeMaraka}
          </Term>
        )}
        {g.isRetrograde && selectedGraha !== 'Rahu' && selectedGraha !== 'Ketu' && (
          <Term id="status.retrograde" variant="badge" showBadgeIcon>
            {formatRetroInspectorBadge(locale, retroStyle)}
          </Term>
        )}
        {g.isVargottama && (
          <Term id="status.vargottama" variant="badge" tone="benefic" showBadgeIcon>
            {t.badgeVargottama}
          </Term>
        )}
        {g.isStationary && (
          <Term id="status.stationary" variant="badge" tone="warn" showBadgeIcon>
            {t.badgeStationary}
          </Term>
        )}
        {g.isCombust && (
          <Term
            id="status.combust"
            variant="badge"
            tone="malefic"
            showBadgeIcon
            {...(combustContext ? { contextNote: combustContext } : {})}
          >
            {t.badgeCombust}
          </Term>
        )}
        {g.isGandanta && (
          <Term id="status.gandanta" variant="badge" tone="malefic" showBadgeIcon>
            {t.badgeGandanta}
          </Term>
        )}
        {grahaWar && (
          <Term
            id="status.graha_yuddha"
            variant="badge"
            tone={grahaWar.winner === selectedGraha ? 'warn' : 'malefic'}
            showBadgeIcon
            {...(warContext ? { contextNote: warContext } : {})}
          >
            {ru
              ? grahaWar.winner === selectedGraha
                ? 'Война (поб.)'
                : 'Война (уст.)'
              : grahaWar.winner === selectedGraha
                ? 'War (win)'
                : 'War (loss)'}
          </Term>
        )}
      </div>

      {/* Cross-layer X-ray strip: D-1 -> Moon -> D-9 -> 4th lens */}
      <div className="xray-grid" role="group" aria-label={ru ? 'Срез грахи по слоям' : 'Graha across layers'}>
        {xrayItems.map((it) => (
          <div key={it.id} className="xray-cell">
            <div className="xray-head">
              <span className="xray-label">
                <Term id={it.termId}>{it.label}</Term>
              </span>
              <strong className="xray-house">{it.house}</strong>
            </div>
            <div className="xray-val">
              <span>{it.sign}</span>
              {it.tag && <span className={`xray-tag ${it.tag.tone}`}>{it.tag.text}</span>}
            </div>
          </div>
        ))}
      </div>

      <div className="inspector-kv" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <div className="inspector-kv-row">
          <span style={{ color: 'var(--muted)' }}>
            <Term id="concept.rashi">{ru ? 'Знак D-1' : 'D-1 Sign'}</Term>
          </span>
          <span className="inspector-val-stack">
            <strong>
              {signName} {formatDms(g.degreeInSign)}
            </strong>
            <span className="inspector-ref-sub">
              {formatRashiReferenceSub(g.signIndex, locale, terminology)}
            </span>
          </span>
        </div>

        <div className="inspector-kv-row">
          <span style={{ color: 'var(--muted)' }}>
            <Term id="concept.bhava_chalit">{ru ? 'Дом Раши / Чалит' : 'Rashi / Chalit'}</Term>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, justifyContent: 'flex-end' }}>
            <span>
              {g.wholeSignHouse} / {chalitHouse}
            </span>
            {chalitHouse !== g.wholeSignHouse && (
              <Term
                id="status.chalit_shift"
                variant="badge"
                tone="warn"
                showBadgeIcon
                contextNote={
                  ru
                    ? `В Раши (D-1) — ${g.wholeSignHouse}-й дом, по куспидам Шрипати (Чалит) — ${chalitHouse}-й дом.`
                    : `House ${g.wholeSignHouse} in Rashi (D-1), shifting to House ${chalitHouse} in Sripati Bhava Chalit.`
                }
              >
                *
              </Term>
            )}
          </span>
        </div>

        <div className="inspector-kv-row">
          <span style={{ color: 'var(--muted)' }}>
            <Term id="concept.dispositor">{ru ? 'Диспозитор' : 'Dispositor'}</Term>
          </span>
          <span>
            <Term
              id="concept.dispositor"
              align="right"
              contextNote={dispositorContext}
              {...(onSelectGraha && dispositor !== selectedGraha
                ? {
                    action: {
                      label: ru ? `Досье: ${dispositorName}` : `Inspect ${dispositorName}`,
                      onClick: () => onSelectGraha(dispositor),
                    },
                  }
                : {})}
            >
              {dispositorName}
            </Term>
          </span>
        </div>

        <div className="inspector-kv-row">
          <span style={{ color: 'var(--muted)' }}>
            <Term id="concept.dignity">{ru ? 'Достоинство' : 'Dignity'}</Term>
          </span>
          <span className="inspector-val-stack">
            <span>
              <Term id={`dignity.${g.dignity}`} align="right" contextNote={dignityContext}>
                {formatDignity(g.dignity, locale, terminology)}
              </Term>
            </span>
            <span className="inspector-ref-sub">
              {formatDignityReferenceSub(g.dignity, locale, terminology)}
            </span>
          </span>
        </div>

        {relationToDispositor && (
          <div className="inspector-kv-row">
            <span style={{ color: 'var(--muted)' }}>
              <Term id="concept.panchadha_maitri">
                {ru ? 'Панчадха к диспозитору' : 'Panchadha to Lord'}
              </Term>
            </span>
            <span className="inspector-val-stack">
              <span>
                <Term
                  id={`panchadha.${relationToDispositor}`}
                  align="right"
                  {...(panchadhaContext ? { contextNote: panchadhaContext } : {})}
                >
                  {formatPanchadha(relationToDispositor, locale, terminology)}
                </Term>
              </span>
              <span className="inspector-ref-sub">
                {formatPanchadhaReferenceSub(relationToDispositor, locale, terminology)}
              </span>
            </span>
          </div>
        )}

        <div className="inspector-kv-row">
          <span style={{ color: 'var(--muted)' }}>
            <Term id="concept.nakshatra">{t.nakshatra}</Term>
          </span>
          <span className="inspector-val-stack">
            <span>
              <Term id={`nakshatra.${g.nakshatra.index}`} align="right">
                {g.nakshatra[locale]}
              </Term>{' '}
              (
              <Term id="concept.pada" align="right">
                {t.padaShort}
                {g.pada}
              </Term>
              )
            </span>
            <span className="inspector-ref-sub">{nakRefSub}</span>
          </span>
        </div>

        <div className="inspector-kv-row">
          <span style={{ color: 'var(--muted)' }}>
            <Term id="concept.nakshatra_lord">
              {ru ? 'Управитель накшатры' : 'Nakshatra Lord'}
            </Term>
          </span>
          <span>
            <Term
              id="concept.nakshatra_lord"
              align="right"
              contextNote={nakLordContext}
              {...(onSelectGraha && g.nakshatra.lord !== selectedGraha
                ? {
                    action: {
                      label: ru ? `Досье: ${nakLordName}` : `Inspect ${nakLordName}`,
                      onClick: () => onSelectGraha(g.nakshatra.lord),
                    },
                  }
                : {})}
            >
              {nakLordName}
            </Term>
          </span>
        </div>

        {ruledHouses.length > 0 && (
          <div className="inspector-kv-row">
            <span style={{ color: 'var(--muted)' }}>
              <Term id="concept.house_lordship">
                {ru ? 'Управляет домами' : 'Rules Houses'}
              </Term>
            </span>
            <span>{ruledHouses.join(', ')}</span>
          </div>
        )}

        <div className="inspector-kv-row">
          <span style={{ color: 'var(--muted)' }}>
            <Term id="concept.drishti">{ru ? 'Аспекты (дришти)' : 'Aspects (Drishti)'}</Term>
          </span>
          <span className="drishti-inline-list">
            {drishtiTargets.length > 0 ? (
              drishtiTargets.map((item) => (
                <span key={item.label} className="drishti-inline-chip">
                  {ru ? `${item.house}${houseUnit}` : `${houseUnit}${item.house}`}{' '}
                  <span className="drishti-inline-arrow">{item.label}↗</span>
                </span>
              ))
            ) : (
              <span style={{ color: 'var(--muted)' }}>
                {ru ? 'Откл. в настройках' : 'Disabled in settings'}
              </span>
            )}
          </span>
        </div>

        <div className="inspector-kv-row">
          <span style={{ color: 'var(--muted)' }}>
            <Term id="concept.graha_speed">{ru ? 'Скорость' : 'Speed'}</Term>
          </span>
          <span>
            {g.speedLon.toFixed(3)}
            {t.degPerDay}
          </span>
        </div>
      </div>

      {/* Connected Yogas & Sambandha for this planet (wired in Stage 2) */}
      {grahaYogas && grahaYogas.length > 0 && (
        <div className="inspector-yogas-block">
          <div className="inspector-yogas-title">
            {ru ? 'Йоги и связи этой грахи' : 'Yogas & Links'}
          </div>
          <div className="inspector-yogas-chips">
            {grahaYogas.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`yoga-mini-chip tone-${chip.tone} ${chip.active ? 'active' : ''}`}
                onClick={chip.onClick}
              >
                ✦ {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
