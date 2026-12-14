import {
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
  SHODASHAVARGAS,
  type TransitResult,
} from '@jyotish/core';
import type { ChartYogaReport, DetectedYoga, YogaLens } from '@jyotish/rules';
import { Layers, RotateCcw, X } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  formatRashiName,
  type Locale,
  type RetrogradeStyle,
  TERM_EXPLANATIONS,
  type TerminologyStyle,
  UI_TEXT,
} from '../i18n/terms.ts';
import type { BackupReminderReason } from '../services/backupReminder.ts';
import {
  type ChartSlotsTuple,
  formatOffsetStr,
  formatSlotRefCaption,
  MOBILE_SLOT_ORDER,
  type MobileSection,
  REFINING_VARGAS,
} from '../utils/chartHelpers.ts';
import { ChartLegendPopover } from './ChartLegendPopover.tsx';
import { ChartYogasPopover } from './ChartYogasPopover.tsx';
import { HoverTooltip } from './HoverTooltip.tsx';
import { InfoPopover } from './InfoPopover.tsx';
import { StorageBackupBanner } from './StorageBackupBanner.tsx';
import {
  type ChartLayers,
  type ChartStyle,
  type ChartViewId,
  getChartViewMeta,
  getChartViewShortTab,
  VedicChartSvg,
} from './VedicChartSvg.tsx';

const D9_META = SHODASHAVARGAS.find((v) => v.id === 'D9')!;

interface ChartsStageProps {
  bookmarks: ReactNode;
  mobileSection: MobileSection;
  isMobileViewport: boolean;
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
  transitSky?: TransitResult | null;
  transitLabel?: string;
  transitIsNow?: boolean;
  onShiftTransit?: (unit: 'day' | 'month' | 'year', delta: number) => void;
  onResetTransitNow?: () => void;
  showTransitOverlayHint?: boolean;
  onDismissTransitOverlayHint?: () => void;
  rotatedD1Sign?: RashiIndex | null;
  onRotateD1Sign?: (sign: RashiIndex | null) => void;
  showChartRotationHint?: boolean;
  onDismissChartRotationHint?: () => void;
  showRashiDrishtiHint?: boolean;
  onDismissRashiDrishtiHint?: () => void;
}

export function ChartsStage({
  bookmarks,
  mobileSection,
  isMobileViewport,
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
  transitSky = null,
  transitLabel,
  transitIsNow = true,
  onShiftTransit,
  onResetTransitNow,
  showTransitOverlayHint = false,
  onDismissTransitOverlayHint,
  rotatedD1Sign = null,
  onRotateD1Sign,
  showChartRotationHint = false,
  onDismissChartRotationHint,
  showRashiDrishtiHint = false,
  onDismissRashiDrishtiHint,
}: ChartsStageProps) {
  const t = UI_TEXT[locale];
  const ru = locale === 'ru';
  const rotatedHouseNumber =
    chart && rotatedD1Sign !== null && rotatedD1Sign !== chart.lagna.signIndex
      ? ((rotatedD1Sign - chart.lagna.signIndex + 12) % 12) + 1
      : null;
  const extraOverlayKeys = (
    [
      'transits',
      'charaKarakas',
      'arudhas',
      'rashiDrishti',
      'ashtakavargaSav',
      'moonHouses',
    ] as const
  ).filter((key) => Boolean(layers[key]));
  const activeExtraCount = extraOverlayKeys.length + (rotatedHouseNumber ? 1 : 0);
  const hasActiveExtraOverlay = activeExtraCount > 0;
  const resetExtraOverlays = () => {
    for (const key of extraOverlayKeys) {
      onToggleLayer(key);
    }
    if (rotatedHouseNumber && onRotateD1Sign) {
      onRotateD1Sign(null);
    }
  };

  const renderChartOptions = () => (
    <>
      <optgroup label={t.coreChartsGroup}>
        <option value="D1">D-1 · {locale === 'ru' ? 'Раши' : 'Rashi'}</option>
        <option value="CHANDRA">{t.chandraChartLabel}</option>
        <option value="D9">D-9 · {locale === 'ru' ? D9_META.ru : D9_META.en}</option>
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
      {isMobileViewport && (
        <div className="chart-context">
          {bookmarks}
          <div className="mobile-only-block chart-context-bar">
            <div className="chart-toolbar">
              <span className="tabular chart-meta-inline">
                {formatOffsetStr(utcOffsetMinutes)}
                {displayPlace ? ` · ${displayPlace}` : ''}
              </span>
              {sensitivityBadge}
            </div>
          </div>

          {storageError && (
            <div
              className="notice-warn"
              style={{ borderColor: 'var(--malefic)', color: 'var(--malefic)', margin: '0 0 8px' }}
            >
              {locale === 'ru'
                ? 'Локальная база браузера недоступна — сохранённые карты могут не сохраниться после закрытия вкладки.'
                : 'Local browser storage is unavailable — saved charts may not persist after closing this tab.'}
            </div>
          )}

          {showStorageReminder && (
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
                const showLayersBtn = isMobileViewport || slotIdx === 0;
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
                        {supportsMoonOverlay && !showLayersBtn && (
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
                        {showLayersBtn && (
                          <>
                            <InfoPopover
                              trigger={
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3,
                                  }}
                                >
                                  <Layers size={12.5} />
                                  {ru ? 'Слои' : 'Layers'}
                                  {activeExtraCount >= 2 ? ` · ${activeExtraCount}` : ''}
                                </span>
                              }
                              title={ru ? 'Слои на карте' : 'Chart layers'}
                              ariaLabel={ru ? 'Переключить слои карты' : 'Toggle chart layers'}
                              align="left"
                              width={264}
                              triggerClassName={`chart-layers-btn ${hasActiveExtraOverlay ? 'active' : ''}`}
                            >
                              <div className="chart-layers-list">
                                {(
                                  [
                                    ['transits', ru ? 'Транзиты (Гочара)' : 'Transits (Gochara)'],
                                    [
                                      'charaKarakas',
                                      ru ? 'Чара-караки (AK…DK)' : 'Chara karakas (AK…DK)',
                                    ],
                                    [
                                      'arudhas',
                                      ru ? 'Арудхи (AL / UL / A2–A11)' : 'Arudha padas (AL / UL)',
                                    ],
                                    [
                                      'rashiDrishti',
                                      ru
                                        ? 'Раши-дришти (аспекты знаков)'
                                        : 'Rashi Drishti (sign aspects)',
                                    ],
                                    [
                                      'ashtakavargaSav',
                                      ru ? 'Аштакаварга (SAV / BAV)' : 'Ashtakavarga (SAV / BAV)',
                                    ],
                                    [
                                      'moonHouses',
                                      ru ? 'Дома от Луны (☾)' : 'Houses from Moon (☾)',
                                    ],
                                    ['degrees', t.layerDegrees],
                                    ['statuses', t.layerStatuses],
                                    ['chalitShift', ru ? 'Сдвиг Чалит (*)' : 'Chalit shift (*)'],
                                    [
                                      'upagrahas',
                                      ru ? 'Гулика/Манди (Gk/Md)' : 'Gulika/Mandi (Gk/Md)',
                                    ],
                                    ['yogaMarkers', ru ? 'Метки йог (✦)' : 'Yoga markers (✦)'],
                                  ] as const
                                ).map(([key, label]) => (
                                  <label key={key} className="chart-layers-item">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(layers[key])}
                                      onChange={() => onToggleLayer(key)}
                                    />
                                    <span>{label}</span>
                                  </label>
                                ))}
                              </div>
                              {activeExtraCount >= 2 && (
                                <div className="chart-layers-reset-row">
                                  <span>
                                    {ru
                                      ? `Активно доп. слоёв: ${activeExtraCount}`
                                      : `Active overlays: ${activeExtraCount}`}
                                  </span>
                                  <button
                                    type="button"
                                    className="field-micro-action"
                                    onClick={resetExtraOverlays}
                                  >
                                    {ru ? 'Сбросить слои' : 'Reset overlays'}
                                  </button>
                                </div>
                              )}
                              {onRotateD1Sign && chart && (
                                <div className="chart-rotate-picker">
                                  <div className="chart-rotate-picker-head">
                                    <span>
                                      {ru
                                        ? 'Повернуть D-1 от дома (Бхават-бхавам)'
                                        : 'Rotate D-1 from house (Bhavat Bhavam)'}
                                    </span>
                                    {rotatedHouseNumber && (
                                      <button
                                        type="button"
                                        className="field-micro-action"
                                        onClick={() => onRotateD1Sign(null)}
                                      >
                                        {ru ? 'Сбросить' : 'Reset'}
                                      </button>
                                    )}
                                  </div>
                                  {!rotatedHouseNumber &&
                                    showChartRotationHint &&
                                    onDismissChartRotationHint && (
                                      <div className="pos-hint" style={{ marginBottom: 6 }}>
                                        <span>
                                          {ru
                                            ? 'Нажмите номер дома, чтобы повернуть D-1 (Бхават-бхавам); вернуть Лагну можно кнопкой «1» или «Сбросить».'
                                            : 'Pick a house number to rotate D-1 (Bhavat Bhavam); restore the Lagna with “1” or “Reset”.'}
                                        </span>
                                        <button type="button" onClick={onDismissChartRotationHint}>
                                          {ru ? 'Понятно' : 'Got it'}
                                        </button>
                                      </div>
                                    )}
                                  <div className="chart-rotate-grid">
                                    {([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const).map(
                                      (houseNum) => {
                                        const sign = ((chart.lagna.signIndex + houseNum - 1) %
                                          12) as RashiIndex;
                                        const isCurrent =
                                          (houseNum === 1 && rotatedHouseNumber === null) ||
                                          rotatedHouseNumber === houseNum;
                                        const houseLabel = `${houseNum} · ${formatRashiName(sign, locale, terminology)}`;
                                        return (
                                          <button
                                            key={houseNum}
                                            type="button"
                                            className={`chart-rotate-btn ${isCurrent ? 'active' : ''}`}
                                            aria-pressed={isCurrent}
                                            aria-label={
                                              ru
                                                ? `Повернуть D-1 от ${houseNum}-го дома · ${formatRashiName(sign, locale, terminology)}`
                                                : `Rotate D-1 from house ${houseNum} · ${formatRashiName(sign, locale, terminology)}`
                                            }
                                            title={houseLabel}
                                            onClick={() =>
                                              onRotateD1Sign(houseNum === 1 ? null : sign)
                                            }
                                          >
                                            {houseNum}
                                          </button>
                                        );
                                      },
                                    )}
                                  </div>
                                </div>
                              )}
                            </InfoPopover>
                            <ChartLegendPopover
                              locale={locale}
                              ketuAspects={chart.config.ketuAspects !== false}
                              retroStyle={retroStyle}
                              align="left"
                              triggerClassName="chart-legend-btn"
                            />
                          </>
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
                      <span
                        className="tabular chart-slot-ref"
                        title={formatSlotRefCaption(chart, viewId, locale, terminology)}
                      >
                        {formatSlotRefCaption(chart, viewId, locale, terminology, true)}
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
                        transitSky={
                          layers.transits && (viewId === 'D1' || viewId === 'CHANDRA')
                            ? transitSky
                            : null
                        }
                        {...(viewId === 'D1' && onRotateD1Sign
                          ? { rotatedLagnaSign: rotatedD1Sign, onRotateToSign: onRotateD1Sign }
                          : {})}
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

            {rotatedHouseNumber !== null && rotatedD1Sign !== null && onRotateD1Sign && (
              <div className="chart-rotation-bar-wrap">
                {showChartRotationHint && onDismissChartRotationHint && (
                  <div className="pos-hint" style={{ marginBottom: 6 }}>
                    <span>
                      {ru
                        ? 'Поворот карты (Бхават-бхавам): выбранный дом стал 1-м в D-1. Нажимайте на любой номер знака на карте, чтобы переключить точку отсчёта.'
                        : 'Chart rotation (Bhavat Bhavam): selected house is now the 1st in D-1. Click any sign number on the chart to rotate.'}
                    </span>
                    <button type="button" onClick={onDismissChartRotationHint}>
                      {ru ? 'Понятно' : 'Got it'}
                    </button>
                  </div>
                )}
                <div className="chart-rotation-bar">
                  <span>
                    <RotateCcw size={12} />{' '}
                    <strong>
                      {ru
                        ? `D-1 повёрнута от ${rotatedHouseNumber}-го дома (${formatRashiName(rotatedD1Sign, locale, terminology)})`
                        : `D-1 rotated from house ${rotatedHouseNumber} (${formatRashiName(rotatedD1Sign, locale, terminology)})`}
                    </strong>
                  </span>
                  <button type="button" className="btn" onClick={() => onRotateD1Sign(null)}>
                    {ru ? 'Вернуть Лагну' : 'Restore Lagna'} <X size={11} />
                  </button>
                </div>
              </div>
            )}

            {layers.rashiDrishti && showRashiDrishtiHint && onDismissRashiDrishtiHint && (
              <div className="pos-hint" style={{ marginTop: 6 }}>
                <span>
                  {ru
                    ? 'Включены Раши-дришти (аспекты знаков Джаймини): при клике на планету подсвечиваются знаковые аспекты (RD↗) вместо Граха-дришти. Полная легенда — в ⓘ у названия карты.'
                    : 'Rashi Drishti (Jaimini sign aspects) enabled: clicking a planet highlights sign aspects (RD↗) instead of Graha Drishti. Full legend is under ⓘ by the chart title.'}
                </span>
                <button type="button" onClick={onDismissRashiDrishtiHint}>
                  {ru ? 'Понятно' : 'Got it'}
                </button>
              </div>
            )}

            {layers.transits && onShiftTransit && onResetTransitNow && (
              <div className="transit-scrubber-wrap">
                {showTransitOverlayHint && onDismissTransitOverlayHint && (
                  <div className="pos-hint" style={{ marginBottom: 6 }}>
                    <span>
                      {ru
                        ? 'Пунктирные голубые метки на D-1 и Чандре — транзитные планеты (Гочара) на дату события. Полная легенда — в ⓘ.'
                        : 'Dashed blue tags on D-1 and Chandra show transiting planets (Gochara) for the event date. Full legend in ⓘ.'}
                    </span>
                    <button type="button" onClick={onDismissTransitOverlayHint}>
                      {ru ? 'Понятно' : 'Got it'}
                    </button>
                  </div>
                )}
                <div
                  className="transit-scrubber tabular"
                  role="group"
                  aria-label={ru ? 'Шаг даты транзитов' : 'Transit date step'}
                >
                  <span className="transit-scrubber-label">
                    <strong>{ru ? 'Гочара' : 'Gochara'}</strong>
                    {transitLabel && <> · {transitLabel}</>}
                  </span>
                  <div className="transit-scrubber-btns">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => onShiftTransit('year', -1)}
                    >
                      {ru ? '−1г' : '−1y'}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => onShiftTransit('month', -1)}
                    >
                      {ru ? '−1м' : '−1m'}
                    </button>
                    <button type="button" className="btn" onClick={() => onShiftTransit('day', -1)}>
                      {ru ? '−1д' : '−1d'}
                    </button>
                    <button
                      type="button"
                      className={`btn ${transitIsNow ? 'btn-active' : ''}`}
                      aria-pressed={transitIsNow}
                      onClick={onResetTransitNow}
                    >
                      {ru ? 'Сейчас' : 'Now'}
                    </button>
                    <button type="button" className="btn" onClick={() => onShiftTransit('day', 1)}>
                      {ru ? '+1д' : '+1d'}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => onShiftTransit('month', 1)}
                    >
                      {ru ? '+1м' : '+1m'}
                    </button>
                    <button type="button" className="btn" onClick={() => onShiftTransit('year', 1)}>
                      {ru ? '+1г' : '+1y'}
                    </button>
                  </div>
                  <button
                    type="button"
                    className="btn transit-scrubber-close"
                    aria-label={ru ? 'Скрыть слой транзитов' : 'Hide transit layer'}
                    title={ru ? 'Скрыть слой транзитов' : 'Hide transit layer'}
                    onClick={() => onToggleLayer('transits')}
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
