import {
  RASHIS,
  SEVEN_GRAHAS,
  formatDms,
  type CelestialBody,
  type FullChartResult,
  type SevenGraha,
} from '@jyotish/core';
import { X } from 'lucide-react';
import {
  TERM_EXPLANATIONS,
  UI_TEXT,
  formatDignity,
  formatGrahaName,
  formatPanchadha,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { InfoPopover } from './InfoPopover.tsx';

interface GrahaInspectorProps {
  chart: FullChartResult;
  selectedGraha: CelestialBody | null;
  locale: Locale;
  terminology: TerminologyStyle;
  onClose?: () => void;
}

export function GrahaInspector({
  chart,
  selectedGraha,
  locale,
  terminology,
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
                {locale === 'ru' ? 'Гулика (Гк)' : 'Gulika (Gk)'}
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
                {locale === 'ru' ? 'Манди (Мд)' : 'Mandi (Md)'}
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

  return (
    <div className="tabular">
      <div className="panel-title">
        <span>{formatGrahaName(selectedGraha, locale, terminology)}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 500, textTransform: 'none' }}>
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

      {/* Clickable status badges with ⓘ popovers instead of bulky explanation walls */}
      <div style={{ marginBottom: 8, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {isYogakaraka && <span className="badge benefic">{t.badgeYogakaraka}</span>}
        {isBadhakesha && <span className="badge warn">{t.badgeBadhakesha}</span>}
        {isMaraka && <span className="badge">{t.badgeMaraka}</span>}
        {g.isRetrograde && selectedGraha !== 'Rahu' && selectedGraha !== 'Ketu' && (
          <span className="badge">{t.badgeRetro}</span>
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

      <div className="inspector-kv" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Знак D-1' : 'D-1 Sign'}</span>
        <strong>
          {formatRashiName(g.signIndex, locale, terminology)} {formatDms(g.degreeInSign)}
        </strong>

        <span style={{ color: 'var(--muted)' }}>
          {locale === 'ru' ? 'Дом Раши / Чалит' : 'Rashi / Chalit'}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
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
        <span>{formatDignity(g.dignity, locale)}</span>

        {relationToDispositor && (
          <>
            <span style={{ color: 'var(--muted)' }}>
              {locale === 'ru' ? 'Панчадха к диспозитору' : 'Panchadha to Lord'}
            </span>
            <span>{formatPanchadha(relationToDispositor, locale)}</span>
          </>
        )}

        <span style={{ color: 'var(--muted)' }}>{t.nakshatra}</span>
        <span>
          {g.nakshatra[locale]} ({t.padaShort}
          {g.pada})
        </span>

        <span style={{ color: 'var(--muted)' }}>
          {locale === 'ru' ? 'Управитель накшатры' : 'Nakshatra Lord'}
        </span>
        <span>{formatGrahaName(g.nakshatra.lord, locale, terminology)}</span>

        <span style={{ color: 'var(--muted)' }}>D-9 / D-10</span>
        <span>
          {formatRashiName(chart.vargas.D9.grahas[selectedGraha].signIndex, locale, terminology)} ·{' '}
          {formatRashiName(chart.vargas.D10.grahas[selectedGraha].signIndex, locale, terminology)}
        </span>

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
