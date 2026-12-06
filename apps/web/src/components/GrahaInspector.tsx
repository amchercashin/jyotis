import {
  RASHIS,
  SEVEN_GRAHAS,
  formatDms,
  getVargaSignDignity,
  type CelestialBody,
  type FullChartResult,
  type SevenGraha,
  type VargaId,
} from '@jyotish/core';
import { X } from 'lucide-react';
import {
  TERM_EXPLANATIONS,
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
import { InfoPopover } from './InfoPopover.tsx';
import type { ChartViewId } from './VedicChartSvg.tsx';

interface GrahaInspectorProps {
  chart: FullChartResult;
  selectedGraha: CelestialBody | null;
  focusVarga?: ChartViewId;
  locale: Locale;
  terminology: TerminologyStyle;
  retroStyle?: RetrogradeStyle;
  onClose?: () => void;
}

export function GrahaInspector({
  chart,
  selectedGraha,
  focusVarga,
  locale,
  terminology,
  retroStyle = 'parentheses',
  onClose,
}: GrahaInspectorProps) {
  const t = UI_TEXT[locale];
  const ex = TERM_EXPLANATIONS[locale];

  if (!selectedGraha) {
    const presetTitle =
      chart.config.presetId === 'jhora_sjc'
        ? t.presetJhora
        : chart.config.presetId === 'classic_ru'
          ? t.presetClassic
          : t.presetCustom;
    const presetDesc =
      chart.config.presetId === 'jhora_sjc'
        ? ex.presetJhora
        : chart.config.presetId === 'classic_ru'
          ? ex.presetClassic
          : ex.presetCustom;

    return (
      <div>
        <div className="panel-title">
          <span>{locale === 'ru' ? 'Инспектор и пояснения' : 'Inspector & Explanations'}</span>
        </div>
        <p style={{ fontSize: 12.6, color: 'var(--muted)', margin: '0 0 10px' }}>
          {t.inspectorEmpty}
        </p>

        <div className="panel-title" style={{ marginTop: 12 }}>
          <span>{locale === 'ru' ? 'Функционально для Лагны' : 'Functional Nature for Lagna'}</span>
        </div>
        <div className="inspector-kv tabular">
          <span style={{ color: 'var(--muted)' }}>{t.badgeYogakaraka}</span>
          <strong>
            {chart.functionalNature.yogakarakas.length > 0
              ? chart.functionalNature.yogakarakas
                  .map((g) => formatGrahaName(g, locale, terminology))
                  .join(', ')
              : locale === 'ru'
                ? 'Нет'
                : 'None'}
          </strong>
          <span style={{ color: 'var(--muted)' }}>
            {locale === 'ru' ? 'Мараки (2, 7)' : 'Marakas (2, 7)'}
          </span>
          <span>
            {chart.functionalNature.marakas
              .map((g) => formatGrahaName(g, locale, terminology))
              .join(', ')}
          </span>
          <span style={{ color: 'var(--muted)' }}>
            {locale === 'ru'
              ? `Бадхакеша (${chart.functionalNature.badhakaHouse}-й дом)`
              : `Badhakesha (House ${chart.functionalNature.badhakaHouse})`}
          </span>
          <span>
            {formatGrahaName(chart.functionalNature.badhakesha, locale, terminology)}
          </span>
          {chart.panchanga.gulika && (
            <>
              <span style={{ color: 'var(--muted)' }}>
                {locale === 'ru' ? 'Гулика (Gk)' : 'Gulika (Gk)'}
              </span>
              <span>
                {formatRashiName(chart.panchanga.gulika.signIndex, locale, terminology)}{' '}
                {formatDms(chart.panchanga.gulika.degreeInSign)}
              </span>
            </>
          )}
          {chart.panchanga.mandi && (
            <>
              <span style={{ color: 'var(--muted)' }}>
                {locale === 'ru' ? 'Манди (Md)' : 'Mandi (Md)'}
              </span>
              <span>
                {formatRashiName(chart.panchanga.mandi.signIndex, locale, terminology)}{' '}
                {formatDms(chart.panchanga.mandi.degreeInSign)}
              </span>
            </>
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
          <span>{presetTitle}</span>
          <InfoPopover
            title={presetTitle}
            ariaLabel={locale === 'ru' ? 'Подробнее о пресете расчёта' : 'Calculation preset details'}
            align="right"
            width={290}
          >
            <p>{presetDesc}</p>
          </InfoPopover>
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
  const houseUnit = locale === 'ru' ? 'д' : 'H';
  const nakRefSub =
    g.nakshatra.iast !== g.nakshatra[locale]
      ? `${g.nakshatra.iast} · ${g.nakshatra.devanagari}`
      : g.nakshatra.devanagari;

  const xrayItems = [
    {
      id: 'D-1',
      label: locale === 'ru' ? 'D-1 Раши' : 'D-1 Rashi',
      house: `${g.wholeSignHouse}${houseUnit}`,
      sign: formatRashiName(g.signIndex, locale, terminology),
      tag: d1DigTag,
    },
    {
      id: 'CHANDRA',
      label: locale === 'ru' ? 'От Луны ☾' : 'From Moon ☾',
      house: `${moonHouse}${houseUnit}`,
      sign: formatRashiName(g.signIndex, locale, terminology),
      tag: null,
    },
    {
      id: 'D-9',
      label: locale === 'ru' ? 'D-9 Навамша' : 'D-9 Navamsha',
      house: `${d9House}${houseUnit}`,
      sign: formatRashiName(d9Sign, locale, terminology),
      tag: g.isVargottama
        ? { text: locale === 'ru' ? 'варготт. ▫' : 'vargott. ▫', tone: 'benefic' }
        : d9DigTag,
    },
    {
      id: fourthVargaId,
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
            <strong>{formatGrahaName(selectedGraha, locale, terminology)}</strong>
            <span className="inspector-code-pill">{formatGrahaShort(selectedGraha)}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--muted)' }}>
              {locale === 'ru' ? 'Досье грахи' : 'Graha Dossier'}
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

      {/* Clickable status badges with ⓘ popovers instead of bulky explanation walls */}
      <div style={{ marginBottom: 8, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {isYogakaraka && <span className="badge benefic">{t.badgeYogakaraka}</span>}
        {isBadhakesha && <span className="badge warn">{t.badgeBadhakesha}</span>}
        {isMaraka && <span className="badge">{t.badgeMaraka}</span>}
        {g.isRetrograde && selectedGraha !== 'Rahu' && selectedGraha !== 'Ketu' && (
          <span className="badge">{formatRetroInspectorBadge(locale, retroStyle)}</span>
        )}
        {g.isVargottama && (
          <InfoPopover
            title={t.badgeVargottama}
            ariaLabel={t.badgeVargottama}
            triggerText={t.badgeVargottama}
            triggerClassName="info-pill-btn benefic"
            align="right"
            width={280}
          >
            <p>{ex.vargottama}</p>
          </InfoPopover>
        )}
        {g.isStationary && (
          <InfoPopover
            title={t.badgeStationary}
            ariaLabel={t.badgeStationary}
            triggerText={t.badgeStationary}
            triggerClassName="info-pill-btn warn"
            align="right"
            width={280}
          >
            <p>{ex.stationary}</p>
          </InfoPopover>
        )}
        {g.isCombust && (
          <InfoPopover
            title={t.badgeCombust}
            ariaLabel={t.badgeCombust}
            triggerText={t.badgeCombust}
            triggerClassName="info-pill-btn malefic"
            align="right"
            width={280}
          >
            <p>{ex.combust}</p>
          </InfoPopover>
        )}
        {g.isGandanta && (
          <InfoPopover
            title={t.badgeGandanta}
            ariaLabel={t.badgeGandanta}
            triggerText={t.badgeGandanta}
            triggerClassName="info-pill-btn malefic"
            align="right"
            width={280}
          >
            <p>{ex.gandanta}</p>
          </InfoPopover>
        )}
      </div>

      {/* Cross-layer X-ray strip: D-1 -> Moon -> D-9 -> 4th lens */}
      <div className="xray-grid" aria-label={locale === 'ru' ? 'Срез грахи по слоям' : 'Graha across layers'}>
        {xrayItems.map((it) => (
          <div key={it.id} className="xray-cell">
            <div className="xray-head">
              <span className="xray-label">{it.label}</span>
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
        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Знак D-1' : 'D-1 Sign'}</span>
        <span className="inspector-val-stack">
          <strong>
            {formatRashiName(g.signIndex, locale, terminology)} {formatDms(g.degreeInSign)}
          </strong>
          <span className="inspector-ref-sub">
            {formatRashiReferenceSub(g.signIndex, locale, terminology)}
          </span>
        </span>

        <span style={{ color: 'var(--muted)' }}>
          {locale === 'ru' ? 'Дом Раши / Чалит' : 'Rashi / Chalit'}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, justifyContent: 'flex-end' }}>
          <span>
            {g.wholeSignHouse} / {chalitHouse}
            {chalitHouse !== g.wholeSignHouse ? ' *' : ''}
          </span>
          {chalitHouse !== g.wholeSignHouse && (
            <InfoPopover
              title={t.layerChalit}
              ariaLabel={t.layerChalit}
              align="right"
              width={280}
            >
              <p>{ex.chalitShift}</p>
            </InfoPopover>
          )}
        </span>

        <span style={{ color: 'var(--muted)' }}>
          {locale === 'ru' ? 'Диспозитор' : 'Dispositor'}
        </span>
        <span>{formatGrahaName(dispositor, locale, terminology)}</span>

        <span style={{ color: 'var(--muted)' }}>
          {locale === 'ru' ? 'Достоинство' : 'Dignity'}
        </span>
        <span className="inspector-val-stack">
          <span>{formatDignity(g.dignity, locale, terminology)}</span>
          <span className="inspector-ref-sub">
            {formatDignityReferenceSub(g.dignity, locale, terminology)}
          </span>
        </span>

        {relationToDispositor && (
          <>
            <span style={{ color: 'var(--muted)' }}>
              {locale === 'ru' ? 'Панчадха к диспозитору' : 'Panchadha to Lord'}
            </span>
            <span className="inspector-val-stack">
              <span>{formatPanchadha(relationToDispositor, locale, terminology)}</span>
              <span className="inspector-ref-sub">
                {formatPanchadhaReferenceSub(relationToDispositor, locale, terminology)}
              </span>
            </span>
          </>
        )}

        <span style={{ color: 'var(--muted)' }}>{t.nakshatra}</span>
        <span className="inspector-val-stack">
          <span>
            {g.nakshatra[locale]} ({t.padaShort}
            {g.pada})
          </span>
          <span className="inspector-ref-sub">{nakRefSub}</span>
        </span>

        <span style={{ color: 'var(--muted)' }}>
          {locale === 'ru' ? 'Управитель накшатры' : 'Nakshatra Lord'}
        </span>
        <span>{formatGrahaName(g.nakshatra.lord, locale, terminology)}</span>

        {ruledHouses.length > 0 && (
          <>
            <span style={{ color: 'var(--muted)' }}>
              {locale === 'ru' ? 'Управляет домами' : 'Rules Houses'}
            </span>
            <span>{ruledHouses.join(', ')}</span>
          </>
        )}

        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Скорость' : 'Speed'}</span>
        <span>
          {g.speedLon.toFixed(3)}
          {t.degPerDay}
        </span>
      </div>
    </div>
  );
}
