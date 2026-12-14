import {
  encodeChartToHash,
  isValidIsoLocalDateTime,
  parseJhdFile,
  type SavedChartRecord,
  STORAGE_SCHEMA_VERSION,
  serializeToJhd,
  toAutoLocalDateTime,
} from '@jyotish/core';
import type { TimezoneResolution } from '@jyotish/geo';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { type FamousChartEntry, famousChartToSavedRecord } from '../data/roddenMeta.ts';
import { type Locale, UI_TEXT } from '../i18n/terms.ts';
import { sharedAppUpdater } from '../services/appUpdater.ts';
import { channelTitle } from '../services/channel.ts';
import {
  ChartSaveConflictError,
  chartRepository,
  createChartId,
  isUntouchedDemoChart,
} from '../services/chartDb.ts';
import { clearChartDraft } from '../services/chartDraft.ts';
import { safeCopyText } from '../services/clipboard.ts';
import { lookupTimezoneByCoords } from '../services/geoService.ts';
import {
  buildPrintDocumentTitle,
  type DrawerTab,
  downloadTextFile,
  getLocalTodayDateStr,
  type MobileSection,
  makeRecordDraftSignature,
} from '../utils/chartHelpers.ts';
import type { useChartEditor } from './useChartEditor.ts';
import type { usePwaInstall } from './usePwaInstall.ts';
import type { useStorageHealth } from './useStorageHealth.ts';

type EditorApi = ReturnType<typeof useChartEditor>;
type StorageHealthApi = ReturnType<typeof useStorageHealth>;
type PwaInstallApi = ReturnType<typeof usePwaInstall>;

export type ShowToastFn = (
  message: string,
  opts?: { undoLabel?: string; onUndo?: () => void; ms?: number },
) => void;

export interface UseChartPersistenceParams {
  locale: Locale;
  anonymize: boolean;
  displayChartTitle: string;
  editor: EditorApi;
  tzResolution: TimezoneResolution | null;
  saveBlocked: boolean;
  canExport: boolean;
  zoneProblem: string | null;
  incomplete: boolean;
  timeShiftActive: boolean;
  savedCharts: SavedChartRecord[];
  setSavedCharts: Dispatch<SetStateAction<SavedChartRecord[]>>;
  setStorageError: Dispatch<SetStateAction<string | null>>;
  storageHealth: StorageHealthApi;
  pwaInstall: PwaInstallApi;
  setInstallModalOpen: Dispatch<SetStateAction<boolean>>;
  activeIdRef: MutableRefObject<string>;
  draftRef: MutableRefObject<string>;
  dirtyRef: MutableRefObject<boolean>;
  effectiveDrawerPinned: boolean;
  setActiveDrawer: Dispatch<SetStateAction<DrawerTab>>;
  switchMobileSection: (sec: MobileSection) => void;
  printReady: boolean;
  setPrintReady: Dispatch<SetStateAction<boolean>>;
  loadPrintSheet: () => Promise<unknown>;
  showToast: ShowToastFn;
}

export function useChartPersistence({
  locale,
  anonymize,
  displayChartTitle,
  editor,
  tzResolution,
  saveBlocked,
  canExport,
  zoneProblem,
  incomplete,
  timeShiftActive,
  savedCharts,
  setSavedCharts,
  setStorageError,
  storageHealth,
  pwaInstall,
  setInstallModalOpen,
  activeIdRef,
  draftRef,
  dirtyRef,
  effectiveDrawerPinned,
  setActiveDrawer,
  switchMobileSection,
  printReady,
  setPrintReady,
  loadPrintSheet,
  showToast,
}: UseChartPersistenceParams) {
  const t = UI_TEXT[locale];

  const canLeaveChart = () =>
    !dirtyRef.current ||
    window.confirm(
      locale === 'ru'
        ? 'В текущей карте есть несохранённые изменения. Продолжить без сохранения?'
        : 'The current chart has unsaved changes. Continue without saving?',
    );

  const handleSaveChart = async (): Promise<boolean> => {
    if (saveBlocked) {
      showToast(
        zoneProblem ??
          (timeShiftActive
            ? locale === 'ru'
              ? 'Пробный сдвиг времени не применён. Нажмите «Применить к карте» или «Сбросить».'
              : 'The time-shift preview is not applied. Click “Apply to chart” or “Reset”.'
            : incomplete
              ? locale === 'ru'
                ? 'Проверьте дату и время рождения'
                : 'Check the birth date and time'
              : locale === 'ru'
                ? 'Расчёт ещё не завершён'
                : 'Calculation is still in progress'),
      );
      return false;
    }
    const ru = locale === 'ru';
    try {
      const currentRecord = editor.buildCurrentRecord(tzResolution);
      let saved: SavedChartRecord;
      try {
        saved = await chartRepository.save(currentRecord, {
          expectedUpdatedAt: editor.savedUpdatedAt,
        });
      } catch (err) {
        if (!(err instanceof ChartSaveConflictError)) throw err;
        const existing = err.existing;
        // Another tab saved exactly this content: converge instead of making a copy.
        if (
          existing &&
          !existing.deletedAt &&
          makeRecordDraftSignature(existing) === editor.currentDraftSignature
        ) {
          const list = await chartRepository.list();
          setStorageError(null);
          setSavedCharts(list);
          editor.setSavedDraftSignature(makeRecordDraftSignature(existing));
          editor.setSavedUpdatedAt(existing.updatedAt);
          if (activeIdRef.current === existing.id) clearChartDraft();
          showToast(
            ru
              ? 'Карта уже сохранена в другой вкладке'
              : 'This chart was already saved in another tab',
          );
          return true;
        }
        const makeCopy = window.confirm(
          ru
            ? 'Карта изменена или удалена в другой вкладке.\n\nНажмите «ОК», чтобы сохранить ваши правки отдельной копией. «Отмена» — оставить черновик без сохранения.'
            : 'This chart was changed or deleted in another tab.\n\nPress OK to save your edits as a separate copy. Cancel leaves the draft unsaved.',
        );
        if (!makeCopy) {
          showToast(
            ru
              ? 'Сохранение отменено. Черновик остался на устройстве.'
              : 'Save cancelled. Your draft is kept on this device.',
            { ms: 6000 },
          );
          return false;
        }
        const suffix = ru ? ' (копия)' : ' (copy)';
        const baseName = (currentRecord.name || t.unnamed).slice(0, 200 - suffix.length);
        const copy: SavedChartRecord = {
          ...currentRecord,
          id: createChartId(),
          name: baseName + suffix,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const copied = await chartRepository.save(copy, { expectedUpdatedAt: null });
        const list = await chartRepository.list();
        setStorageError(null);
        setSavedCharts(list);
        // A user could have switched charts while the copy was being saved;
        // never yank them away from the newer active chart.
        if (activeIdRef.current === currentRecord.id) {
          editor.loadChartIntoEditor(copied);
          clearChartDraft();
        }
        showToast(
          anonymize
            ? ru
              ? 'Правки сохранены отдельной копией'
              : 'Your edits were saved as a separate copy'
            : ru
              ? `Сохранено отдельной копией: «${copied.name}»`
              : `Saved as a separate copy: “${copied.name}”`,
          { ms: 6000 },
        );
        return true;
      }
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      if (activeIdRef.current === saved.id) {
        if (!editor.chartName.trim() && draftRef.current === editor.currentDraftSignature) {
          editor.setChartName(saved.name);
        }
        editor.setSavedDraftSignature(makeRecordDraftSignature(saved));
        editor.setSavedUpdatedAt(saved.updatedAt);
        // Only clear the draft when it still represents exactly what was saved;
        // edits made while the save was in flight stay as a draft.
        if (draftRef.current === editor.currentDraftSignature) clearChartDraft();
      }
      showToast(
        anonymize
          ? ru
            ? 'Карта сохранена локально'
            : 'Chart saved locally'
          : ru
            ? `Карта «${saved.name}» сохранена локально`
            : `Saved "${saved.name}" locally`,
      );
      return draftRef.current === editor.currentDraftSignature;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
      showToast(ru ? `Не удалось сохранить карту: ${msg}` : `Failed to save chart: ${msg}`, {
        ms: 5000,
      });
      return false;
    }
  };

  const handleSaveAndApplyUpdate = async () => {
    const ok = await handleSaveChart();
    if (ok) {
      void sharedAppUpdater.applyUpdate();
    }
  };

  const handleCheckForUpdates = async () => {
    const snap = await sharedAppUpdater.checkForUpdates({ manual: true });
    if (snap.status === 'up_to_date') {
      showToast(locale === 'ru' ? 'Установлена последняя версия Jyotish' : 'Jyotish is up to date');
    } else if (snap.status === 'offline') {
      showToast(
        locale === 'ru'
          ? 'Нет сети — проверка обновлений недоступна'
          : 'Offline — cannot check for updates',
      );
    } else if (snap.updateAvailable || snap.updatedInOtherTab) {
      showToast(
        locale === 'ru'
          ? 'Найдена новая версия Jyotish — нажмите «Обновить»'
          : 'New version of Jyotish found — click Update',
      );
    }
  };

  const handleSaveFamousToMyCharts = async (entry: FamousChartEntry) => {
    try {
      const rec = famousChartToSavedRecord(entry, locale);
      const saved = await chartRepository.save(rec);
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      showToast(anonymize ? t.addedToMyChartsToast : `${t.addedToMyChartsToast}: «${saved.name}»`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
      showToast(msg, { ms: 5000 });
    }
  };

  const openSavedChart = (record: SavedChartRecord) => {
    if (record.id !== editor.activeId) {
      if (!canLeaveChart()) return;
      editor.loadChartIntoEditor(record);
    }
    switchMobileSection('charts');
    if (!effectiveDrawerPinned) setActiveDrawer(null);
  };

  const handleOpenFamousChart = (entry: FamousChartEntry) => {
    if (!canLeaveChart()) return;
    const existingSaved = savedCharts.find((c) => c.id === entry.id);
    if (existingSaved && !isUntouchedDemoChart(existingSaved)) {
      editor.loadChartIntoEditor(existingSaved);
    } else {
      editor.loadChartIntoEditor(famousChartToSavedRecord(entry, locale));
    }
    switchMobileSection('charts');
    if (!effectiveDrawerPinned) setActiveDrawer(null);
  };

  const handleDeleteChart = async (rec: SavedChartRecord) => {
    if (rec.id === editor.activeId && !canLeaveChart()) return;
    try {
      await chartRepository.softDelete(rec.id, { expectedUpdatedAt: rec.updatedAt });
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      if (rec.id === activeIdRef.current && draftRef.current === editor.currentDraftSignature) {
        if (list[0]) editor.loadChartIntoEditor(list[0]);
        else editor.handleNewChart();
      }
      showToast(anonymize ? t.deletedToast : `${t.deletedToast}: «${rec.name}»`, {
        undoLabel: t.undo,
        ms: 5200,
        onUndo: () => {
          void (async () => {
            try {
              await chartRepository.restore(rec);
              const refreshed = await chartRepository.list();
              setSavedCharts(refreshed);
              showToast(t.restoredToast);
            } catch (undoErr) {
              showToast(undoErr instanceof Error ? undoErr.message : String(undoErr));
            }
          })();
        },
      });
    } catch (err) {
      if (err instanceof ChartSaveConflictError) {
        const refreshed = await chartRepository.list().catch(() => null);
        if (refreshed) {
          setSavedCharts(refreshed);
          setStorageError(null);
        }
        showToast(
          locale === 'ru'
            ? 'Карта изменена в другой вкладке — список обновлён. Повторите удаление.'
            : 'The chart changed in another tab — the list was refreshed. Try deleting again.',
          { ms: 6000 },
        );
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
      showToast(msg, { ms: 5000 });
    }
  };

  const handleImportJhd = async (file: File) => {
    try {
      if (file.size > 1024 * 1024) {
        throw new Error(
          locale === 'ru'
            ? 'Файл .jhd слишком большой (максимум 1 МБ)'
            : '.jhd file is too large (max 1 MB)',
        );
      }
      const text = await file.text();
      const parsed = parseJhdFile(text, file.name);
      const detectedTz = await lookupTimezoneByCoords(
        parsed.coordinates.latitude,
        parsed.coordinates.longitude,
      );
      const rec: SavedChartRecord = {
        id: createChartId(),
        schemaVersion: STORAGE_SCHEMA_VERSION,
        name: parsed.name,
        localDateTime: parsed.localDateTime,
        calendar: 'auto',
        locationName:
          [parsed.locationName, parsed.countryName].filter(Boolean).join(', ') || 'JHora Import',
        coordinates: parsed.coordinates,
        ianaTimezone: detectedTz,
        utcOffsetMinutes: parsed.utcOffsetMinutes,
        isManualOffset: true,
        tags: ['jhd'],
        notes: `${locale === 'ru' ? 'Импортировано из' : 'Imported from'} ${file.name}`,
        presetId: editor.calcConfig.presetId,
        ...(editor.calcConfig.presetId === 'custom' ? { calcConfig: editor.calcConfig } : {}),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const saved = await chartRepository.save(rec);
      const list = await chartRepository.list();
      setSavedCharts(list);
      const keptDraft = dirtyRef.current || draftRef.current !== editor.currentDraftSignature;
      if (!keptDraft) editor.loadChartIntoEditor(saved);
      showToast(
        keptDraft
          ? locale === 'ru'
            ? 'Карта добавлена в базу. Черновик остался открыт.'
            : 'Chart imported. Your draft is still open.'
          : locale === 'ru'
            ? 'Карта из .jhd открыта'
            : 'Opened .jhd chart',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JHD parse error');
    }
  };

  const handleExportJhd = () => {
    if (saveBlocked) return;
    const portable = toAutoLocalDateTime(editor.localDateTimeIso, editor.calendar);
    if (!isValidIsoLocalDateTime(portable)) {
      showToast(locale === 'ru' ? 'Дата вне диапазона .jhd' : 'Date is outside the .jhd range');
      return;
    }
    const jhd = serializeToJhd({
      calendar: editor.calendar,
      localDateTime: editor.localDateTimeIso,
      utcOffsetMinutes: editor.utcOffsetMinutes,
      coordinates: {
        latitude: editor.latitude,
        longitude: editor.longitude,
        ...(editor.elevationMeters !== undefined
          ? { elevationMeters: editor.elevationMeters }
          : {}),
      },
      hideIdentity: anonymize,
      locationName: editor.locationName,
      ...(editor.countryCode && !anonymize ? { countryName: editor.countryCode } : {}),
    });
    const safeName = (anonymize ? 'native' : editor.chartName).replace(
      /[^a-zA-Zа-яА-ЯёЁ0-9_-]+/g,
      '_',
    );
    downloadTextFile(`${safeName}.jhd`, jhd);
    if (portable !== editor.localDateTimeIso) {
      showToast(
        `${locale === 'ru' ? 'Дата для календаря .jhd · ' : 'Date in the .jhd calendar · '}${portable.slice(0, 10)}`,
      );
    }
  };

  const handleExportJson = async () => {
    if (
      anonymize &&
      !window.confirm(
        locale === 'ru'
          ? 'Полная резервная копия включает имена, места и заметки всех сохранённых карт. Скачать её на это устройство?'
          : 'A full backup includes names, places and notes for all saved charts. Download it to this device?',
      )
    ) {
      return;
    }
    try {
      const json = await chartRepository.exportJson();
      downloadTextFile(
        `jyotish-backup-${getLocalTodayDateStr()}.json`,
        json,
        'application/json;charset=utf-8',
      );
      storageHealth.recordBackupExport();
      showToast(locale === 'ru' ? 'JSON-бэкап карт сохранён' : 'JSON chart backup downloaded');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JSON export error', { ms: 5000 });
    }
  };

  const handleImportJson = async (file: File) => {
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error(
          locale === 'ru'
            ? 'Файл бэкапа слишком большой (максимум 10 МБ)'
            : 'Backup file is too large (max 10 MB)',
        );
      }
      const hadOwnBefore = storageHealth.ownCount > 0;
      const text = await file.text();
      const result = await chartRepository.importJson(
        text,
        locale,
        dirtyRef.current ? activeIdRef.current : undefined,
      );
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      storageHealth.recordBackupImport(hadOwnBefore);

      const updatedActive = result.records.find((r) => r.id === editor.activeId);
      if (!dirtyRef.current && draftRef.current === editor.currentDraftSignature) {
        const next = updatedActive ?? (!hadOwnBefore ? result.records[0] : undefined);
        if (next) editor.loadChartIntoEditor(next);
      }

      const details =
        locale === 'ru'
          ? [
              result.added > 0 ? `новых: ${result.added}` : '',
              result.copies > 0 ? `из них отдельных копий: ${result.copies}` : '',
              result.updated > 0 ? `обновлено: ${result.updated}` : '',
              result.skipped > 0 ? `пропущено: ${result.skipped}` : '',
            ]
              .filter(Boolean)
              .join(', ')
          : [
              result.added > 0 ? `${result.added} added` : '',
              result.copies > 0 ? `including ${result.copies} separate copies` : '',
              result.updated > 0 ? `${result.updated} updated` : '',
              result.skipped > 0 ? `${result.skipped} skipped` : '',
            ]
              .filter(Boolean)
              .join(', ');

      showToast(
        locale === 'ru'
          ? `Импортировано карт: ${result.imported}${details ? ` (${details})` : ''}`
          : `Imported ${result.imported} chart(s)${details ? ` (${details})` : ''}`,
        { ms: 4500 },
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JSON import error', { ms: 5000 });
    }
  };

  const handleRequestStorageProtection = async () => {
    const next = await storageHealth.requestStorageProtection();
    if (next === 'protected') {
      showToast(locale === 'ru' ? 'Защита от автоочистки включена' : 'Persistent storage enabled');
    } else if (!pwaInstall.standalone) {
      showToast(
        locale === 'ru'
          ? 'Браузер не включил защиту. Установка как приложения (PWA) или закладка помогает — держите JSON-бэкап.'
          : 'Browser did not grant persistence. Installing as a PWA or bookmarking helps — keep a JSON backup.',
        { ms: 5200 },
      );
    } else {
      showToast(
        locale === 'ru'
          ? 'Браузер не подтвердил защиту — держите свежий JSON-бэкап.'
          : 'Browser did not confirm persistence — keep a fresh JSON backup.',
        { ms: 4800 },
      );
    }
  };

  const handleOpenInstall = () => {
    if (pwaInstall.canNativeInstall && pwaInstall.platform !== 'ios') {
      void pwaInstall.promptNativeInstall().then((outcome) => {
        if (outcome === null) setInstallModalOpen(true);
      });
      return;
    }
    setInstallModalOpen(true);
  };

  const handleShareLink = async () => {
    if (!canExport) return;
    const hash = encodeChartToHash(editor.buildCurrentRecord(tzResolution), anonymize, locale);
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    const ok = await safeCopyText(url);
    showToast(ok ? t.copiedLinkToast : t.clipboardErrorToast);
  };

  const handlePrint = () => {
    if (!canExport) return;
    const triggerPrint = () => {
      const prevTitle = document.title;
      document.title = buildPrintDocumentTitle(
        displayChartTitle,
        editor.birthDate,
        anonymize,
        locale,
      );
      window.print();
      window.setTimeout(() => {
        if (document.title !== prevTitle) {
          document.title = channelTitle(UI_TEXT[locale].pageTitle, locale);
        }
      }, 300);
    };

    if (printReady) {
      triggerPrint();
      return;
    }
    void loadPrintSheet()
      .then(() => {
        setPrintReady(true);
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => triggerPrint());
        });
      })
      .catch(() => {
        showToast(
          locale === 'ru'
            ? 'Не удалось загрузить модуль печати — возможно, вышло обновление приложения'
            : 'Failed to load print module — try refreshing the app',
          { ms: 5000 },
        );
      });
  };

  return {
    canLeaveChart,
    handleSaveChart,
    handleSaveAndApplyUpdate,
    handleCheckForUpdates,
    handleSaveFamousToMyCharts,
    openSavedChart,
    handleOpenFamousChart,
    handleDeleteChart,
    handleImportJhd,
    handleExportJhd,
    handleExportJson,
    handleImportJson,
    handleRequestStorageProtection,
    handleOpenInstall,
    handleShareLink,
    handlePrint,
  };
}
