import type {
  CelestialBody,
  FullChartResult,
  RashiIndex,
  TzUncertaintyContext,
} from '@jyotish/core';
import type { EpheUpgradeStatus } from '../services/computeService.ts';
import type { DayCity } from '../services/uiPrefs.ts';
import { KNOWLEDGE_COUNTS } from '@jyotish/knowledge/meta';
import type { PediaRoute } from '@jyotish/knowledge/routing';
import type { ChartYogaReport, YogaLens } from '@jyotish/rules';
import { lazy, type RefObject, Suspense } from 'react';
import { FAMOUS_CHARTS_COUNT } from '../data/roddenMeta.ts';
import type { useChartEditor } from '../hooks/useChartEditor.ts';
import type { EventSelection, EventTime } from '../hooks/useEventTime.ts';
import type { PwaInstallState } from '../hooks/usePwaInstall.ts';
import type { StorageHealthState } from '../hooks/useStorageHealth.ts';
import type { ShowToastFn } from '../hooks/useToast.ts';
import type { useUiPreferences } from '../hooks/useUiPreferences.ts';
import { type AppUpdateSnapshot, sharedAppUpdater } from '../services/appUpdater.ts';
import { formatOffsetStr, type ToastState } from '../utils/chartHelpers.ts';
import { ChunkErrorBoundary } from './ChunkErrorBoundary.tsx';
import { GrahaInspector, type InspectorYogaChip } from './GrahaInspector.tsx';
import { PwaUpdateBanner } from './PwaUpdateBanner.tsx';
import type { ChartLayers } from './VedicChartSvg.tsx';

export const loadPrintSheet = () =>
  import('./PrintSheet.tsx').then((m) => ({ default: m.PrintSheet }));
const loadAskAiModal = () => import('./AskAiModal.tsx').then((m) => ({ default: m.AskAiModal }));
const loadCalcSettingsModal = () =>
  import('./CalcSettingsModal.tsx').then((m) => ({ default: m.CalcSettingsModal }));
const loadJyotishpediaWorkspace = () =>
  import('./JyotishpediaWorkspace.tsx').then((m) => ({
    default: m.JyotishpediaWorkspace,
  }));
const loadPwaInstallModal = () =>
  import('./PwaInstallModal.tsx').then((m) => ({ default: m.PwaInstallModal }));
const loadStorageStatusCard = () =>
  import('./StorageStatusCard.tsx').then((m) => ({ default: m.StorageStatusCard }));
const loadAppVersionCard = () =>
  import('./AppVersionCard.tsx').then((m) => ({ default: m.AppVersionCard }));

const DayPanel = lazy(() => import('./DayPanel.tsx'));
const AskAiModal = lazy(loadAskAiModal);
const CalcSettingsModal = lazy(loadCalcSettingsModal);
const PrintSheet = lazy(loadPrintSheet);
const JyotishpediaWorkspace = lazy(loadJyotishpediaWorkspace);
const PwaInstallModal = lazy(loadPwaInstallModal);
const StorageStatusCard = lazy(loadStorageStatusCard);
const AppVersionCard = lazy(loadAppVersionCard);

export interface PediaHostProps {
  presentation: 'mobile-screen' | 'workspace' | 'docked';
  route: PediaRoute;
  returnToDay: boolean;
  onNavigate: (route: PediaRoute) => void;
  onClose: () => void;
  onReloadApp: () => void;
  prefs: ReturnType<typeof useUiPreferences>;
  onToggleDock: () => void;
  onOpenPopout: (route: PediaRoute) => void;
  onCopyLink: (route: PediaRoute) => void;
  onToast: (msg: string) => void;
  activeChartKnowledgeIds: ReadonlySet<string>;
  activeChartTitle: string;
}

export function PediaHost({
  presentation,
  route,
  returnToDay,
  onNavigate,
  onClose,
  onReloadApp,
  prefs,
  onToggleDock,
  onOpenPopout,
  onCopyLink,
  onToast,
  activeChartKnowledgeIds,
  activeChartTitle,
}: PediaHostProps) {
  const { locale, terminology, layout } = prefs;
  return (
    <ChunkErrorBoundary
      modal={presentation === 'mobile-screen'}
      locale={locale}
      onReloadApp={onReloadApp}
      onDismiss={onClose}
    >
      <Suspense
        fallback={
          <div
            className={`pedia-shell presentation-${presentation}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--muted)',
              fontSize: 13.5,
            }}
          >
            {locale === 'ru' ? 'Загрузка Джйотишпедии…' : 'Loading Jyotishpedia…'}
          </div>
        }
      >
        <JyotishpediaWorkspace
          route={route}
          returnToDay={returnToDay}
          onNavigate={onNavigate}
          onClose={onClose}
          presentation={presentation}
          locale={locale}
          terminology={terminology}
          canDockPedia={layout.canDockPedia}
          onToggleDock={onToggleDock}
          onOpenPopout={onOpenPopout}
          onCopyLink={onCopyLink}
          onToast={onToast}
          readingMode={prefs.pediaReadingMode}
          onChangeReadingMode={prefs.setPediaReadingMode}
          sanskritScript={prefs.pediaSanskritScript}
          onChangeSanskritScript={prefs.setPediaSanskritScript}
          fontScale={prefs.pediaFontScale}
          onChangeFontScale={prefs.setPediaFontScale}
          activeChartKnowledgeIds={activeChartKnowledgeIds}
          activeChartTitle={activeChartTitle}
        />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

interface DayOverlayProps {
  open: boolean;
  onClose: () => void;
  onReloadApp: () => void;
  prefs: ReturnType<typeof useUiPreferences>;
  editor: ReturnType<typeof useChartEditor>;
  epheStatus: EpheUpgradeStatus;
  pediaOpen: boolean;
  dayChartCity: DayCity | null;
  res: FullChartResult | undefined;
  anonymize: boolean;
  chartHeading: string;
}

export function DayOverlay({
  open,
  onClose,
  onReloadApp,
  prefs,
  editor,
  epheStatus,
  pediaOpen,
  dayChartCity,
  res,
  anonymize,
  chartHeading,
}: DayOverlayProps) {
  if (!open) return null;
  const { locale, terminology } = prefs;
  return (
    <ChunkErrorBoundary modal locale={locale} onDismiss={onClose} onReloadApp={onReloadApp}>
      <Suspense fallback={null}>
        <DayPanel
          locale={locale}
          config={editor.calcConfig}
          ephe={epheStatus}
          terminology={terminology}
          dateFormatId={prefs.effectiveDateFormatId}
          suspended={pediaOpen}
          city={prefs.dayCity}
          chartCity={dayChartCity}
          natalMoon={
            res
              ? {
                  signIndex: res.grahas.Moon.signIndex,
                  nakshatraIndex: res.grahas.Moon.nakshatra.index,
                  chartTitle: anonymize
                    ? locale === 'ru'
                      ? 'текущая карта'
                      : 'current chart'
                    : chartHeading,
                }
              : null
          }
          onCity={prefs.setDayCity}
          auto={prefs.startWithDay}
          onAuto={prefs.setStartWithDay}
          onClose={onClose}
        />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

interface PrintOverlayProps {
  res: FullChartResult | undefined;
  canExport: boolean;
  printReady: boolean;
  onReloadApp: () => void;
  prefs: ReturnType<typeof useUiPreferences>;
  editor: ReturnType<typeof useChartEditor>;
  displayChartTitle: string;
  displayPlace: string;
  anonymize: boolean;
  nowJd: number;
  sunriseStr: string;
  sunsetStr: string;
  yogaReport: ChartYogaReport | null;
  yogaCountByLensSign: Record<YogaLens, Map<RashiIndex, number>>;
  timeCorridorMin: number;
  tzUncertainty: TzUncertaintyContext | undefined;
  showChalitCusps: boolean;
}

export function PrintOverlay({
  res,
  canExport,
  printReady,
  onReloadApp,
  prefs,
  editor,
  displayChartTitle,
  displayPlace,
  anonymize,
  nowJd,
  sunriseStr,
  sunsetStr,
  yogaReport,
  yogaCountByLensSign,
  timeCorridorMin,
  tzUncertainty,
  showChalitCusps,
}: PrintOverlayProps) {
  if (!res || !canExport || !printReady) return null;
  return (
    <ChunkErrorBoundary locale={prefs.locale} onReloadApp={onReloadApp}>
      <Suspense fallback={null}>
        <PrintSheet
          chart={res}
          title={displayChartTitle}
          birthDate={editor.birthDate}
          birthTime={editor.birthTime}
          calendar={editor.calendar}
          offsetStr={formatOffsetStr(editor.utcOffsetMinutes)}
          placeStr={displayPlace}
          anonymize={anonymize}
          chartSlots={prefs.chartSlots}
          chartStyle={prefs.chartStyle}
          retroStyle={prefs.retroStyle}
          layers={prefs.layers}
          locale={prefs.locale}
          terminology={prefs.terminology}
          nowJdUt={nowJd}
          sunriseStr={sunriseStr}
          sunsetStr={sunsetStr}
          yogaReport={yogaReport}
          yogaCountByLensSign={yogaCountByLensSign}
          notes={editor.notes}
          timeCorridorMin={timeCorridorMin}
          tzUncertainty={tzUncertainty}
          showChalitCusps={showChalitCusps}
        />
      </Suspense>
    </ChunkErrorBoundary>
  );
}

interface AppOverlaysProps {
  prefs: ReturnType<typeof useUiPreferences>;
  editor: ReturnType<typeof useChartEditor>;
  res: FullChartResult | undefined;
  yogaReport: ChartYogaReport | null;
  nowJd: number;
  event: EventSelection;
  eventClock: EventTime;
  timeCorridorMin: number;
  anonymize: boolean;
  dirty: boolean;
  savedChartsCount: number;
  storageHealth: StorageHealthState;
  pwaInstall: PwaInstallState;
  updateSnapshot: AppUpdateSnapshot;
  selectedGraha: CelestialBody | null;
  onSelectGraha: (body: CelestialBody | null) => void;
  selectedGrahaYogaChips: InspectorYogaChip[];
  mobileSheetOpen: boolean;
  mobileSheetRef: RefObject<HTMLDivElement | null>;
  onReturnToMobileChart: () => void;
  aiModalOpen: boolean;
  onCloseAiModal: () => void;
  settingsModalOpen: boolean;
  onCloseSettingsModal: () => void;
  installModalOpen: boolean;
  onCloseInstallModal: () => void;
  onToggleLayer: (key: keyof ChartLayers) => void;
  onRequestStorageProtection: () => void;
  onOpenInstall: () => void;
  onExportJson: () => void;
  onImportJsonClick: () => void;
  onCheckUpdates: () => Promise<void>;
  onSaveAndUpdate: () => Promise<void>;
  onReloadApp: () => void;
  epheSyncBanner: boolean;
  epheFraction: number | undefined;
  dayOpen: boolean;
  pediaOpen: boolean;
  toast: ToastState | null;
  onClearToast: () => void;
  showToast: ShowToastFn;
}

export function AppOverlays({
  prefs,
  editor,
  res,
  yogaReport,
  nowJd,
  event,
  eventClock,
  timeCorridorMin,
  anonymize,
  dirty,
  savedChartsCount,
  storageHealth,
  pwaInstall,
  updateSnapshot,
  selectedGraha,
  onSelectGraha,
  selectedGrahaYogaChips,
  mobileSheetOpen,
  mobileSheetRef,
  onReturnToMobileChart,
  aiModalOpen,
  onCloseAiModal,
  settingsModalOpen,
  onCloseSettingsModal,
  installModalOpen,
  onCloseInstallModal,
  onToggleLayer,
  onRequestStorageProtection,
  onOpenInstall,
  onExportJson,
  onImportJsonClick,
  onCheckUpdates,
  onSaveAndUpdate,
  onReloadApp,
  epheSyncBanner,
  epheFraction,
  dayOpen,
  pediaOpen,
  toast,
  onClearToast,
  showToast,
}: AppOverlaysProps) {
  const { locale, terminology, layout } = prefs;

  return (
    <>
      {/* MOBILE BOTTOM SHEET FOR SELECTED GRAHA INSPECTOR */}
      {mobileSheetOpen && res && selectedGraha && (
        <div
          className="mobile-sheet-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label={locale === 'ru' ? 'Досье грахи' : 'Graha Dossier'}
          onClick={() => onSelectGraha(null)}
        >
          <div ref={mobileSheetRef} className="mobile-sheet" onClick={(e) => e.stopPropagation()}>
            <GrahaInspector
              chart={res}
              selectedGraha={selectedGraha}
              views={prefs.chartSlots}
              locale={locale}
              terminology={terminology}
              retroStyle={prefs.retroStyle}
              onSelectGraha={onSelectGraha}
              onShowOnChart={onReturnToMobileChart}
              onClose={() => onSelectGraha(null)}
              grahaYogas={selectedGrahaYogaChips}
              showChartHighlightHint={!prefs.dismissedHints.chartHighlight}
              onDismissChartHighlightHint={prefs.dismissChartHighlightHint}
            />
          </div>
        </div>
      )}

      {/* CODE-SPLIT MODALS */}
      {res && aiModalOpen && (
        <ChunkErrorBoundary
          modal
          locale={locale}
          onReloadApp={onReloadApp}
          onDismiss={onCloseAiModal}
        >
          <Suspense fallback={null}>
            <AskAiModal
              open={aiModalOpen}
              onClose={onCloseAiModal}
              chart={res}
              yogaReport={yogaReport}
              meta={{
                name: editor.chartName,
                calendar: editor.calendar,
                corridorMinutes: timeCorridorMin,
                ...(event.time !== null
                  ? { eventLocalTime: eventClock.targetJd === null ? '' : event.time }
                  : {}),
                ...(eventClock.offset !== null ? { eventOffsetMinutes: eventClock.offset } : {}),
                localDateTime: editor.localDateTimeIso,
                locationName: editor.locationName,
                utcOffsetMinutes: editor.utcOffsetMinutes,
              }}
              nowJdUt={nowJd}
              hideIdentity={anonymize}
              locale={locale}
              terminology={terminology}
              onToast={(msg) => showToast(msg)}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {settingsModalOpen && (
        <ChunkErrorBoundary
          modal
          locale={locale}
          onReloadApp={onReloadApp}
          onDismiss={onCloseSettingsModal}
        >
          <Suspense fallback={null}>
            <CalcSettingsModal
              open={settingsModalOpen}
              onClose={onCloseSettingsModal}
              config={editor.calcConfig}
              onChangeConfig={editor.setCalcConfig}
              calendar={editor.calendar}
              onChangeCalendar={editor.setCalendar}
              experienceMode={prefs.experienceMode}
              onChangeExperienceMode={prefs.setExperienceMode}
              showChakrasTable={prefs.showChakrasTable}
              onChangeShowChakrasTable={prefs.setShowChakrasTable}
              chartStyle={prefs.chartStyle}
              onChangeChartStyle={prefs.setChartStyle}
              retroStyle={prefs.retroStyle}
              onChangeRetroStyle={prefs.setRetroStyle}
              layers={prefs.layers}
              onToggleLayer={onToggleLayer}
              theme={prefs.theme}
              onChangeTheme={prefs.setTheme}
              locale={locale}
              onChangeLocale={prefs.setLocale}
              terminology={terminology}
              onChangeTerminology={prefs.setTerminology}
              termHints={prefs.termHints}
              onChangeTermHints={prefs.setTermHints}
              desktopLayout={prefs.desktopLayout}
              canToggleDesktopLayout={layout.canToggleDesktopLayout}
              onChangeDesktopLayout={prefs.setDesktopLayout}
              storageSection={
                storageHealth.status ? (
                  <StorageStatusCard
                    variant="full"
                    status={storageHealth.status}
                    standalone={pwaInstall.standalone}
                    canNativeInstall={pwaInstall.canNativeInstall}
                    canShowInstallGuide={pwaInstall.canShowInstallGuide}
                    totalChartsCount={savedChartsCount}
                    ownChartsCount={storageHealth.ownCount}
                    unbackedCount={storageHealth.unbackedCount}
                    lastBackupAt={storageHealth.lastBackupAt}
                    locale={locale}
                    onRequestProtection={onRequestStorageProtection}
                    onOpenInstall={() => {
                      onCloseSettingsModal();
                      onOpenInstall();
                    }}
                    onExportBackup={onExportJson}
                    onImportBackup={onImportJsonClick}
                  />
                ) : undefined
              }
              appVersionSection={
                <AppVersionCard
                  locale={locale}
                  snapshot={updateSnapshot}
                  hasUnsavedEdits={dirty}
                  knowledgeTermsCount={KNOWLEDGE_COUNTS.entries}
                  treatisesCount={KNOWLEDGE_COUNTS.treatises}
                  famousChartsCount={FAMOUS_CHARTS_COUNT}
                  onCheckUpdates={onCheckUpdates}
                  onApplyUpdate={() => void sharedAppUpdater.applyUpdate()}
                  onSaveAndUpdate={onSaveAndUpdate}
                  onForceRefreshCache={async () => {
                    const ok = await sharedAppUpdater.forceRefreshAppShell();
                    if (!ok && typeof navigator !== 'undefined' && navigator.onLine === false) {
                      showToast(
                        locale === 'ru'
                          ? 'Нет сети — сброс кэша оболочки отключён, чтобы сохранить офлайн-доступ'
                          : 'Offline — shell cache refresh is disabled to protect offline access',
                      );
                    }
                  }}
                />
              }
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {installModalOpen && (
        <ChunkErrorBoundary
          modal
          locale={locale}
          onReloadApp={onReloadApp}
          onDismiss={onCloseInstallModal}
        >
          <Suspense fallback={null}>
            <PwaInstallModal
              open={installModalOpen}
              onClose={onCloseInstallModal}
              platform={pwaInstall.platform}
              macSafari={pwaInstall.macSafari}
              canNativeInstall={pwaInstall.canNativeInstall}
              ownChartsCount={storageHealth.ownCount}
              locale={locale}
              onNativeInstall={() => void pwaInstall.promptNativeInstall()}
              onExportBackup={onExportJson}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      <PwaUpdateBanner
        locale={locale}
        snapshot={updateSnapshot}
        hasUnsavedEdits={dirty}
        onApplyUpdate={() => void sharedAppUpdater.applyUpdate()}
        onSaveAndUpdate={onSaveAndUpdate}
      />

      {/* QUIET BACKGROUND DE441 EPHEMERIS UPGRADE PILL */}
      {res && epheSyncBanner && !dayOpen && !pediaOpen && (
        <div className="ephe-sync-pill no-print tabular" role="status">
          <span className="ephe-sync-glyph" aria-hidden="true">
            ✦
          </span>
          <span>
            {locale === 'ru' ? 'Уточнение DE441' : 'Refining DE441'} ·{' '}
            {Math.round((epheFraction ?? 0) * 100)}%
          </span>
        </div>
      )}

      {/* TOAST WITH OPTIONAL UNDO */}
      {toast && (
        <div className="toast no-print" role="status" aria-live="polite" aria-atomic="true">
          <span>{toast.message}</span>
          {toast.undoLabel && toast.onUndo && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                const fn = toast.onUndo;
                onClearToast();
                fn?.();
              }}
            >
              {toast.undoLabel}
            </button>
          )}
        </div>
      )}
    </>
  );
}
