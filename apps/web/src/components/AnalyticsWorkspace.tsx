import { Suspense, lazy, type ReactNode } from 'react';
import {
  ALL_GRAHAS,
  formatDms,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
} from '@jyotish/core';
import type { PediaRoute } from '@jyotish/knowledge/routing';
import type { ChartYogaReport, DetectedYoga, YogaLens } from '@jyotish/rules';
import { Save } from 'lucide-react';
import {
  UI_TEXT,
  formatAyanamshaName,
  formatDignity,
  formatGrahaName,
  formatRashiName,
  formatRetroTableBadge,
  formatVaraCounterpart,
  formatVaraName,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import type { BackupReminderReason } from '../services/backupReminder.ts';
import type { EpheStatusSnapshot } from '../services/computeService.ts';
import type { WorkspaceLayoutInfo } from '../services/layoutMode.ts';
import type { CenterTab, DrawerTab, MobileSection } from '../utils/chartHelpers.ts';
import { ChunkErrorBoundary } from './ChunkErrorBoundary.tsx';
import { GrahaInspector, type InspectorYogaChip } from './GrahaInspector.tsx';
import { InfoPopover } from './InfoPopover.tsx';
import { StorageBackupBanner } from './StorageBackupBanner.tsx';
import { Term } from './Term.tsx';
import type { ChartViewId } from './VedicChartSvg.tsx';
import { YogasPanel } from './YogasPanel.tsx';

const DashaTree = lazy(() =>
  import('./DashaTree.tsx').then((m) => ({ default: m.DashaTree })),
);

interface AnalyticsWorkspaceProps {
  layout: WorkspaceLayoutInfo;
  activeDrawer: DrawerTab;
  effectiveDrawerPinned: boolean;
  onOpenInputDrawer: () => void;
  displayChartTitle: string;
  birthDate: string;
  birthTime: string;
  birthYear: number;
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
  calcError?: string;
  epheStatus: EpheStatusSnapshot;
  chart: FullChartResult | undefined;
  locale: Locale;
  terminology: TerminologyStyle;
  retroStyle: RetrogradeStyle;
  anonymize: boolean;
  nowJd: number;
  sunriseStr: string;
  sunsetStr: string;
  mobileSection: MobileSection;
  onChangeMobileSection: (sec: MobileSection) => void;
  centerTab: CenterTab;
  onChangeCenterTab: (tab: CenterTab) => void;
  extraTab: 'panchanga' | 'yogas' | 'notes';
  onChangeExtraTab: (tab: 'panchanga' | 'yogas' | 'notes') => void;
  selectedGraha: CelestialBody | null;
  onSelectGraha: (body: CelestialBody | null) => void;
  activeFourthVarga: ChartViewId;
  selectedGrahaYogaChips: InspectorYogaChip[];
  showChartHighlightHint: boolean;
  onDismissChartHighlightHint: () => void;
  showChalitCusps: boolean;
  onToggleChalitCusps: () => void;
  yogaReport: ChartYogaReport | null;
  pinnedYoga: DetectedYoga | null;
  yogaLensFilter: YogaLens | 'all';
  onChangeYogaLensFilter: (lens: YogaLens | 'all') => void;
  onHoverYoga: (y: DetectedYoga | null) => void;
  onPinYoga: (y: DetectedYoga | null) => void;
  onShowYogaOnChart: (y: DetectedYoga) => void;
  onOpenPedia: (target: string | PediaRoute) => void;
  notes: string;
  onChangeNotes: (v: string) => void;
  onSaveChart: () => void;
  onReloadApp: () => void;
}

export function AnalyticsWorkspace({
  layout,
  activeDrawer,
  effectiveDrawerPinned,
  onOpenInputDrawer,
  displayChartTitle,
  birthDate,
  birthTime,
  birthYear,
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
  calcError,
  epheStatus,
  chart,
  locale,
  terminology,
  retroStyle,
  anonymize,
  nowJd,
  sunriseStr,
  sunsetStr,
  mobileSection,
  onChangeMobileSection,
  centerTab,
  onChangeCenterTab,
  extraTab,
  onChangeExtraTab,
  selectedGraha,
  onSelectGraha,
  activeFourthVarga,
  selectedGrahaYogaChips,
  showChartHighlightHint,
  onDismissChartHighlightHint,
  showChalitCusps,
  onToggleChalitCusps,
  yogaReport,
  pinnedYoga,
  yogaLensFilter,
  onChangeYogaLensFilter,
  onHoverYoga,
  onPinYoga,
  onShowYogaOnChart,
  onOpenPedia,
  notes,
  onChangeNotes,
  onSaveChart,
  onReloadApp,
}: AnalyticsWorkspaceProps) {
  const t = UI_TEXT[locale];
  const isMobileViewport = layout.isMobileViewport;
  const effectivePrimaryTab: Exclude<CenterTab, 'dasha'> =
    centerTab === 'dasha' ? 'table' : centerTab;

  const renderGrahasTableContent = () => {
    if (!chart) return null;
    return (
      <>
        <div className="table-wrap tabular">
          <table className="data-table">
            <thead>
              <tr>
                <th><Term id="concept.graha">{locale === 'ru' ? 'Граха' : 'Graha'}</Term></th>
                <th><Term id="chart.D1">D-1</Term></th>
                <th>{locale === 'ru' ? 'Градусы' : 'Deg'}</th>
                <th><Term id="concept.bhava">{locale === 'ru' ? 'Дом' : 'H'}</Term></th>
                <th><Term id="concept.bhava_chalit">{locale === 'ru' ? 'Чалит' : 'Ch'}</Term></th>
                <th><Term id="chart.D9">D-9</Term></th>
                <th><Term id="chart.D10">D-10</Term></th>
                <th><Term id="concept.nakshatra">{t.nakshatra}</Term></th>
                <th>{locale === 'ru' ? 'Статус' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {ALL_GRAHAS.map((body) => {
                const g = chart.grahas[body];
                const chalitH = chart.chalit.grahaChalitHouse[body];
                const shifted = chalitH !== g.wholeSignHouse;
                const toggleRow = () => onSelectGraha(selectedGraha === body ? null : body);
                return (
                  <tr
                    key={body}
                    tabIndex={0}
                    aria-selected={selectedGraha === body}
                    className={selectedGraha === body ? 'selected' : ''}
                    onClick={toggleRow}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleRow();
                      }
                    }}
                  >
                    <td style={{ fontWeight: 600 }}>
                      {formatGrahaName(body, locale, terminology)}
                    </td>
                    <td>{formatRashiName(g.signIndex, locale, terminology)}</td>
                    <td>{formatDms(g.degreeInSign)}</td>
                    <td>{g.wholeSignHouse}</td>
                    <td>
                      {chalitH}
                      {shifted && (
                        <span style={{ color: 'var(--warn-ink)', fontWeight: 700 }}>*</span>
                      )}
                    </td>
                    <td>
                      {formatRashiName(chart.vargas.D9.grahas[body].signIndex, locale, terminology)}
                    </td>
                    <td>
                      {formatRashiName(chart.vargas.D10.grahas[body].signIndex, locale, terminology)}
                    </td>
                    <td>
                      {g.nakshatra[locale]} ({g.pada})
                    </td>
                    <td>
                      {g.dignity !== 'neutral' && (
                        <span
                          className={`badge ${
                            g.dignity === 'debilitated' ? 'malefic' : 'benefic'
                          }`}
                        >
                          {formatDignity(g.dignity, locale, terminology)}
                        </span>
                      )}
                      {g.isVargottama && <span className="badge benefic">▫</span>}
                      {g.isRetrograde && body !== 'Rahu' && body !== 'Ketu' && (
                        <span className="badge">{formatRetroTableBadge(retroStyle)}</span>
                      )}
                      {g.isStationary && <span className="badge warn">S</span>}
                      {g.isCombust && <span className="badge malefic">^</span>}
                      {g.isGandanta && (
                        <span className="badge malefic">{t.badgeGandantaShort}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Collapsible Sripati Bhava Chalit Cusps Table */}
        <div style={{ marginTop: 10 }}>
          <button
            type="button"
            className="btn btn-wrap"
            style={{ padding: '4px 9px', fontSize: 11.5 }}
            aria-expanded={showChalitCusps}
            onClick={onToggleChalitCusps}
          >
            {showChalitCusps
              ? locale === 'ru'
                ? '▾ Скрыть куспиды Шрипати (Мадхья / Сандхи)'
                : '▾ Hide Sripati Cusps (Madhya / Sandhi)'
              : locale === 'ru'
                ? '▸ Куспиды Бхава-чалит (Шрипати)'
                : '▸ Sripati Bhava Chalit Cusps'}
          </button>
          {showChalitCusps && (
            <div className="table-wrap tabular" style={{ marginTop: 8 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{locale === 'ru' ? 'Дом' : 'House'}</th>
                    <th><Term id="concept.sandhi">{locale === 'ru' ? 'Начало (Сандхи)' : 'Start (Sandhi)'}</Term></th>
                    <th><Term id="concept.madhya">{locale === 'ru' ? 'Середина (Мадхья)' : 'Midpoint (Madhya)'}</Term></th>
                    <th><Term id="concept.sandhi">{locale === 'ru' ? 'Конец (Сандхи)' : 'End (Sandhi)'}</Term></th>
                    <th>{locale === 'ru' ? 'Ширина' : 'Span'}</th>
                  </tr>
                </thead>
                <tbody>
                  {chart.chalit.houses.map((h) => {
                    const sStart = (Math.floor(h.sandhiStart / 30) % 12) as RashiIndex;
                    const sEnd = (Math.floor(h.sandhiEnd / 30) % 12) as RashiIndex;
                    return (
                      <tr key={h.house} style={{ cursor: 'default' }}>
                        <td>
                          <strong>{h.house}</strong>
                        </td>
                        <td>
                          {formatRashiName(sStart, locale, terminology)}{' '}
                          {formatDms(h.sandhiStart % 30)}
                        </td>
                        <td>
                          {formatRashiName(h.madhyaSign, locale, terminology)}{' '}
                          {formatDms(h.bhavaMadhya % 30)}
                        </td>
                        <td>
                          {formatRashiName(sEnd, locale, terminology)}{' '}
                          {formatDms(h.sandhiEnd % 30)}
                        </td>
                        <td>{h.spanDeg.toFixed(1)}°</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  };

  const renderDashaContent = () => {
    if (!chart) return null;
    return (
      <div className="dasha-tree-wrap">
        <ChunkErrorBoundary locale={locale} onReloadApp={onReloadApp}>
          <Suspense
            fallback={
              <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                {locale === 'ru' ? 'Загрузка Вимшоттари…' : 'Loading Vimshottari…'}
              </p>
            }
          >
            <DashaTree
              vimshottari={chart.vimshottari}
              birthJdUt={chart.jdUt}
              nowJdUt={nowJd}
              locale={locale}
              terminology={terminology}
            />
          </Suspense>
        </ChunkErrorBoundary>
      </div>
    );
  };

  const renderYogasContent = () => {
    if (!yogaReport) return null;
    return (
      <YogasPanel
        report={yogaReport}
        locale={locale}
        activeYogaId={pinnedYoga?.id ?? null}
        lensFilter={yogaLensFilter}
        onChangeLensFilter={onChangeYogaLensFilter}
        onHoverYoga={onHoverYoga}
        onPinYoga={onPinYoga}
        onShowOnChart={onShowYogaOnChart}
        onOpenPedia={onOpenPedia}
      />
    );
  };

  const renderPanchangaContent = () => {
    if (!chart) return null;
    return (
      <div>
        <div className="tabular" style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 8 }}>
          <Term id="concept.ayanamsha">{t.ayanamsha}</Term>: {formatDms(chart.ayanamshaDeg)} (
          {formatAyanamshaName(chart.config.ayanamsha)})
        </div>
        <div className="panchanga-grid tabular">
          <div className="panchanga-cell">
            <div className="panchanga-k">
              <Term id="panchanga.tithi">{t.tithi}</Term>
            </div>
            <div className="panchanga-v">{chart.panchanga.tithi[locale]}</div>
            <div className="panchanga-sub">
              {(chart.panchanga.tithi.remainingFraction * 100).toFixed(0)}%{' '}
              {locale === 'ru' ? 'ост.' : 'left'}
            </div>
          </div>
          <div className="panchanga-cell">
            <div
              className="panchanga-k"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}
            >
              <Term id="panchanga.vara">{t.vara}</Term>
              {chart.panchanga.vara.isBeforeSunrise && (
                <InfoPopover
                  title={locale === 'ru' ? 'Рождение до восхода' : 'Pre-sunrise birth'}
                  ariaLabel={t.preSunriseNote}
                  triggerText={locale === 'ru' ? 'до восхода' : 'pre-sunrise'}
                  triggerClassName="info-pill-btn warn"
                  align="left"
                  width={270}
                >
                  <p>{t.preSunriseNote}</p>
                </InfoPopover>
              )}
            </div>
            <div className="panchanga-v">
              {formatVaraName(chart.panchanga.vara, locale, terminology)}
            </div>
            <div className="panchanga-sub">
              {formatVaraCounterpart(chart.panchanga.vara, locale, terminology)} (
              {formatGrahaName(chart.panchanga.vara.lord, locale, terminology)})
            </div>
          </div>
          <div className="panchanga-cell">
            <div className="panchanga-k">
              <Term id="concept.nakshatra">{t.nakshatra}</Term>
            </div>
            <div className="panchanga-v">
              <Term id={`nakshatra.${chart.panchanga.nakshatra.info.index}`}>
                {chart.panchanga.nakshatra.info[locale]}
              </Term>{' '}
              ({chart.panchanga.nakshatra.pada})
            </div>
            <div className="panchanga-sub">
              {formatGrahaName(chart.panchanga.nakshatra.info.lord, locale, terminology)} ·{' '}
              {(chart.panchanga.nakshatra.remainingFraction * 100).toFixed(0)}%
            </div>
          </div>
          <div className="panchanga-cell">
            <div className="panchanga-k">
              <Term id="panchanga.yoga">{t.yoga}</Term> /{' '}
              <Term id="panchanga.karana">{t.karana}</Term>
            </div>
            <div className="panchanga-v">{chart.panchanga.yoga[locale]}</div>
            <div className="panchanga-sub">{chart.panchanga.karana[locale]}</div>
          </div>
          <div className="panchanga-cell">
            <div
              className="panchanga-k"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}
            >
              <span>{t.sunrise}</span>
              {chart.sunRiseSet.polarCondition !== 'normal' && (
                <InfoPopover
                  title={locale === 'ru' ? 'Полярные сутки' : 'Polar day/night'}
                  ariaLabel={t.polarWarning}
                  triggerText={locale === 'ru' ? 'полярн.' : 'polar'}
                  triggerClassName="info-pill-btn warn"
                  align="right"
                  width={270}
                >
                  <p>{t.polarWarning}</p>
                </InfoPopover>
              )}
            </div>
            <div className="panchanga-v">
              {sunriseStr} / {sunsetStr}
            </div>
            <div className="panchanga-sub">
              {chart.panchanga.isDayBirth
                ? locale === 'ru'
                  ? 'Дневное рождение'
                  : 'Day birth'
                : locale === 'ru'
                  ? 'Ночное рождение'
                  : 'Night birth'}
            </div>
          </div>
        </div>
        {chart.planetaryWars.length > 0 && (
          <div className="notice-warn" style={{ marginTop: 8, marginBottom: 0 }}>
            <strong>
              <Term id="status.graha_yuddha">
                {locale === 'ru'
                  ? 'Граха-юддха (планетная война)'
                  : 'Graha Yuddha (Planetary War)'}
              </Term>
              :
            </strong>{' '}
            {chart.planetaryWars
              .map(
                (w) =>
                  `${formatGrahaName(w.winner, locale, terminology)} ${t.beats} ${formatGrahaName(w.loser, locale, terminology)} (Δ${w.separationDeg.toFixed(2)}°)`,
              )
              .join(' · ')}
          </div>
        )}
      </div>
    );
  };

  const renderNotesContent = () => (
    <div>
      <textarea
        className="textarea"
        aria-label={t.notesTab}
        rows={8}
        disabled={anonymize}
        placeholder={
          locale === 'ru'
            ? 'Рабочие заметки по карте (хранятся только на вашем устройстве в IndexedDB)...'
            : 'Consultation notes (stored locally in IndexedDB)...'
        }
        value={anonymize ? '••••••' : notes}
        onChange={(e) => onChangeNotes(e.target.value)}
      />
      <div style={{ marginTop: 8 }}>
        <button type="button" className="btn btn-primary" onClick={onSaveChart}>
          <Save size={14} /> {t.saveChart}
        </button>
      </div>
    </div>
  );

  const renderInspectorPanel = () => (
    <div className="panel inspector-panel">
      {chart ? (
        <GrahaInspector
          chart={chart}
          selectedGraha={selectedGraha}
          focusVarga={activeFourthVarga}
          locale={locale}
          terminology={terminology}
          retroStyle={retroStyle}
          onSelectGraha={onSelectGraha}
          onClose={() => onSelectGraha(null)}
          grahaYogas={selectedGrahaYogaChips}
          showChartHighlightHint={showChartHighlightHint}
          onDismissChartHighlightHint={onDismissChartHighlightHint}
        />
      ) : (
        <p style={{ color: 'var(--muted)', fontSize: 13 }}>
          {locale === 'ru' ? 'Загрузка эфемерид...' : 'Loading ephemeris...'}
        </p>
      )}
    </div>
  );

  const renderPanchangaNotesPanel = () => (
    <section className="panel extra-panel">
      <div className="chart-toolbar" style={{ marginBottom: 8 }}>
        <div className="chip-group compact-chips">
          <button
            type="button"
            className={`chip ${extraTab === 'panchanga' ? 'active' : ''}`}
            onClick={() => onChangeExtraTab('panchanga')}
          >
            {t.panchangaTab}
          </button>
          <button
            type="button"
            className={`chip ${extraTab === 'yogas' ? 'active' : ''}`}
            onClick={() => onChangeExtraTab('yogas')}
          >
            ✦ {t.yogasTab}
            {yogaReport ? ` (${yogaReport.all.length})` : ''}
          </button>
          <button
            type="button"
            className={`chip ${extraTab === 'notes' ? 'active' : ''}`}
            onClick={() => onChangeExtraTab('notes')}
          >
            {t.notesTab}
            {!anonymize && notes.trim().length > 0 && (
              <span className="chip-note-dot" aria-hidden="true" />
            )}
          </button>
        </div>
        {extraTab === 'yogas' && pinnedYoga && (
          <button
            type="button"
            className="btn"
            style={{ padding: '2px 7px', fontSize: 11.2 }}
            onClick={() => onPinYoga(null)}
          >
            {locale === 'ru' ? 'Сбросить' : 'Clear'}
          </button>
        )}
      </div>
      {extraTab === 'panchanga' && renderPanchangaContent()}
      {extraTab === 'yogas' && renderYogasContent()}
      {extraTab === 'notes' && renderNotesContent()}
    </section>
  );

  const renderDedicatedDashaPanel = () => (
    <section className="panel dasha-panel">
      <div className="panel-title">
        <span>
          {t.dashaTab} {t.dashaLevels}
        </span>
      </div>
      {renderDashaContent()}
    </section>
  );

  return (
    <div className="right-pane">
      <div className="right-pane-header">
        {/* QUIET FRAMELESS 1-LINE STATUS BAR */}
        <div className="right-meta-strip desktop-only">
          {!(activeDrawer === 'input' && effectiveDrawerPinned) ? (
            <button
              type="button"
              className="right-meta-title-btn"
              onClick={onOpenInputDrawer}
              title={locale === 'ru' ? 'Открыть данные рождения' : 'Open birth data'}
            >
              <strong>{displayChartTitle}</strong>
              <span className="tabular right-meta-date">
                {birthDate} {birthTime.slice(0, 5)}
                {displayPlace ? ` · ${displayPlace}` : ''}
              </span>
            </button>
          ) : (
            <span className="right-meta-spacer" />
          )}
          <div style={{ flexShrink: 0 }}>{sensitivityBadge}</div>
        </div>

        {!isMobileViewport && storageError && (
          <div
            className="notice-warn"
            style={{ borderColor: 'var(--malefic)', color: 'var(--malefic)', margin: 0 }}
          >
            {locale === 'ru'
              ? 'Локальная база браузера недоступна — сохранённые карты могут не сохраниться после закрытия вкладки.'
              : 'Local browser storage is unavailable — saved charts may not persist after closing this tab.'}
          </div>
        )}
        {!isMobileViewport && showStorageReminder && (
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
        )}
        {calcError && (
          <div
            className="notice-warn"
            style={{ borderColor: 'var(--malefic)', color: 'var(--malefic)', margin: 0 }}
          >
            {calcError}
          </div>
        )}
        {chart?.ephemerisSource === 'moshier' &&
          epheStatus.status !== 'loading' &&
          epheStatus.status !== 'idle' && (
            <div className="notice-warn" style={{ margin: 0 }}>
              {epheStatus.status === 'error' && birthYear >= 1800 && birthYear <= 2100
                ? locale === 'ru'
                  ? 'Эфемериды Moshier (офлайн-режим, точность ~1″ — файлы Swiss Ephemeris DE441 загрузятся автоматически при появлении сети).'
                  : 'Moshier ephemeris fallback (offline mode, ~1″ precision — Swiss Ephemeris DE441 files will download automatically when back online).'
                : t.moshierWarning}
            </div>
          )}
        {chart?.chalit.hasDegenerateHouses && (
          <div className="notice-warn" style={{ margin: 0 }}>
            {t.degenerateChalitWarning}
          </div>
        )}
      </div>

      <div className="analytics-grid">
        {!layout.splitAnalytics ? (
          <>
            {/* SINGLE-COLUMN ANALYTICS: Inspector on top + 5-tab panel below */}
            <aside
              className={`inspector-col ${
                mobileSection === 'db' ||
                (selectedGraha !== null &&
                  !(layout.isMobileLandscape && mobileSection === 'charts'))
                  ? 'mobile-hide'
                  : ''
              }`}
            >
              {renderInspectorPanel()}
            </aside>

            {chart && (
              <section
                className={`panel tabs-panel ${
                  mobileSection !== 'table' && mobileSection !== 'dasha' ? 'mobile-hide' : ''
                }`}
              >
                <div className="chart-toolbar" style={{ marginBottom: 8 }}>
                  <div className="chip-group compact-chips">
                    <button
                      type="button"
                      className={`chip ${centerTab === 'table' ? 'active' : ''}`}
                      onClick={() => {
                        onChangeCenterTab('table');
                        onChangeMobileSection('table');
                      }}
                    >
                      {t.tableTab}
                    </button>
                    <button
                      type="button"
                      className={`chip ${centerTab === 'yogas' ? 'active' : ''}`}
                      onClick={() => {
                        onChangeCenterTab('yogas');
                        onChangeMobileSection('table');
                      }}
                    >
                      ✦ {t.yogasTab}
                      {yogaReport ? ` (${yogaReport.all.length})` : ''}
                    </button>
                    <button
                      type="button"
                      className={`chip ${centerTab === 'dasha' ? 'active' : ''}`}
                      onClick={() => {
                        onChangeCenterTab('dasha');
                        onChangeMobileSection('dasha');
                      }}
                    >
                      {t.dashaTab} {t.dashaLevels}
                    </button>
                    <button
                      type="button"
                      className={`chip ${centerTab === 'panchanga' ? 'active' : ''}`}
                      onClick={() => {
                        onChangeCenterTab('panchanga');
                        if (isMobileViewport) onChangeMobileSection('table');
                      }}
                    >
                      {t.panchangaTab}
                    </button>
                    <button
                      type="button"
                      className={`chip ${centerTab === 'notes' ? 'active' : ''}`}
                      onClick={() => {
                        onChangeCenterTab('notes');
                        if (isMobileViewport) onChangeMobileSection('table');
                      }}
                    >
                      {t.notesTab}
                      {!anonymize && notes.trim().length > 0 && (
                        <span className="chip-note-dot" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {(selectedGraha || pinnedYoga) && (
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '2px 7px', fontSize: 11.2 }}
                      onClick={() => {
                        onSelectGraha(null);
                        onPinYoga(null);
                      }}
                    >
                      {locale === 'ru' ? 'Сбросить' : 'Clear'}
                    </button>
                  )}
                </div>

                {centerTab === 'table' && renderGrahasTableContent()}
                {centerTab === 'yogas' && renderYogasContent()}
                {centerTab === 'dasha' && renderDashaContent()}
                {centerTab === 'panchanga' && renderPanchangaContent()}
                {centerTab === 'notes' && renderNotesContent()}
              </section>
            )}
          </>
        ) : layout.mode === 'panorama-3col' ? (
          <>
            {/* PANORAMA 3-COLUMN BOTTOM DOCK */}
            {chart && (
              <div className="analytics-col analytics-col-primary">
                <section className="panel tabs-panel">
                  <div className="chart-toolbar" style={{ marginBottom: 8 }}>
                    <div className="chip-group compact-chips">
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'table' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('table')}
                      >
                        {t.tableTab}
                      </button>
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'yogas' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('yogas')}
                      >
                        ✦ {t.yogasTab}
                        {yogaReport ? ` (${yogaReport.all.length})` : ''}
                      </button>
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'panchanga' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('panchanga')}
                      >
                        {t.panchangaTab}
                      </button>
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'notes' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('notes')}
                      >
                        {t.notesTab}
                        {!anonymize && notes.trim().length > 0 && (
                          <span className="chip-note-dot" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {(selectedGraha || pinnedYoga) && (
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '2px 7px', fontSize: 11.2 }}
                        onClick={() => {
                          onSelectGraha(null);
                          onPinYoga(null);
                        }}
                      >
                        {locale === 'ru' ? 'Сбросить' : 'Clear'}
                      </button>
                    )}
                  </div>
                  {effectivePrimaryTab === 'table' && renderGrahasTableContent()}
                  {effectivePrimaryTab === 'yogas' && renderYogasContent()}
                  {effectivePrimaryTab === 'panchanga' && renderPanchangaContent()}
                  {effectivePrimaryTab === 'notes' && renderNotesContent()}
                </section>
              </div>
            )}

            {chart && (
              <div className="analytics-col analytics-col-dasha">
                {renderDedicatedDashaPanel()}
              </div>
            )}

            <aside className="analytics-col analytics-col-inspector inspector-col">
              {renderInspectorPanel()}
            </aside>
          </>
        ) : layout.mode === 'panorama-4col' ? (
          <>
            {/* PANORAMA 4-COLUMN BOTTOM DOCK */}
            {chart && (
              <div className="analytics-col analytics-col-primary">
                <section className="panel tabs-panel">
                  <div className="panel-title">
                    <span>{t.tableTab}</span>
                    {selectedGraha && (
                      <button
                        type="button"
                        className="btn"
                        style={{
                          padding: '2px 7px',
                          fontSize: 11.2,
                          textTransform: 'none',
                          letterSpacing: 0,
                        }}
                        onClick={() => onSelectGraha(null)}
                      >
                        {locale === 'ru' ? 'Сбросить' : 'Clear'}
                      </button>
                    )}
                  </div>
                  {renderGrahasTableContent()}
                </section>
              </div>
            )}

            {chart && (
              <div className="analytics-col analytics-col-dasha">
                {renderDedicatedDashaPanel()}
              </div>
            )}

            <aside className="analytics-col analytics-col-inspector inspector-col">
              {renderInspectorPanel()}
            </aside>

            {chart && (
              <div className="analytics-col analytics-col-extra">
                {renderPanchangaNotesPanel()}
              </div>
            )}
          </>
        ) : (
          <>
            {/* STUDIO 3-COLUMN & WIDE PORTRAIT SPLIT */}
            {chart && (
              <div className="analytics-col analytics-col-primary">
                <section className="panel tabs-panel">
                  <div className="panel-title">
                    <span>{t.tableTab}</span>
                    {selectedGraha && (
                      <button
                        type="button"
                        className="btn"
                        style={{
                          padding: '2px 7px',
                          fontSize: 11.2,
                          textTransform: 'none',
                          letterSpacing: 0,
                        }}
                        onClick={() => onSelectGraha(null)}
                      >
                        {locale === 'ru' ? 'Сбросить' : 'Clear'}
                      </button>
                    )}
                  </div>
                  {renderGrahasTableContent()}
                </section>
                {renderPanchangaNotesPanel()}
              </div>
            )}

            <div className="analytics-col analytics-col-secondary">
              <aside className="inspector-col">{renderInspectorPanel()}</aside>
              {chart && renderDedicatedDashaPanel()}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
