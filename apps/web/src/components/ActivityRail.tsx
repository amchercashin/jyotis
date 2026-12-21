import {
  BookOpen,
  Columns4,
  Database,
  Eye,
  EyeOff,
  LayoutGrid,
  Link2,
  PenLine,
  Printer,
  SlidersHorizontal,
  Sparkles,
  Sunrise,
} from 'lucide-react';
import { type Locale, UI_TEXT } from '../i18n/terms.ts';
import type { AppUpdateSnapshot } from '../services/appUpdater.ts';
import type { DesktopLayoutPreference } from '../services/layoutMode.ts';
import type { ExperienceMode } from '../services/uiPrefs.ts';
import type { DrawerTab } from '../utils/chartHelpers.ts';
import { ModeSwitch } from './ModeSwitch.tsx';

interface ActivityRailProps {
  locale: Locale;
  experienceMode: ExperienceMode;
  onChangeExperienceMode: (next: ExperienceMode) => void;
  canSwitchMode?: boolean;
  activeDrawer: DrawerTab;
  onToggleDrawer: (tab: Exclude<DrawerTab, null>) => void;
  savedChartsCount: number;
  hasDbAttentionDot: boolean;
  hasChart: boolean;
  onOpenAi: () => void;
  anonymize: boolean;
  onToggleAnonymize: () => void;
  onShareLink: () => void;
  onPrint: (() => void) | undefined;
  canToggleDesktopLayout: boolean;
  desktopLayout: DesktopLayoutPreference;
  onToggleDesktopLayout: () => void;
  pediaOpen: boolean;
  onDay: () => void;
  onOpenPedia: () => void;
  isCustomPreset: boolean;
  updateSnapshot: AppUpdateSnapshot;
  onOpenSettings: () => void;
  calcVersion?: string;
  computeMs?: number;
}

export function ActivityRail({
  locale,
  experienceMode,
  onChangeExperienceMode,
  canSwitchMode = true,
  activeDrawer,
  onToggleDrawer,
  savedChartsCount,
  hasDbAttentionDot,
  hasChart,
  onOpenAi,
  anonymize,
  onToggleAnonymize,
  onShareLink,
  onPrint,
  canToggleDesktopLayout,
  desktopLayout,
  onToggleDesktopLayout,
  pediaOpen,
  onDay,
  onOpenPedia,
  isCustomPreset,
  updateSnapshot,
  onOpenSettings,
  calcVersion,
  computeMs,
}: ActivityRailProps) {
  const t = UI_TEXT[locale];

  return (
    <nav
      className="activity-rail desktop-only no-print"
      aria-label={locale === 'ru' ? 'Навигация по рабочему столу' : 'Workspace navigation'}
    >
      <div
        className="rail-brand"
        title={`${t.appTitle} · ${t.subtitle}${calcVersion ? ` · Swiss Ephemeris ${calcVersion}` : ''}${computeMs !== undefined ? ` · ${computeMs.toFixed(1)} ms` : ''}`}
      >
        <img src={`${import.meta.env.BASE_URL}icon.svg`} alt={t.appTitle} className="brand-mark" />
      </div>

      <ModeSwitch
        mode={experienceMode}
        onChange={onChangeExperienceMode}
        locale={locale}
        className="mode-switch-rail"
        disabled={!canSwitchMode}
      />

      <button
        type="button"
        className={`rail-btn ${activeDrawer === 'input' ? 'active' : ''}`}
        onClick={() => onToggleDrawer('input')}
        title={
          locale === 'ru'
            ? 'Изменить текущую карту или создать новую'
            : 'Edit the current chart or create a new one'
        }
        aria-label={locale === 'ru' ? 'Ввод — данные карты' : 'Input — birth data'}
        aria-pressed={activeDrawer === 'input'}
      >
        <PenLine size={16.5} />
        <span>{t.railInput}</span>
      </button>

      <button
        type="button"
        className={`rail-btn ${activeDrawer === 'db' ? 'active' : ''} ${
          hasDbAttentionDot ? 'has-dot' : ''
        }`}
        onClick={() => onToggleDrawer('db')}
        title={`${t.myChartsTab} · ${t.libraryTab}`}
        aria-label={t.chartsDb}
        aria-pressed={activeDrawer === 'db'}
      >
        <Database size={16.5} />
        <span>{t.railDb}</span>
        <span className="rail-count tabular">{savedChartsCount}</span>
        {hasDbAttentionDot && (
          <span className="sr-only">
            {locale === 'ru' ? 'Есть напоминание о резервной копии' : 'Backup reminder'}
          </span>
        )}
      </button>

      <button
        type="button"
        className="rail-btn"
        onClick={onDay}
        title={locale === 'ru' ? 'Панчанга на день' : 'Daily panchanga'}
      >
        <Sunrise size={16.5} />
        <span>{locale === 'ru' ? 'День' : 'Day'}</span>
      </button>
      <div className="rail-divider" />

      <button
        type="button"
        className="rail-btn rail-ai-btn"
        onClick={onOpenAi}
        disabled={!hasChart}
        title={t.askAi}
        aria-label={t.askAi}
      >
        <Sparkles size={16.5} />
        <span>{t.railAi}</span>
      </button>

      <button
        type="button"
        className={`rail-btn ${anonymize ? 'active' : ''}`}
        onClick={onToggleAnonymize}
        title={anonymize ? t.showIdentity : t.anonymize}
        aria-label={
          anonymize ? `${locale === 'ru' ? 'Скрыто' : 'Hidden'} — ${t.showIdentity}` : t.anonymize
        }
        aria-pressed={anonymize}
      >
        {anonymize ? <EyeOff size={16.5} /> : <Eye size={16.5} />}
        <span>{anonymize ? (locale === 'ru' ? 'Скрыто' : 'Hidden') : t.railAnon}</span>
      </button>

      <button
        type="button"
        className="rail-btn"
        disabled={!hasChart}
        onClick={onShareLink}
        title={t.shareLink}
        aria-label={t.shareLink}
      >
        <Link2 size={16.5} />
        <span>{t.railShare}</span>
      </button>

      <button
        type="button"
        className="rail-btn"
        onClick={onPrint}
        disabled={!onPrint}
        title={
          locale === 'ru'
            ? 'Печать / PDF · A4 · D-1, D-9, Чандра, D-10 и разбор карты'
            : 'Print / PDF · A4 · D-1, D-9, Chandra, D-10 and chart analysis'
        }
        aria-label={t.printA4}
      >
        <Printer size={16.5} />
        <span>{t.railPrint}</span>
      </button>

      <div className="rail-spacer" />

      {canToggleDesktopLayout && (
        <button
          type="button"
          className={`rail-btn rail-layout-btn ${desktopLayout === 'panorama' ? 'active' : ''}`}
          onClick={onToggleDesktopLayout}
          title={desktopLayout === 'panorama' ? t.switchToStudioHint : t.switchToPanoramaHint}
          aria-label={desktopLayout === 'panorama' ? t.switchToStudioHint : t.switchToPanoramaHint}
          aria-pressed={desktopLayout === 'panorama'}
        >
          {desktopLayout === 'panorama' ? <Columns4 size={16.5} /> : <LayoutGrid size={16.5} />}
          <span>{desktopLayout === 'panorama' ? t.railLayout1x4 : t.railLayout2x2}</span>
        </button>
      )}

      <button
        type="button"
        className={`rail-btn ${pediaOpen ? 'active' : ''}`}
        onClick={onOpenPedia}
        title={t.pediaTitle}
        aria-label={`${t.railPedia}: ${t.pediaTitle}`}
        aria-pressed={pediaOpen}
      >
        <BookOpen size={16.5} />
        <span>{t.railPedia}</span>
      </button>

      <button
        type="button"
        className={`rail-btn ${
          isCustomPreset || updateSnapshot.updateAvailable || updateSnapshot.updatedInOtherTab
            ? 'has-dot'
            : ''
        }`}
        onClick={onOpenSettings}
        title={t.calcSettingsTitle}
        aria-label={
          locale === 'ru'
            ? `${t.railSettings} — ${t.calcSettingsTitle}`
            : `Settings — ${t.calcSettingsTitle}`
        }
      >
        <SlidersHorizontal size={16.5} />
        <span>{t.railSettings}</span>
        {(isCustomPreset || updateSnapshot.updateAvailable || updateSnapshot.updatedInOtherTab) && (
          <span className="sr-only">{locale === 'ru' ? 'Есть уведомление' : 'Notification'}</span>
        )}
      </button>
    </nav>
  );
}
