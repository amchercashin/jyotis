import type { SavedChartRecord } from '@jyotish/core';
import './chartsDbDrawer.css';
import { BookmarkPlus, Check, FileUp, Folder, Pin, PinOff, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  FAMOUS_CHART_CATEGORIES,
  FAMOUS_CHARTS_COUNT,
  type FamousChartCategory,
  type FamousChartEntry,
} from '../data/roddenMeta.ts';
import { formatRashiName, type Locale, type TerminologyStyle, UI_TEXT } from '../i18n/terms.ts';
import type { StorageStatus } from '../services/storageProtection.ts';
import { type DbPanelTab, formatOffsetStr, splitIsoLocal } from '../utils/chartHelpers.ts';
import {
  type ClockFormat,
  type DateFormatId,
  formatIsoDateForDisplay,
  formatIsoTimeForDisplay,
  getDateFormatSpec,
} from '../utils/dateTimeInput.ts';
import { HoverTooltip } from './HoverTooltip.tsx';
import { RoddenBadge } from './RoddenBadge.tsx';
import { StorageStatusCard } from './StorageStatusCard.tsx';
import { Term } from './Term.tsx';

interface ChartsDbDrawerProps {
  locale: Locale;
  terminology: TerminologyStyle;
  clockFormat: ClockFormat;
  dateFormat: DateFormatId;
  canPinDrawer: boolean;
  drawerPinned: boolean;
  onTogglePinDrawer: () => void;
  onCloseDrawer: () => void;
  dbView: DbPanelTab;
  onChangeDbView: (v: DbPanelTab) => void;
  anonymize: boolean;
  activeId: string;
  savedCharts: SavedChartRecord[];
  filteredSaved: SavedChartRecord[];
  savedChartIds: Set<string>;
  pinnedCharts: readonly string[];
  onToggleChartPin: (id: string) => void;
  dbFilter: string;
  onChangeDbFilter: (v: string) => void;
  famousLibrary: readonly FamousChartEntry[] | null;
  famousById: ReadonlyMap<string, FamousChartEntry>;
  filteredLibrary: FamousChartEntry[];
  libraryFilter: string;
  onChangeLibraryFilter: (v: string) => void;
  libraryCategory: 'all' | FamousChartCategory;
  onChangeLibraryCategory: (v: 'all' | FamousChartCategory) => void;
  libraryOnlyVerified: boolean;
  onToggleLibraryOnlyVerified: () => void;
  storageStatus: StorageStatus | null;
  standalone: boolean;
  canNativeInstall: boolean;
  canShowInstallGuide: boolean;
  ownChartsCount: number;
  unbackedCount: number;
  lastBackupAt: Date | null;
  onRequestStorageProtection: () => void;
  onOpenInstall: () => void;
  onImportJhdClick: () => void;
  onExportJson: () => void;
  onImportJsonClick: () => void;
  onNewChart: () => void;
  onSelectSavedChart: (rec: SavedChartRecord) => void;
  onDeleteChart: (rec: SavedChartRecord) => void;
  onOpenFamousChart: (entry: FamousChartEntry) => void;
  onSaveFamousToMyCharts: (entry: FamousChartEntry) => void;
  /** The mobile parent renders the tabs alongside the birth data form. */
  hideViewTabs?: boolean;
}

export function ChartsDbDrawer({
  locale,
  terminology,
  clockFormat,
  dateFormat,
  canPinDrawer,
  drawerPinned,
  onTogglePinDrawer,
  onCloseDrawer,
  dbView,
  onChangeDbView,
  anonymize,
  activeId,
  savedCharts,
  filteredSaved,
  savedChartIds,
  pinnedCharts,
  onToggleChartPin,
  dbFilter,
  onChangeDbFilter,
  famousLibrary,
  famousById,
  filteredLibrary,
  libraryFilter,
  onChangeLibraryFilter,
  libraryCategory,
  onChangeLibraryCategory,
  libraryOnlyVerified,
  onToggleLibraryOnlyVerified,
  storageStatus,
  standalone,
  canNativeInstall,
  canShowInstallGuide,
  ownChartsCount,
  unbackedCount,
  lastBackupAt,
  onRequestStorageProtection,
  onOpenInstall,
  onImportJhdClick,
  onExportJson,
  onImportJsonClick,
  onNewChart,
  onSelectSavedChart,
  onDeleteChart,
  onOpenFamousChart,
  onSaveFamousToMyCharts,
  hideViewTabs = false,
}: ChartsDbDrawerProps) {
  const t = UI_TEXT[locale];
  const [folderFilter, setFolderFilter] = useState<string>('__all__');
  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const c of savedCharts) {
      if (c.folder?.trim()) set.add(c.folder.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, locale));
  }, [savedCharts, locale]);
  const hasUnfoldered = useMemo(() => savedCharts.some((c) => !c.folder?.trim()), [savedCharts]);
  const visibleSaved = useMemo(() => {
    if (anonymize || folderFilter === '__all__') return filteredSaved;
    if (folderFilter === '__none__') return filteredSaved.filter((c) => !c.folder?.trim());
    return filteredSaved.filter((c) => (c.folder?.trim() ?? '') === folderFilter);
  }, [anonymize, folderFilter, filteredSaved]);
  const spec = getDateFormatSpec(dateFormat, locale);
  const dateOf = (iso: string) => formatIsoDateForDisplay(iso.slice(0, 10), spec);
  const timestamp = (iso: string) => {
    const { time } = splitIsoLocal(iso);
    const clock = formatIsoTimeForDisplay(time, clockFormat);
    const meridiem = clockFormat === '12h' ? ` ${clock.meridiem}` : '';
    return `${dateOf(iso)} ${clock.text}${meridiem}`;
  };

  return (
    <div className="panel drawer-panel drawer-db-panel">
      {!hideViewTabs && (
        <div className="db-head">
          <div className="chip-group db-view-tabs" role="group" aria-label={t.chartsDb}>
            <button
              type="button"
              aria-pressed={dbView === 'saved'}
              className={`chip ${dbView === 'saved' ? 'active' : ''}`}
              onClick={() => onChangeDbView('saved')}
            >
              {t.myChartsTab} ({savedCharts.length})
            </button>
            <button
              type="button"
              aria-pressed={dbView === 'library'}
              className={`chip ${dbView === 'library' ? 'active' : ''}`}
              onClick={() => onChangeDbView('library')}
            >
              {t.libraryTab} ({famousLibrary?.length ?? FAMOUS_CHARTS_COUNT})
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {canPinDrawer && (
              <button
                type="button"
                className={`btn btn-icon desktop-only ${drawerPinned ? 'btn-active' : ''}`}
                style={{ padding: '3px 5px' }}
                onClick={onTogglePinDrawer}
                title={drawerPinned ? t.unpinPanel : t.pinPanel}
                aria-label={drawerPinned ? t.unpinPanel : t.pinPanel}
                aria-pressed={drawerPinned}
              >
                {drawerPinned ? <PinOff size={13.5} /> : <Pin size={13.5} />}
              </button>
            )}
            <button
              type="button"
              className="btn btn-icon desktop-only"
              style={{ padding: '3px 5px' }}
              onClick={onCloseDrawer}
              title={t.close}
              aria-label={t.close}
            >
              <X size={13.5} />
            </button>
          </div>
        </div>
      )}

      {dbView === 'saved' ? (
        <>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
            <button
              type="button"
              className="btn"
              style={{ padding: '3px 7px', fontSize: 11.2 }}
              onClick={onImportJhdClick}
              title={t.importJhd}
            >
              <FileUp size={11} /> .jhd
            </button>
            <button
              type="button"
              className="btn"
              style={{ padding: '3px 7px', fontSize: 11.2 }}
              onClick={onExportJson}
              title={t.exportJson}
            >
              ↓ {locale === 'ru' ? 'Бэкап' : 'Backup'}
            </button>
            <button
              type="button"
              className="btn"
              style={{ padding: '3px 7px', fontSize: 11.2 }}
              onClick={onImportJsonClick}
              title={
                locale === 'ru'
                  ? 'Восстановить из JSON. Разные версии карты сохранятся отдельно.'
                  : 'Restore from JSON. Different versions of a chart are kept separately.'
              }
            >
              ↑ {locale === 'ru' ? 'Восстановить' : 'Restore'}
            </button>
          </div>

          {storageStatus && (
            <StorageStatusCard
              variant="compact"
              status={storageStatus}
              standalone={standalone}
              canNativeInstall={canNativeInstall}
              canShowInstallGuide={canShowInstallGuide}
              totalChartsCount={savedCharts.length}
              ownChartsCount={ownChartsCount}
              unbackedCount={unbackedCount}
              lastBackupAt={lastBackupAt}
              locale={locale}
              onRequestProtection={onRequestStorageProtection}
              onOpenInstall={onOpenInstall}
              onExportBackup={onExportJson}
              onImportBackup={onImportJsonClick}
            />
          )}

          <input
            className="input db-filter-input"
            aria-label={locale === 'ru' ? 'Поиск по сохранённым картам' : 'Search saved charts'}
            placeholder={
              locale === 'ru'
                ? 'Поиск по имени, папке, городу, тегам...'
                : 'Search name, folder, city, tags...'
            }
            value={anonymize ? '' : dbFilter}
            disabled={anonymize}
            onChange={(e) => onChangeDbFilter(e.target.value)}
          />

          {!anonymize && folders.length > 0 && (
            <div
              className="db-folder-chips"
              role="group"
              aria-label={locale === 'ru' ? 'Фильтр по папкам' : 'Filter by folder'}
            >
              <button
                type="button"
                className={`chip ${folderFilter === '__all__' ? 'active' : ''}`}
                onClick={() => setFolderFilter('__all__')}
                aria-pressed={folderFilter === '__all__'}
              >
                {locale === 'ru' ? 'Все' : 'All'} ({savedCharts.length})
              </button>
              {folders.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`chip ${folderFilter === f ? 'active' : ''}`}
                  onClick={() => setFolderFilter(f)}
                  aria-pressed={folderFilter === f}
                >
                  <Folder size={10.5} /> {f}
                </button>
              ))}
              {hasUnfoldered && (
                <button
                  type="button"
                  className={`chip ${folderFilter === '__none__' ? 'active' : ''}`}
                  onClick={() => setFolderFilter('__none__')}
                  aria-pressed={folderFilter === '__none__'}
                >
                  {locale === 'ru' ? 'Без папки' : 'No folder'}
                </button>
              )}
            </div>
          )}

          <div className="saved-list">
            <button type="button" className="saved-new" onClick={onNewChart}>
              <Plus size={15} aria-hidden="true" />
              {t.newChart}
            </button>
            {!visibleSaved.length && (
              <div className="lib-empty">
                {savedCharts.length
                  ? locale === 'ru'
                    ? 'Совпадений нет'
                    : 'No matching charts'
                  : locale === 'ru'
                    ? 'Здесь появятся сохранённые карты'
                    : 'Saved charts will appear here'}
              </div>
            )}
            {visibleSaved.map((c) => {
              const pinned = pinnedCharts.includes(c.id);
              const pinLabel =
                locale === 'ru'
                  ? pinned
                    ? 'Убрать из закладок'
                    : 'В закладки'
                  : pinned
                    ? 'Remove bookmark'
                    : 'Bookmark';
              const rawLib = !anonymize ? famousById.get(c.id) : undefined;
              const libEntry =
                rawLib &&
                c.localDateTime === rawLib.localDateTime &&
                Math.abs(c.coordinates.latitude - rawLib.coordinates.latitude) < 1e-3 &&
                Math.abs(c.coordinates.longitude - rawLib.coordinates.longitude) < 1e-3
                  ? rawLib
                  : undefined;
              const suffix = ` (${c.localDateTime.slice(11, 16)})`;
              const name = anonymize
                ? t.native
                : libEntry && c.name.endsWith(suffix)
                  ? c.name.slice(0, -suffix.length)
                  : c.name;
              const when = timestamp(c.localDateTime);
              const place =
                !anonymize && c.locationName ? c.locationName : formatOffsetStr(c.utcOffsetMinutes);
              const copy = c.id.startsWith('backup-')
                ? locale === 'ru'
                  ? ' · из копии'
                  : ' · backup copy'
                : '';
              const description = `${name + copy} · ${when} · ${place}`;
              return (
                <div key={c.id} className={`saved-item ${c.id === activeId ? 'active' : ''}`}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="lib-item-head">
                      <button
                        type="button"
                        className="saved-item-name"
                        title={description}
                        aria-label={description}
                        aria-current={c.id === activeId ? 'true' : undefined}
                        onClick={() => onSelectSavedChart(c)}
                      >
                        {name}
                      </button>
                      {libEntry && <RoddenBadge entry={libEntry} locale={locale} />}
                    </div>
                    <div className="saved-item-sub tabular">
                      {when}
                      {copy} · {place}
                    </div>
                    {!anonymize && (
                      <div className="saved-tags">
                        {c.folder?.trim() && (
                          <span className="saved-folder-badge">
                            <Folder size={10} /> {c.folder.trim()}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`btn chart-pin ${pinned ? 'btn-active' : ''}`}
                          aria-label={`${pinLabel} · ${name}`}
                          aria-pressed={pinned}
                          title={pinLabel}
                          onClick={() => onToggleChartPin(c.id)}
                        >
                          {pinned ? <Check size={13} /> : <BookmarkPlus size={13} />}
                          {locale === 'ru'
                            ? pinned
                              ? 'В закладках'
                              : 'В закладки'
                            : pinned
                              ? 'Bookmarked'
                              : 'Bookmark'}
                        </button>
                        {c.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="tag-pill">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon"
                    style={{ border: 'none', background: 'transparent', padding: 4 }}
                    title={locale === 'ru' ? 'Удалить карту' : 'Delete chart'}
                    aria-label={(locale === 'ru' ? 'Удалить карту · ' : 'Delete chart · ') + name}
                    onClick={() => onDeleteChart(c)}
                  >
                    <Trash2 size={13} color="var(--muted)" />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <input
            className="input db-filter-input"
            aria-label={t.librarySearchPlaceholder}
            placeholder={t.librarySearchPlaceholder}
            value={libraryFilter}
            onChange={(e) => onChangeLibraryFilter(e.target.value)}
          />

          <div className="lib-filters">
            {FAMOUS_CHART_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`lib-filter-pill ${libraryCategory === cat.id ? 'active' : ''}`}
                onClick={() => onChangeLibraryCategory(cat.id)}
                aria-pressed={libraryCategory === cat.id}
              >
                {locale === 'ru' ? cat.labelRu : cat.labelEn}
              </button>
            ))}
            <span className="lib-verified-group">
              <HoverTooltip
                title={t.onlyVerifiedFilter}
                content={t.onlyVerifiedTooltip}
                delayMs={150}
                width={240}
              >
                <button
                  type="button"
                  className={`lib-filter-pill ${libraryOnlyVerified ? 'active' : ''}`}
                  aria-pressed={libraryOnlyVerified}
                  onClick={onToggleLibraryOnlyVerified}
                >
                  {t.onlyVerifiedFilter}
                </button>
              </HoverTooltip>
              <Term
                id="concept.rodden_scale"
                variant="badge"
                showBadgeIcon
                className="rodden-scale-info-btn"
                hoverTip={{
                  title:
                    locale === 'ru'
                      ? 'Шкала достоверности Родден (AA–DD)'
                      : 'Rodden Rating Scale (AA–DD)',
                  content:
                    locale === 'ru'
                      ? 'Международный стандарт оценки точности времени рождения. Нажмите, чтобы увидеть всю шкалу и открыть справку в Джйотишпедии.'
                      : 'International standard for birth-time source reliability. Click to view all tiers and open Jyotishpedia.',
                  delayMs: 140,
                  width: 265,
                }}
                align="right"
                width={356}
              >
                {locale === 'ru' ? 'Шкала' : 'Scale'}
              </Term>
            </span>
          </div>

          <div className="saved-list lib-list">
            {!famousLibrary ? (
              <div className="lib-empty">
                {locale === 'ru' ? 'Загрузка карт…' : 'Loading charts…'}
              </div>
            ) : filteredLibrary.length === 0 ? (
              <div className="lib-empty">{t.libraryEmpty}</div>
            ) : (
              filteredLibrary.map((entry) => {
                const isSaved = savedChartIds.has(entry.id);
                const entryName = locale === 'ru' ? entry.nameRu : entry.nameEn;
                const entryPlace = locale === 'ru' ? entry.locationNameRu : entry.locationNameEn;
                const entrySummary = locale === 'ru' ? entry.summaryRu : entry.summaryEn;
                const lagnaLabel = formatRashiName(entry.lagnaSignIndex, locale, terminology);
                return (
                  <div
                    key={entry.id}
                    className={`saved-item lib-item ${entry.id === activeId ? 'active' : ''}`}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="lib-item-head">
                        <button
                          type="button"
                          className="saved-item-name"
                          title={`${entryName} · ${timestamp(entry.localDateTime)} · ${entryPlace}`}
                          aria-current={entry.id === activeId ? 'true' : undefined}
                          onClick={() => onOpenFamousChart(entry)}
                        >
                          {entryName}
                        </button>
                        <RoddenBadge entry={entry} locale={locale} />
                      </div>
                      <div className="saved-item-sub tabular">
                        {dateOf(entry.localDateTime)} · {lagnaLabel} · {entryPlace}
                      </div>
                      <div className="lib-item-summary">{entrySummary}</div>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-icon lib-save-btn ${isSaved ? 'is-saved' : ''}`}
                      style={{ border: 'none', background: 'transparent', padding: 4 }}
                      title={isSaved ? t.inMyCharts : t.addToMyCharts}
                      aria-label={`${isSaved ? t.inMyCharts : t.addToMyCharts} · ${entryName}`}
                      disabled={isSaved}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSaveFamousToMyCharts(entry);
                      }}
                    >
                      {isSaved ? (
                        <Check size={13.5} color="var(--benefic)" />
                      ) : (
                        <BookmarkPlus size={13.5} color="var(--muted)" />
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="lib-footer-hint">{t.libraryFooterHint}</div>
        </>
      )}
    </div>
  );
}
