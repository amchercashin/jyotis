import type { ReactNode } from 'react';
import {
  SHODASHAVARGAS,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
} from '@jyotish/core';
import type { ChartYogaReport, DetectedYoga, YogaLens } from '@jyotish/rules';
import { X } from 'lucide-react';
import {
  TERM_EXPLANATIONS,
  UI_TEXT,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import type { BackupReminderReason } from '../services/backupReminder.ts';
import {
  MOBILE_SLOT_ORDER,
  REFINING_VARGAS,
  formatOffsetStr,
  formatSlotRefCaption,
  type ChartSlotsTuple,
  type MobileSection,
} from '../utils/chartHelpers.ts';
import { ChartLegendPopover } from './ChartLegendPopover.tsx';
import { ChartYogasPopover } from './ChartYogasPopover.tsx';
import { HoverTooltip } from './HoverTooltip.tsx';
import { StorageBackupBanner } from './StorageBackupBanner.tsx';
import {
  VedicChartSvg,
  getChartViewMeta,
  getChartViewShortTab,
  type ChartLayers,
  type ChartStyle,
  type ChartViewId,
} from './VedicChartSvg.tsx';

const D9_META = SHODASHAVARGAS.find((v) => v.id === 'D9')!;

interface ChartsStageProps {
  bookmarks: ReactNode;
  mobileSection: MobileSection;
  isMobileViewport: boolean;
  displayChartTitle: string;
  birthDate: string;
  birthTime: string;
  utcOffsetMinutes: number;
  displayPlace: string;
  sensitivityBadge: ReactNode;
  storageError: string | null;
  showStorageReminder: boolean;
  reminderReason: BackupReminderReason;
  ownCount: number;
  unbackedCount: number;
  canShowInstallGuide: boolean;
  onDownloadBackup: () => void;
  onOpenInstall: () => void;
  onSnoozeReminder: () => void;
  chart: FullChartResult | undefined;
  chartSlots: ChartSlotsTuple;
  onChangeChartSlot: (idx: 0 | 1 | 2 | 3, view: ChartViewId) => void;
  mobileSlotIdx: 0 | 1 | 2 | 3;
  onChangeMobileSlotIdx: (idx: 0 | 1 | 2 | 3) => void;
  chartStyle: ChartStyle;
  retroStyle: RetrogradeStyle;
  layers: ChartLayers;
  onToggleLayer: (key: keyof ChartLayers) => void;
  locale: Locale;
  terminology: TerminologyStyle;
  selectedGraha: CelestialBody | null;
  onSelectGraha: (body: CelestialBody | null) => void;
  compactCharts: boolean;
  yogaReport: ChartYogaReport | null;
  activeYoga: DetectedYoga | null;
  pinnedYoga: DetectedYoga | null;
  yogaCountByLensSign: Record<YogaLens, Map<RashiIndex, number>>;
  onHoverYoga: (y: DetectedYoga | null) => void;
  onPinYoga: (y: DetectedYoga | null) => void;
  onOpenAllYogas: (lens: YogaLens) => void;
}

export function ChartsStage({
  bookmarks,
  mobileSection,
  isMobileViewport,
  displayChartTitle,
  birthDate,
  birthTime,
  utcOffsetMinutes,
  displayPlace,
  sensitivityBadge,
  storageError,
  showStorageReminder,
  reminderReason,
  ownCount,
  unbackedCount,
  canShowInstallGuide,
  onDownloadBackup,
  onOpenInstall,
  onSnoozeReminder,
  chart,
  chartSlots,
  onChangeChartSlot,
  mobileSlotIdx,
  onChangeMobileSlotIdx,
  chartStyle,
  retroStyle,
  layers,
  onToggleLayer,
  locale,
  terminology,
  selectedGraha,
  onSelectGraha,
  compactCharts,
  yogaReport,
  activeYoga,
  pinnedYoga,
  yogaCountByLensSign,
  onHoverYoga,
  onPinYoga,
  onOpenAllYogas,
}: ChartsStageProps) {
  const t = UI_TEXT[locale];

  const renderChartOptions = () => (
    <>
      <optgroup label={t.coreChartsGroup}>
        <option value="D1">
          D-1 · {locale === 'ru' ? 'Раши' : 'Rashi'}
        </option>
        <option value="CHANDRA">{t.chandraChartLabel}</option>
        <option value="D9">
          D-9 · {locale === 'ru' ? D9_META.ru : D9_META.en}
        </option>
        <option value="CHALIT">{t.chalitChartLabel}</option>
        <option value="SURYA">{t.suryaChartLabel}</option>
      </optgroup>
      <optgroup label={t.vargaChartsGroup}>
        {REFINING_VARGAS.map((v) => (
          <option key={v.id} value={v.id} title={locale === 'ru' ? v.domainRu : v.domainEn}>
            D-{v.division} · {v[locale]}
          </option>
        ))}
      </optgroup>
    </>
  );

  return (
    <section className={`charts-stage ${mobileSection !== 'charts' ? 'mobile-hide' : ''}`}>
      {isMobileViewport && bookmarks}
      {/* Mobile-only compact chart title & sensitivity bar */}
      <div className="panel mobile-only-block" style={{ marginBottom: 8, padding: '8px 10px' }}>
        <div className="chart-toolbar" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <strong style={{ fontSize: 14.2 }}>{displayChartTitle}</strong>
            <span className="tabular chart-meta-inline">
              {birthDate} {birthTime} ({formatOffsetStr(utcOffsetMinutes)})
              {displayPlace ? ` · ${displayPlace}` : ''}
            </span>
          </div>
          {sensitivityBadge}
        </div>
      </div>

      {isMobileViewport && storageError && (
        <div
          className="notice-warn"
          style={{ borderColor: 'var(--malefic)', color: 'var(--malefic)', margin: '0 0 8px' }}
        >
          {locale === 'ru'
            ? 'Локальная база браузера недоступна — сохранённые карты могут не сохраниться после закрытия вкладки.'
            : 'Local browser storage is unavailable — saved charts may not persist after closing this tab.'}
        </div>
      )}

      {isMobileViewport && showStorageReminder && (
        <div style={{ marginBottom: 8 }}>
          <StorageBackupBanner
            reason={reminderReason}
            ownCount={ownCount}
            unbackedCount={unbackedCount}
            canShowInstallGuide={canShowInstallGuide}
            locale={locale}
            onDownloadBackup={onDownloadBackup}
            onOpenInstall={onOpenInstall}
            onSnooze={onSnoozeReminder}
          />
        </div>
      )}

      <div className="panel charts-panel">
        {chart && (
          <>
            {/* MOBILE 1-TAP CHART SWITCHER: Triad (D-1 | Moon | D-9) + 4th lens */}
            <div className="mobile-chart-tabs" role="tablist" aria-label={t.chartsTab}>
              {MOBILE_SLOT_ORDER.map((slotIdx) => {
                const viewId = chartSlots[slotIdx];
                const active = mobileSlotIdx === slotIdx;
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`mobile-chart-tab ${active ? 'active' : ''}`}
                    onClick={() => onChangeMobileSlotIdx(slotIdx)}
                  >
                    {getChartViewShortTab(viewId, locale)}
                  </button>
                );
              })}
            </div>

            <div className="charts-pair grid-2x2">
              {(isMobileViewport ? [mobileSlotIdx] : ([0, 1, 2, 3] as const)).map((slotIdx) => {
                const viewId = chartSlots[slotIdx];
                const meta = getChartViewMeta(viewId, locale);
                const supportsMoonOverlay = viewId === 'D1' || viewId === 'CHALIT';
                const isYogaLens = viewId === 'D1' || viewId === 'CHANDRA' || viewId === 'D9';
                const slotYogas = isYogaLens && yogaReport ? yogaReport.byLens[viewId] : [];
                const slotMajorCount = slotYogas.filter((y) => y.category !== 'sambandha').length;
                const slotActiveYoga = activeYoga && activeYoga.lens === viewId ? activeYoga : null;
                return (
                  <div key={slotIdx} className="chart-card">
                    <div className="chart-card-head">
                      <div className="chart-card-head-left">
                        <select
                          className="select chart-slot-select"
                          value={viewId}
                          onChange={(e) =>
                            onChangeChartSlot(slotIdx, e.target.value as ChartViewId)
                          }
                          aria-label={`${locale === 'ru' ? 'Карта в окне' : 'Chart slot'} ${slotIdx + 1}`}
                          title={`${meta[locale]} · ${locale === 'ru' ? meta.domainRu : meta.domainEn}`}
                        >
                          {renderChartOptions()}
                        </select>
                        {supportsMoonOverlay && (
                          <HoverTooltip
                            title={t.layerMoonHouses}
                            content={TERM_EXPLANATIONS[locale].moonOverlay}
                            width={256}
                          >
                            <button
                              type="button"
                              className={`chart-moon-btn ${layers.moonHouses ? 'active' : ''}`}
                              onClick={() => onToggleLayer('moonHouses')}
                              aria-label={t.layerMoonHouses}
                              aria-pressed={layers.moonHouses}
                            >
                              ☾
                            </button>
                          </HoverTooltip>
                        )}
                        {(isMobileViewport || slotIdx === 0) && (
                          <ChartLegendPopover
                            locale={locale}
                            ketuAspects={chart.config.ketuAspects !== false}
                            retroStyle={retroStyle}
                            align="left"
                            triggerClassName="chart-legend-btn"
                          />
                        )}
                        {isYogaLens && slotYogas.length > 0 && (
                          <ChartYogasPopover
                            chartLabel={getChartViewShortTab(viewId, locale)}
                            yogas={slotYogas}
                            majorCount={slotMajorCount}
                            pinnedYogaId={pinnedYoga?.id ?? null}
                            hasActiveYoga={Boolean(slotActiveYoga)}
                            locale={locale}
                            onHoverYoga={onHoverYoga}
                            onPinYoga={onPinYoga}
                            onOpenAll={() => onOpenAllYogas(viewId)}
                          />
                        )}
                      </div>
                      <span className="tabular chart-slot-ref" title={formatSlotRefCaption(chart, viewId, locale, terminology)}>
                        {formatSlotRefCaption(chart, viewId, locale, terminology)}
                      </span>
                    </div>
                    <div className="chart-svg-wrap">
                      <VedicChartSvg
                        chart={chart}
                        varga={viewId}
                        style={chartStyle}
                        retroStyle={retroStyle}
                        layers={layers}
                        locale={locale}
                        terminology={terminology}
                        selectedGraha={selectedGraha}
                        onSelectGraha={onSelectGraha}
                        compact={compactCharts}
                        highlightedYoga={slotActiveYoga}
                        {...(isYogaLens ? { yogaCountBySign: yogaCountByLensSign[viewId] } : {})}
                      />
                      {slotActiveYoga && (
                        <div className={`chart-active-yoga-bar tone-${slotActiveYoga.tone}`}>
                          <span className="chart-active-yoga-text">
                            ✦ {locale === 'ru' ? slotActiveYoga.nameRu : slotActiveYoga.nameEn}
                          </span>
                          {pinnedYoga?.id === slotActiveYoga.id && (
                            <button
                              type="button"
                              className="chart-active-yoga-clear"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPinYoga(null);
                              }}
                              aria-label={t.close}
                            >
                              <X size={11} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
