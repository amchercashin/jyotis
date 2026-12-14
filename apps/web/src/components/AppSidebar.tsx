import type { SavedChartRecord } from '@jyotish/core';
import type { TimezoneResolution } from '@jyotish/geo';
import { lazy, Suspense } from 'react';
import type { FamousChartEntry } from '../data/roddenMeta.ts';
import type { useChartEditor } from '../hooks/useChartEditor.ts';
import type { useChartHydration } from '../hooks/useChartHydration.ts';
import type { PwaInstallState } from '../hooks/usePwaInstall.ts';
import type { StorageHealthState } from '../hooks/useStorageHealth.ts';
import type { useUiPreferences } from '../hooks/useUiPreferences.ts';
import type { DrawerTab, MobileSection } from '../utils/chartHelpers.ts';
import { ChunkErrorBoundary } from './ChunkErrorBoundary.tsx';

export const loadBirthDataDrawer = () =>
  import('./BirthDataDrawer.tsx').then((m) => ({ default: m.BirthDataDrawer }));
const loadChartsDbDrawer = () =>
  import('./ChartsDbDrawer.tsx').then((m) => ({ default: m.ChartsDbDrawer }));

const BirthDataDrawer = lazy(loadBirthDataDrawer);
const ChartsDbDrawer = lazy(loadChartsDbDrawer);

export interface AppSidebarProps {
  prefs: ReturnType<typeof useUiPreferences>;
  editor: ReturnType<typeof useChartEditor>;
  hydration: ReturnType<typeof useChartHydration>;
  storageHealth: StorageHealthState;
  pwaInstall: PwaInstallState;
  activeDrawer: DrawerTab;
  onCloseDrawer: () => void;
  mobileSection: MobileSection;
  mobileDbTab: 'data' | 'saved' | 'library';
  onChangeMobileDbTab: (tab: 'data' | 'saved' | 'library') => void;
  incomplete: boolean;
  anonymize: boolean;
  displayChartTitle: string;
  saveBlocked: boolean;
  zoneProblem: string | null;
  tzResolution: TimezoneResolution | null;
  tzCompactSummary: string | undefined;
  tzExplanation: string | undefined;
  tzSourceLabel: string | undefined;
  onDateValidity: (valid: boolean) => void;
  onTimeValidity: (valid: boolean) => void;
  onToggleIdentity: () => void;
  canLeaveChart: () => boolean;
  onSaveChart: () => void;
  onExportJhd: () => void;
  onRequestStorageProtection: () => void;
  onOpenInstall: () => void;
  onImportJhdClick: () => void;
  onExportJson: () => void;
  onImportJsonClick: () => void;
  onSelectSavedChart: (record: SavedChartRecord) => void;
  onDeleteChart: (record: SavedChartRecord) => void;
  onOpenFamousChart: (entry: FamousChartEntry) => void;
  onSaveFamousToMyCharts: (entry: FamousChartEntry) => void;
  onReloadApp: () => void;
}

export function AppSidebar({
  prefs,
  editor,
  hydration,
  storageHealth,
  pwaInstall,
  activeDrawer,
  onCloseDrawer,
  mobileSection,
  mobileDbTab,
  onChangeMobileDbTab,
  incomplete,
  anonymize,
  displayChartTitle,
  saveBlocked,
  zoneProblem,
  tzResolution,
  tzCompactSummary,
  tzExplanation,
  tzSourceLabel,
  onDateValidity,
  onTimeValidity,
  onToggleIdentity,
  canLeaveChart,
  onSaveChart,
  onExportJhd,
  onRequestStorageProtection,
  onOpenInstall,
  onImportJhdClick,
  onExportJson,
  onImportJsonClick,
  onSelectSavedChart,
  onDeleteChart,
  onOpenFamousChart,
  onSaveFamousToMyCharts,
  onReloadApp,
}: AppSidebarProps) {
  const { locale, terminology, layout, effectiveDrawerPinned } = prefs;
  const isMobileViewport = layout.isMobileViewport;
  const showBirthDrawer = isMobileViewport
    ? mobileSection === 'db' && mobileDbTab === 'data'
    : activeDrawer === 'input' || incomplete;
  const showDbDrawer = isMobileViewport
    ? mobileSection === 'db' && mobileDbTab !== 'data'
    : activeDrawer === 'db';

  return (
    <>
      {activeDrawer && !effectiveDrawerPinned && (
        <div className="drawer-backdrop desktop-only" onClick={onCloseDrawer} aria-hidden="true" />
      )}

      <aside
        className={`sidebar-col ${mobileSection !== 'db' ? 'mobile-hide' : ''} ${
          activeDrawer
            ? effectiveDrawerPinned
              ? 'drawer-pinned-open'
              : 'drawer-overlay-open'
            : 'desktop-closed'
        }`}
      >
        {isMobileViewport && mobileSection === 'db' && (
          <div
            className="mobile-db-tabs"
            role="group"
            aria-label={locale === 'ru' ? 'Данные и база карт' : 'Birth data and chart library'}
          >
            {(
              [
                ['data', locale === 'ru' ? 'Данные' : 'Birth data'],
                ['saved', locale === 'ru' ? 'Сохранённые' : 'Saved'],
                ['library', locale === 'ru' ? 'Библиотека' : 'Library'],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                className={`mobile-db-tab ${mobileDbTab === tab ? 'active' : ''}`}
                aria-pressed={mobileDbTab === tab}
                onClick={() => {
                  onChangeMobileDbTab(tab);
                  if (tab !== 'data') hydration.setDbView(tab);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {showBirthDrawer && (
          <ChunkErrorBoundary locale={locale} onReloadApp={onReloadApp}>
            <Suspense
              fallback={
                <div className="panel" style={{ padding: 12 }} role="status">
                  {locale === 'ru' ? 'Загрузка формы…' : 'Loading form…'}
                </div>
              }
            >
              <BirthDataDrawer
                locale={locale}
                isMobileViewport={isMobileViewport}
                canPinDrawer={layout.canPinDrawer}
                drawerPinned={prefs.drawerPinned}
                onTogglePinDrawer={() => prefs.setDrawerPinned((p) => !p)}
                onCloseDrawer={onCloseDrawer}
                onNewChart={() => {
                  if (canLeaveChart()) editor.handleNewChart();
                }}
                anonymize={anonymize}
                onShowIdentity={onToggleIdentity}
                displayChartTitle={displayChartTitle}
                activeId={editor.activeId}
                formResetSeq={editor.formResetSeq}
                hidden={!isMobileViewport && activeDrawer !== 'input'}
                onDateValidity={onDateValidity}
                onTimeValidity={onTimeValidity}
                saveBlocked={saveBlocked}
                zoneProblem={zoneProblem}
                chartName={editor.chartName}
                onChangeChartName={editor.setChartName}
                birthDate={editor.birthDate}
                onChangeBirthDate={editor.setBirthDate}
                birthTime={editor.birthTime}
                onChangeBirthTime={editor.setBirthTime}
                birthYear={editor.birthYear}
                calendar={editor.calendar}
                onChangeCalendar={editor.setCalendar}
                effectiveDateFormatId={prefs.effectiveDateFormatId}
                effectiveClockFormat={prefs.effectiveClockFormat}
                onCycleEnDateFormat={prefs.handleCycleEnDateFormat}
                onToggleClockFormat={prefs.handleToggleClockFormat}
                locationName={editor.locationName}
                locationCarriedOver={editor.locationCarriedOver}
                regionCode={editor.regionCode}
                latitude={editor.latitude}
                longitude={editor.longitude}
                latText={editor.latText}
                onChangeLatText={editor.setLatText}
                lonText={editor.lonText}
                onChangeLonText={editor.setLonText}
                latFocusedRef={editor.latFocusedRef}
                lonFocusedRef={editor.lonFocusedRef}
                onManualCoordsChange={editor.handleManualCoordsChange}
                ianaTimezone={editor.ianaTimezone}
                utcOffsetMinutes={editor.utcOffsetMinutes}
                onChangeUtcOffsetMinutes={editor.setUtcOffsetMinutes}
                offsetText={editor.offsetText}
                onChangeOffsetText={editor.setOffsetText}
                offsetFocusedRef={editor.offsetFocusedRef}
                isManualOffset={editor.isManualOffset}
                onChangeIsManualOffset={editor.setIsManualOffset}
                tzResolution={tzResolution}
                tzCompactSummary={
                  anonymize && !editor.isManualOffset ? undefined : tzCompactSummary
                }
                tzExplanation={tzExplanation}
                tzSourceLabel={tzSourceLabel}
                cityQuery={editor.cityQuery}
                onChangeCityQuery={editor.setCityQuery}
                cityResults={editor.cityResults}
                cityDropdownOpen={editor.cityDropdownOpen}
                onChangeCityDropdownOpen={editor.setCityDropdownOpen}
                cityActiveIdx={editor.cityActiveIdx}
                onChangeCityActiveIdx={editor.setCityActiveIdx}
                citiesIndexing={editor.citiesIndexing}
                citiesError={editor.citiesError}
                onRetryCitiesIndex={editor.retryCitiesIndex}
                osmSearching={editor.osmSearching}
                onSelectCity={editor.handleSelectCity}
                onSearchOsm={() => void editor.handleSearchOsm()}
                onScheduleCloseCityDropdown={editor.scheduleCloseCityDropdown}
                folder={editor.folder}
                onChangeFolder={editor.setFolder}
                existingFolders={hydration.existingFolders}
                tagsInput={editor.tagsInput}
                onChangeTagsInput={editor.setTagsInput}
                onSaveChart={onSaveChart}
                onExportJhd={onExportJhd}
              />
            </Suspense>
          </ChunkErrorBoundary>
        )}

        {showDbDrawer && (
          <ChunkErrorBoundary locale={locale} onReloadApp={onReloadApp}>
            <Suspense
              fallback={
                <div className="panel" style={{ padding: 12 }} role="status">
                  {locale === 'ru' ? 'Загрузка базы карт…' : 'Loading chart library…'}
                </div>
              }
            >
              <ChartsDbDrawer
                hideViewTabs={isMobileViewport}
                clockFormat={prefs.effectiveClockFormat}
                dateFormat={prefs.effectiveDateFormatId}
                locale={locale}
                terminology={terminology}
                canPinDrawer={layout.canPinDrawer}
                drawerPinned={prefs.drawerPinned}
                onTogglePinDrawer={() => prefs.setDrawerPinned((p) => !p)}
                onCloseDrawer={onCloseDrawer}
                dbView={hydration.dbView}
                onChangeDbView={hydration.setDbView}
                anonymize={anonymize}
                activeId={editor.activeId}
                savedCharts={hydration.savedCharts}
                filteredSaved={anonymize ? hydration.savedCharts : hydration.filteredSaved}
                savedChartIds={hydration.savedChartIds}
                dbFilter={hydration.dbFilter}
                onChangeDbFilter={hydration.setDbFilter}
                famousLibrary={hydration.famousLibrary}
                famousById={hydration.famousById}
                filteredLibrary={hydration.filteredLibrary}
                libraryFilter={hydration.libraryFilter}
                onChangeLibraryFilter={hydration.setLibraryFilter}
                libraryCategory={hydration.libraryCategory}
                onChangeLibraryCategory={hydration.setLibraryCategory}
                libraryOnlyVerified={hydration.libraryOnlyVerified}
                onToggleLibraryOnlyVerified={() => hydration.setLibraryOnlyVerified((v) => !v)}
                storageStatus={storageHealth.status}
                standalone={pwaInstall.standalone}
                canNativeInstall={pwaInstall.canNativeInstall}
                canShowInstallGuide={pwaInstall.canShowInstallGuide}
                ownChartsCount={storageHealth.ownCount}
                unbackedCount={storageHealth.unbackedCount}
                lastBackupAt={storageHealth.lastBackupAt}
                onRequestStorageProtection={onRequestStorageProtection}
                onOpenInstall={onOpenInstall}
                onImportJhdClick={onImportJhdClick}
                onExportJson={onExportJson}
                onImportJsonClick={onImportJsonClick}
                pinnedCharts={prefs.pinnedCharts}
                onToggleChartPin={prefs.toggleChartPin}
                onSelectSavedChart={onSelectSavedChart}
                onDeleteChart={onDeleteChart}
                onOpenFamousChart={onOpenFamousChart}
                onSaveFamousToMyCharts={onSaveFamousToMyCharts}
              />
            </Suspense>
          </ChunkErrorBoundary>
        )}
      </aside>
    </>
  );
}
