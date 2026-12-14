import {
  type CelestialBody,
  type FullChartResult,
  findActiveVimshottariChainFromSummary,
  formatDms,
  type RashiIndex,
} from '@jyotish/core';
import type { PediaRoute } from '@jyotish/knowledge/routing';
import type { ChartYogaReport, DetectedYoga, YogaLens } from '@jyotish/rules';
import { ChevronDown, Compass, Save } from 'lucide-react';
import {
  type KeyboardEvent as ReactKeyboardEvent,
  lazy,
  type ReactNode,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  formatAyanamshaName,
  formatGrahaName,
  formatRashiName,
  formatVaraCounterpart,
  formatVaraName,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
  UI_TEXT,
} from '../i18n/terms.ts';
import type { BackupReminderReason } from '../services/backupReminder.ts';
import type { EpheStatusSnapshot } from '../services/computeService.ts';
import type { WorkspaceLayoutInfo } from '../services/layoutMode.ts';
import {
  WORKFLOW_PRESETS,
  type WorkflowPreset,
  type WorkflowPresetId,
} from '../services/workflowPresets.ts';
import type { CenterTab, DrawerTab, MobileSection } from '../utils/chartHelpers.ts';
import { formatOffsetStr } from '../utils/chartHelpers.ts';
import { ChunkErrorBoundary } from './ChunkErrorBoundary.tsx';
import { GrahaInspector, type InspectorYogaChip } from './GrahaInspector.tsx';
import { InfoPopover } from './InfoPopover.tsx';
import { StorageBackupBanner } from './StorageBackupBanner.tsx';
import { Term } from './Term.tsx';
import type { ChartViewId } from './VedicChartSvg.tsx';

const DashaTree = lazy(() => import('./DashaTree.tsx').then((m) => ({ default: m.DashaTree })));
const YogasPanel = lazy(() => import('./YogasPanel.tsx').then((m) => ({ default: m.YogasPanel })));

export function handleTabStripKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') {
    return;
  }
  const buttons = Array.from(
    e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
  );
  if (buttons.length <= 1) return;
  const currentIndex = buttons.indexOf(e.target as HTMLButtonElement);
  if (currentIndex === -1) return;
  e.preventDefault();
  let nextIndex = currentIndex;
  if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % buttons.length;
  else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
  else if (e.key === 'Home') nextIndex = 0;
  else if (e.key === 'End') nextIndex = buttons.length - 1;
  buttons[nextIndex]?.focus();
}

import type { TableView } from '../services/uiPrefs.ts';
import type { PeriodLookup } from './DashaTree.tsx';
import { Positions, type PositionsControls } from './Positions.tsx';

interface AnalyticsWorkspaceProps {
  bookmarks: ReactNode;
  demoWelcomeBanner?: ReactNode;
  positions: PositionsControls;
  showChakrasTable: boolean;
  ashtakavargaHint: boolean;
  onDismissAshtakavargaHint: () => void;
  nakshatrasHint: boolean;
  onDismissNakshatrasHint: () => void;
  yogasHint?: boolean;
  onDismissYogasHint?: () => void;
  presetCustom?: boolean;
  activePresetId?: WorkflowPresetId;
  onApplyWorkflowPreset?: (preset: WorkflowPreset) => void;
  periodLookup: PeriodLookup;
  layout: WorkspaceLayoutInfo;
  activeDrawer: DrawerTab;
  effectiveDrawerPinned: boolean;
  onOpenInputDrawer: () => void;
  displayChartTitle: string;
  birthDate: string;
  birthTime: string;
  utcOffsetMinutes: number;
  dirty: boolean;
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
  sunriseStr: string;
  sunsetStr: string;
  mobileSheetOpen: boolean;
  mobileSection: MobileSection;
  onChangeMobileSection: (sec: MobileSection) => void;
  centerTab: CenterTab;
  onChangeCenterTab: (tab: CenterTab) => void;
  extraTab: 'panchanga' | 'yogas' | 'notes';
  onChangeExtraTab: (tab: 'panchanga' | 'yogas' | 'notes') => void;
  selectedGraha: CelestialBody | null;
  onSelectGraha: (body: CelestialBody | null) => void;
  views: readonly ChartViewId[];
  inspectorFirst: boolean;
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
  saveBlocked?: boolean;
  onSaveChart: () => void;
  onReloadApp: () => void;
}

export function AnalyticsWorkspace({
  bookmarks,
  demoWelcomeBanner,
  positions,
  showChakrasTable,
  ashtakavargaHint,
  onDismissAshtakavargaHint,
  nakshatrasHint,
  onDismissNakshatrasHint,
  yogasHint = false,
  onDismissYogasHint,
  presetCustom = false,
  activePresetId = 'reading',
  onApplyWorkflowPreset,
  periodLookup,
  layout,
  activeDrawer,
  effectiveDrawerPinned,
  onOpenInputDrawer,
  displayChartTitle,
  birthDate,
  birthTime,
  utcOffsetMinutes,
  dirty,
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
  sunriseStr,
  sunsetStr,
  mobileSection,
  mobileSheetOpen,
  onChangeMobileSection,
  centerTab,
  onChangeCenterTab,
  extraTab,
  onChangeExtraTab,
  selectedGraha,
  onSelectGraha,
  views,
  inspectorFirst,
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
  saveBlocked = false,
  onSaveChart,
  onReloadApp,
}: AnalyticsWorkspaceProps) {
  const t = UI_TEXT[locale];
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const paneRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (inspectorFirst && selectedGraha && layout.mode === 'studio-2col' && paneRef.current) {
      paneRef.current.scrollTop = 0;
    }
  }, [selectedGraha, inspectorFirst, layout.mode]);
  const isMobileViewport = layout.isMobileViewport;
  const effectivePrimaryTab: Exclude<CenterTab, 'dasha'> =
    centerTab === 'dasha' ? 'table' : centerTab;
  const splitPrimaryTab: 'table' | 'ashtakavarga' | 'nakshatras' =
    centerTab === 'ashtakavarga' || centerTab === 'nakshatras' ? centerTab : 'table';
  const structuralTableViews: readonly TableView[] = showChakrasTable
    ? ['positions', 'shadbala', 'details', 'houses', 'vargas', 'centers']
    : ['positions', 'shadbala', 'details', 'houses', 'vargas'];

  const showYogaChipHere = centerTab === 'table' || centerTab === 'yogas';
  const highlighted = [
    selectedGraha && formatGrahaName(selectedGraha, locale, terminology),
    showYogaChipHere && pinnedYoga && (locale === 'ru' ? pinnedYoga.nameRu : pinnedYoga.nameEn),
  ]
    .filter(Boolean)
    .join(' · ');
  const clearLabel = `${locale === 'ru' ? 'Снять выделение' : 'Clear highlight'} · ${highlighted}`;
  const clearHighlight = highlighted && (
    <button
      type="button"
      className="btn clear-highlight"
      aria-label={clearLabel}
      title={clearLabel}
      onClick={() => {
        onSelectGraha(null);
        onPinYoga(null);
      }}
    >
      <span>{highlighted}</span>
      <span aria-hidden="true">×</span>
    </button>
  );
  const renderGrahasTableContent = () => {
    if (!chart) return null;
    const safeView: TableView = structuralTableViews.includes(positions.view)
      ? positions.view
      : 'positions';
    return (
      <>
        <Positions
          {...positions}
          view={safeView}
          visibleViews={structuralTableViews}
          onReloadApp={onReloadApp}
          chart={chart}
          locale={locale}
          terminology={terminology}
          retroStyle={retroStyle}
          selected={selectedGraha}
          select={onSelectGraha}
        />

        {positions.view === 'details' && (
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
                      <th>
                        <Term id="concept.sandhi">
                          {locale === 'ru' ? 'Начало (Сандхи)' : 'Start (Sandhi)'}
                        </Term>
                      </th>
                      <th>
                        <Term id="concept.madhya">
                          {locale === 'ru' ? 'Середина (Мадхья)' : 'Midpoint (Madhya)'}
                        </Term>
                      </th>
                      <th>
                        <Term id="concept.sandhi">
                          {locale === 'ru' ? 'Конец (Сандхи)' : 'End (Sandhi)'}
                        </Term>
                      </th>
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
        )}
      </>
    );
  };

  const renderAshtakavargaContent = () => {
    if (!chart) return null;
    return (
      <Positions
        {...positions}
        view="ashtakavarga"
        hideNav
        hint={ashtakavargaHint}
        dismiss={onDismissAshtakavargaHint}
        onReloadApp={onReloadApp}
        chart={chart}
        locale={locale}
        terminology={terminology}
        retroStyle={retroStyle}
        selected={selectedGraha}
        select={onSelectGraha}
      />
    );
  };

  const renderNakshatrasContent = () => {
    if (!chart) return null;
    return (
      <Positions
        {...positions}
        view="chakra"
        hideNav
        hint={nakshatrasHint}
        dismiss={onDismissNakshatrasHint}
        onReloadApp={onReloadApp}
        chart={chart}
        locale={locale}
        terminology={terminology}
        retroStyle={retroStyle}
        selected={selectedGraha}
        select={onSelectGraha}
      />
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
              lookup={periodLookup}
              chart={chart}
              ephe={epheStatus.status}
              retroStyle={retroStyle}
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
      <ChunkErrorBoundary locale={locale} onReloadApp={onReloadApp}>
        <Suspense fallback={null}>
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
            hint={yogasHint}
            onDismissHint={onDismissYogasHint}
          />
        </Suspense>
      </ChunkErrorBoundary>
    );
  };

  const renderPanchangaContent = () => {
    if (!chart) return null;
    return (
      <div>
        <div className="tabular" style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 8 }}>
          <strong>{locale === 'ru' ? 'Панчанга рождения' : 'Birth panchanga'}</strong> · {birthDate}{' '}
          {birthTime} · <Term id="concept.ayanamsha">{t.ayanamsha}</Term>:{' '}
          {formatDms(chart.ayanamshaDeg)} ({formatAyanamshaName(chart.config.ayanamsha, locale)})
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
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 4,
              }}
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
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 4,
              }}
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
        <div className="inspector-kv tabular">
          {chart.panchanga.gulika && (
            <div className="inspector-kv-row">
              <span style={{ color: 'var(--muted)' }}>
                <Term id="concept.gulika">{locale === 'ru' ? 'Гулика (Gk)' : 'Gulika (Gk)'}</Term>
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
                <Term id="concept.mandi">{locale === 'ru' ? 'Манди (Md)' : 'Mandi (Md)'}</Term>
              </span>
              <span>
                {formatRashiName(chart.panchanga.mandi.signIndex, locale, terminology)}{' '}
                {formatDms(chart.panchanga.mandi.degreeInSign)}
              </span>
            </div>
          )}
        </div>
        {chart.planetaryWars.length > 0 && (
          <div className="notice-warn" style={{ marginTop: 8, marginBottom: 0 }}>
            <strong>
              <Term id="status.graha_yuddha">
                {locale === 'ru' ? 'Граха-юддха (планетная война)' : 'Graha Yuddha (Planetary War)'}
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
            ? 'Рабочие заметки по карте. Черновик сохраняется на устройстве; нажмите «Сохранить карту», чтобы записать в базу...'
            : 'Consultation notes. Draft is autosaved on this device; click “Save chart” to store it in the database...'
        }
        value={anonymize ? '••••••' : notes}
        onChange={(e) => onChangeNotes(e.target.value)}
      />
      <div style={{ marginTop: 8 }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={saveBlocked}
          onClick={onSaveChart}
        >
          <Save size={14} /> {t.saveChart}
        </button>
      </div>
    </div>
  );

  const { targetJd, offset } = periodLookup.clock;
  const period =
    chart && targetJd !== null
      ? findActiveVimshottariChainFromSummary(chart.vimshottari, chart.jdUt, targetJd, 2)
      : [];
  const renderInspectorPanel = () => (
    <div className="panel inspector-panel">
      {!selectedGraha && centerTab !== 'dasha' && period.length > 0 && !layout.splitAnalytics && (
        <button
          type="button"
          className="period-link"
          onClick={() => {
            onChangeCenterTab('dasha');
            if (isMobileViewport) {
              onChangeMobileSection('dasha');
              window.scrollTo(0, 0);
            }
          }}
        >
          <span>
            {periodLookup.selection.time && targetJd !== null && offset !== null
              ? `${t.dashaTab} · ${periodLookup.format(targetJd)} · ${formatOffsetStr(offset)}`
              : locale === 'ru'
                ? 'Вимшоттари сейчас'
                : 'Vimshottari now'}
          </span>
          <strong>
            {period.map((p) => formatGrahaName(p.lord, locale, terminology)).join(' / ')} →
          </strong>
        </button>
      )}
      {chart ? (
        <GrahaInspector
          chart={chart}
          selectedGraha={selectedGraha}
          views={views}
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
        <div
          className="chip-group compact-chips"
          role="toolbar"
          aria-label={locale === 'ru' ? 'Дополнительные разделы' : 'Additional sections'}
          onKeyDown={handleTabStripKeyDown}
        >
          <button
            type="button"
            className={`chip ${extraTab === 'yogas' ? 'active' : ''}`}
            onClick={() => onChangeExtraTab('yogas')}
            aria-pressed={extraTab === 'yogas'}
          >
            ✦ {t.yogasTab}
            {yogaReport ? ` (${yogaReport.all.length})` : ''}
          </button>
          <button
            type="button"
            className={`chip ${extraTab === 'panchanga' ? 'active' : ''}`}
            onClick={() => onChangeExtraTab('panchanga')}
            aria-pressed={extraTab === 'panchanga'}
          >
            {t.panchangaTab}
          </button>
          <button
            type="button"
            className={`chip ${extraTab === 'notes' ? 'active' : ''}`}
            onClick={() => onChangeExtraTab('notes')}
            aria-pressed={extraTab === 'notes'}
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
            {locale === 'ru' ? 'Снять выделение йоги' : 'Clear yoga highlight'}
          </button>
        )}
      </div>
      {extraTab === 'yogas' && renderYogasContent()}
      {extraTab === 'panchanga' && renderPanchangaContent()}
      {extraTab === 'notes' && renderNotesContent()}
    </section>
  );

  const renderDedicatedDashaPanel = () => (
    <section className="panel dasha-panel">
      <div className="panel-title">
        <span>{locale === 'ru' ? 'Даши и транзиты' : 'Dashas & transits'}</span>
      </div>
      {renderDashaContent()}
    </section>
  );

  return (
    <div className="right-pane" ref={paneRef}>
      <div className="right-pane-header">
        {!isMobileViewport && bookmarks}
        {demoWelcomeBanner}
        <div className="right-meta-strip desktop-only">
          {!(activeDrawer === 'input' && effectiveDrawerPinned) ? (
            <button
              type="button"
              className="right-meta-title-btn"
              onClick={onOpenInputDrawer}
              title={`${locale === 'ru' ? 'Открыть данные рождения' : 'Open birth data'} · ${displayChartTitle} · ${birthDate} ${birthTime} ${formatOffsetStr(utcOffsetMinutes)} ${displayPlace}`}
            >
              <span className="right-meta-who">
                <strong>{displayChartTitle}</strong>
                {displayPlace && <span>{displayPlace}</span>}
              </span>
              <span className="tabular right-meta-date">
                {birthDate} {birthTime} · {formatOffsetStr(utcOffsetMinutes)}
                {dirty && (
                  <span className="right-meta-dirty">
                    {locale === 'ru' ? 'Не сохранено' : 'Unsaved'}
                  </span>
                )}
              </span>
            </button>
          ) : (
            <span className="right-meta-spacer" />
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {onApplyWorkflowPreset && (
              <InfoPopover
                trigger={
                  <span className="workflow-preset-trigger">
                    <Compass size={12.5} />
                    <span>
                      {presetCustom
                        ? locale === 'ru'
                          ? 'Задача: вручную'
                          : 'Focus: custom'
                        : (() => {
                            const p =
                              WORKFLOW_PRESETS.find((x) => x.id === activePresetId) ??
                              WORKFLOW_PRESETS[1]!;
                            return locale === 'ru' ? `Задача: ${p.shortRu}` : `Focus: ${p.shortEn}`;
                          })()}
                    </span>
                    <ChevronDown size={11.5} />
                  </span>
                }
                title={
                  presetCustom
                    ? locale === 'ru'
                      ? 'Раскладка изменена вручную — выберите сценарий заново'
                      : 'Layout changed manually — choose a focus again'
                    : locale === 'ru'
                      ? 'Рабочий сценарий (под задачу)'
                      : 'Workspace focus (by task)'
                }
                ariaLabel={locale === 'ru' ? 'Выбрать рабочий сценарий' : 'Choose workspace preset'}
                align="right"
                width={308}
                open={presetMenuOpen}
                onOpenChange={setPresetMenuOpen}
                triggerClassName={`btn workflow-preset-btn ${presetCustom ? 'is-custom' : ''}`}
              >
                {presetCustom && (
                  <p className="workflow-preset-note">
                    {locale === 'ru'
                      ? 'Раскладка изменена вручную. Выберите сценарий, чтобы применить его настройки заново.'
                      : 'Layout changed manually. Choose a focus to apply its settings again.'}
                  </p>
                )}
                <div className="workflow-preset-list">
                  {WORKFLOW_PRESETS.map((preset) => {
                    const active = !presetCustom && activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`workflow-preset-item ${active ? 'active' : ''}`}
                        aria-pressed={active}
                        onClick={() => {
                          onApplyWorkflowPreset(preset);
                          setPresetMenuOpen(false);
                        }}
                      >
                        <strong>{locale === 'ru' ? preset.labelRu : preset.labelEn}</strong>
                        <small>{locale === 'ru' ? preset.descRu : preset.descEn}</small>
                      </button>
                    );
                  })}
                </div>
              </InfoPopover>
            )}
            {activeDrawer !== 'input' && sensitivityBadge}
          </div>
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
            {chart && (
              <section
                className={`panel tabs-panel ${
                  mobileSection !== 'table' && mobileSection !== 'dasha' ? 'mobile-hide' : ''
                }`}
              >
                {(!isMobileViewport || centerTab !== 'dasha') && (
                  <div className="chart-toolbar" style={{ marginBottom: 8 }}>
                    <div
                      className="chip-group compact-chips analysis-tabs"
                      role="toolbar"
                      aria-label={locale === 'ru' ? 'Разделы анализа' : 'Analysis sections'}
                      onKeyDown={handleTabStripKeyDown}
                    >
                      <button
                        type="button"
                        className={`chip ${centerTab === 'table' ? 'active' : ''}`}
                        onClick={() => {
                          onChangeCenterTab('table');
                          onChangeMobileSection('table');
                        }}
                        aria-pressed={centerTab === 'table'}
                      >
                        {t.tableTab}
                      </button>
                      <button
                        type="button"
                        className={`chip ${centerTab === 'ashtakavarga' ? 'active' : ''}`}
                        onClick={() => {
                          onChangeCenterTab('ashtakavarga');
                          onChangeMobileSection('table');
                        }}
                        aria-pressed={centerTab === 'ashtakavarga'}
                      >
                        {locale === 'ru' ? 'Аштакаварга' : 'Ashtakavarga'}
                      </button>
                      <button
                        type="button"
                        className={`chip ${centerTab === 'nakshatras' ? 'active' : ''}`}
                        onClick={() => {
                          onChangeCenterTab('nakshatras');
                          onChangeMobileSection('table');
                        }}
                        aria-pressed={centerTab === 'nakshatras'}
                      >
                        {locale === 'ru' ? 'Накшатры' : 'Nakshatras'}
                      </button>
                      <button
                        type="button"
                        className={`chip ${centerTab === 'yogas' ? 'active' : ''}`}
                        onClick={() => {
                          onChangeCenterTab('yogas');
                          onChangeMobileSection('table');
                        }}
                        aria-pressed={centerTab === 'yogas'}
                      >
                        ✦ {t.yogasTab}
                        {yogaReport ? ` (${yogaReport.all.length})` : ''}
                      </button>
                      {!isMobileViewport && (
                        <button
                          type="button"
                          className={`chip ${centerTab === 'dasha' ? 'active' : ''}`}
                          onClick={() => {
                            onChangeCenterTab('dasha');
                            onChangeMobileSection('dasha');
                          }}
                          aria-pressed={centerTab === 'dasha'}
                        >
                          {locale === 'ru' ? 'Даши и транзиты' : 'Dashas & transits'}
                        </button>
                      )}
                      <button
                        type="button"
                        className={`chip ${centerTab === 'panchanga' ? 'active' : ''}`}
                        onClick={() => {
                          onChangeCenterTab('panchanga');
                          if (isMobileViewport) onChangeMobileSection('table');
                        }}
                        aria-pressed={centerTab === 'panchanga'}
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
                        aria-pressed={centerTab === 'notes'}
                      >
                        {t.notesTab}
                        {!anonymize && notes.trim().length > 0 && (
                          <span className="chip-note-dot" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {clearHighlight}
                  </div>
                )}

                {centerTab === 'table' && renderGrahasTableContent()}
                {centerTab === 'ashtakavarga' && renderAshtakavargaContent()}
                {centerTab === 'nakshatras' && renderNakshatrasContent()}
                {centerTab === 'yogas' && renderYogasContent()}
                {centerTab === 'dasha' && renderDashaContent()}
                {centerTab === 'panchanga' && renderPanchangaContent()}
                {centerTab === 'notes' && renderNotesContent()}
              </section>
            )}
            <aside
              style={
                inspectorFirst && selectedGraha && !isMobileViewport ? { order: -1 } : undefined
              }
              className={`inspector-col ${
                mobileSection !== 'charts' || mobileSheetOpen ? 'mobile-hide' : ''
              }`}
            >
              {renderInspectorPanel()}
            </aside>
          </>
        ) : layout.mode === 'panorama-3col' ? (
          <>
            {/* PANORAMA 3-COLUMN BOTTOM DOCK */}
            {chart && (
              <div className="analytics-col analytics-col-primary">
                <section className="panel tabs-panel">
                  <div className="chart-toolbar" style={{ marginBottom: 8 }}>
                    <div
                      className="chip-group compact-chips"
                      role="toolbar"
                      aria-label={locale === 'ru' ? 'Разделы анализа' : 'Analysis sections'}
                      onKeyDown={handleTabStripKeyDown}
                    >
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'table' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('table')}
                        aria-pressed={effectivePrimaryTab === 'table'}
                      >
                        {t.tableTab}
                      </button>
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'ashtakavarga' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('ashtakavarga')}
                        aria-pressed={effectivePrimaryTab === 'ashtakavarga'}
                      >
                        {locale === 'ru' ? 'Аштакаварга' : 'Ashtakavarga'}
                      </button>
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'nakshatras' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('nakshatras')}
                        aria-pressed={effectivePrimaryTab === 'nakshatras'}
                      >
                        {locale === 'ru' ? 'Накшатры' : 'Nakshatras'}
                      </button>
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'yogas' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('yogas')}
                        aria-pressed={effectivePrimaryTab === 'yogas'}
                      >
                        ✦ {t.yogasTab}
                        {yogaReport ? ` (${yogaReport.all.length})` : ''}
                      </button>
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'panchanga' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('panchanga')}
                        aria-pressed={effectivePrimaryTab === 'panchanga'}
                      >
                        {t.panchangaTab}
                      </button>
                      <button
                        type="button"
                        className={`chip ${effectivePrimaryTab === 'notes' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('notes')}
                        aria-pressed={effectivePrimaryTab === 'notes'}
                      >
                        {t.notesTab}
                        {!anonymize && notes.trim().length > 0 && (
                          <span className="chip-note-dot" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {clearHighlight}
                  </div>
                  {effectivePrimaryTab === 'table' && renderGrahasTableContent()}
                  {effectivePrimaryTab === 'ashtakavarga' && renderAshtakavargaContent()}
                  {effectivePrimaryTab === 'nakshatras' && renderNakshatrasContent()}
                  {effectivePrimaryTab === 'yogas' && renderYogasContent()}
                  {effectivePrimaryTab === 'panchanga' && renderPanchangaContent()}
                  {effectivePrimaryTab === 'notes' && renderNotesContent()}
                </section>
              </div>
            )}

            {chart && (
              <div className="analytics-col analytics-col-dasha">{renderDedicatedDashaPanel()}</div>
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
                  <div className="chart-toolbar" style={{ marginBottom: 8 }}>
                    <div
                      className="chip-group compact-chips"
                      role="toolbar"
                      aria-label={locale === 'ru' ? 'Таблицы карты' : 'Chart tables'}
                      onKeyDown={handleTabStripKeyDown}
                    >
                      <button
                        type="button"
                        className={`chip ${splitPrimaryTab === 'table' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('table')}
                        aria-pressed={splitPrimaryTab === 'table'}
                      >
                        {t.tableTab}
                      </button>
                      <button
                        type="button"
                        className={`chip ${splitPrimaryTab === 'ashtakavarga' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('ashtakavarga')}
                        aria-pressed={splitPrimaryTab === 'ashtakavarga'}
                      >
                        {locale === 'ru' ? 'Аштакаварга' : 'Ashtakavarga'}
                      </button>
                      <button
                        type="button"
                        className={`chip ${splitPrimaryTab === 'nakshatras' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('nakshatras')}
                        aria-pressed={splitPrimaryTab === 'nakshatras'}
                      >
                        {locale === 'ru' ? 'Накшатры' : 'Nakshatras'}
                      </button>
                    </div>
                    {clearHighlight}
                  </div>
                  {splitPrimaryTab === 'table' && renderGrahasTableContent()}
                  {splitPrimaryTab === 'ashtakavarga' && renderAshtakavargaContent()}
                  {splitPrimaryTab === 'nakshatras' && renderNakshatrasContent()}
                </section>
              </div>
            )}

            {chart && (
              <div className="analytics-col analytics-col-dasha">{renderDedicatedDashaPanel()}</div>
            )}

            <aside className="analytics-col analytics-col-inspector inspector-col">
              {renderInspectorPanel()}
            </aside>

            {chart && (
              <div className="analytics-col analytics-col-extra">{renderPanchangaNotesPanel()}</div>
            )}
          </>
        ) : (
          <>
            {/* STUDIO 3-COLUMN & WIDE PORTRAIT SPLIT */}
            {chart && (
              <div className="analytics-col analytics-col-primary">
                <section className="panel tabs-panel">
                  <div className="chart-toolbar" style={{ marginBottom: 8 }}>
                    <div
                      className="chip-group compact-chips"
                      role="toolbar"
                      aria-label={locale === 'ru' ? 'Таблицы карты' : 'Chart tables'}
                      onKeyDown={handleTabStripKeyDown}
                    >
                      <button
                        type="button"
                        className={`chip ${splitPrimaryTab === 'table' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('table')}
                        aria-pressed={splitPrimaryTab === 'table'}
                      >
                        {t.tableTab}
                      </button>
                      <button
                        type="button"
                        className={`chip ${splitPrimaryTab === 'ashtakavarga' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('ashtakavarga')}
                        aria-pressed={splitPrimaryTab === 'ashtakavarga'}
                      >
                        {locale === 'ru' ? 'Аштакаварга' : 'Ashtakavarga'}
                      </button>
                      <button
                        type="button"
                        className={`chip ${splitPrimaryTab === 'nakshatras' ? 'active' : ''}`}
                        onClick={() => onChangeCenterTab('nakshatras')}
                        aria-pressed={splitPrimaryTab === 'nakshatras'}
                      >
                        {locale === 'ru' ? 'Накшатры' : 'Nakshatras'}
                      </button>
                    </div>
                    {clearHighlight}
                  </div>
                  {splitPrimaryTab === 'table' && renderGrahasTableContent()}
                  {splitPrimaryTab === 'ashtakavarga' && renderAshtakavargaContent()}
                  {splitPrimaryTab === 'nakshatras' && renderNakshatrasContent()}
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
