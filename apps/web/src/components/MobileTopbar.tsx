import type { ReactNode } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  Link2,
  Moon,
  MoreHorizontal,
  Printer,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sunrise,
  Sun,
} from 'lucide-react';
import {
  UI_TEXT,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import type { AppUpdateSnapshot } from '../services/appUpdater.ts';
import type { Platform } from '../services/storageProtection.ts';
import type { Theme } from '../services/uiPrefs.ts';
import { formatOffsetStr, type MobileSection } from '../utils/chartHelpers.ts';
import { InfoPopover } from './InfoPopover.tsx';

interface MobileTopbarProps {
  mobileSection: MobileSection;
  displayChartTitle: string;
  birthDate: string;
  birthTime: string;
  utcOffsetMinutes: number;
  displayPlace: string;
  landscapeBadge?: ReactNode;
  hasChart: boolean;
  dirty?: boolean;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onCloseMobileMenu: () => void;
  locale: Locale;
  onChangeLocale: (next: Locale) => void;
  terminology: TerminologyStyle;
  onChangeTerminology: (next: TerminologyStyle) => void;
  retroStyle: RetrogradeStyle;
  onChangeRetroStyle: (next: RetrogradeStyle) => void;
  theme: Theme;
  onToggleTheme: () => void;
  anonymize: boolean;
  onToggleAnonymize: () => void;
  updateSnapshot: AppUpdateSnapshot;
  canShowInstallGuide: boolean;
  platform: Platform;
  onDay: () => void;
  experienceMode: 'astrologer' | 'simple';
  onToggleExperienceMode: () => void;
  onOpenAi: () => void;
  onOpenPedia: () => void;
  onOpenSettings: () => void;
  onShareLink: () => void;
  onOpenInstall: () => void;
  onPrint: () => void;
}

export function MobileTopbar({
  mobileSection,
  displayChartTitle,
  birthDate,
  birthTime,
  utcOffsetMinutes,
  displayPlace,
  landscapeBadge,
  hasChart,
  dirty = false,
  mobileMenuOpen,
  onToggleMobileMenu,
  onCloseMobileMenu,
  locale,
  onChangeLocale,
  terminology,
  onChangeTerminology,
  retroStyle,
  onChangeRetroStyle,
  theme,
  onToggleTheme,
  anonymize,
  onToggleAnonymize,
  updateSnapshot,
  canShowInstallGuide,
  platform,
  onDay,
  experienceMode,
  onToggleExperienceMode,
  onOpenAi,
  onOpenPedia,
  onOpenSettings,
  onShareLink,
  onOpenInstall,
  onPrint,
}: MobileTopbarProps) {
  const t = UI_TEXT[locale];
  const showActiveChartTitle = mobileSection !== 'db';
  const contextLabel = locale === 'ru' ? 'Данные открытой карты' : 'Current chart details';

  return (
    <header className="topbar mobile-topbar no-print">
      <div className={showActiveChartTitle ? 'brand current-chart' : 'brand'}>
        <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="brand-mark" />
        <div style={{ minWidth: 0 }}>
          <div className="brand-title">{showActiveChartTitle ? displayChartTitle : t.appTitle}</div>
          {showActiveChartTitle && (
            <div
              style={{
                fontSize: 10.5,
                color: 'var(--muted)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
              className="tabular"
            >
              {birthDate} {birthTime}
            </div>
          )}
        </div>
        {dirty && (
          <span
            className="mobile-dirty-badge no-print"
            role="status"
            aria-label={locale === 'ru' ? 'Есть несохранённые изменения' : 'Unsaved changes'}
            style={{
              marginLeft: 2,
              padding: '2px 6px',
              borderRadius: 999,
              border: '1px solid var(--warn-border)',
              background: 'var(--warn-bg)',
              color: 'var(--warn-ink)',
              fontSize: 10,
              fontWeight: 600,
              lineHeight: 1.3,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            ● {locale === 'ru' ? 'Не сохранено' : 'Unsaved'}
          </span>
        )}
        {showActiveChartTitle && (
          <InfoPopover title={contextLabel} ariaLabel={contextLabel}>
            <strong>{displayChartTitle}</strong>
            <div className="tabular">
              {birthDate} {birthTime} · {formatOffsetStr(utcOffsetMinutes)}
            </div>
            {displayPlace && <div>{displayPlace}</div>}
          </InfoPopover>
        )}
      </div>

      {mobileSection === 'charts' && landscapeBadge}
      <div className="topbar-actions">
        <button type="button" className="btn" onClick={onDay}>
          <Sunrise size={15} /> {locale === 'ru' ? 'День' : 'Day'}
        </button>

        <div className="overflow-anchor">
          <button
            type="button"
            className={`btn btn-icon ${mobileMenuOpen ? 'btn-active' : ''}`}
            aria-label={t.more}
            aria-expanded={mobileMenuOpen}
            aria-haspopup="menu"
            onClick={onToggleMobileMenu}
          >
            <MoreHorizontal size={16} />
          </button>

          {mobileMenuOpen && (
            <div className="overflow-menu">
              <button
                type="button"
                className="btn"
                disabled={!hasChart}
                onClick={() => {
                  onCloseMobileMenu();
                  onToggleExperienceMode();
                }}
              >
                {experienceMode === 'simple'
                  ? locale === 'ru'
                    ? 'Режим астролога'
                    : 'Astrologer mode'
                  : locale === 'ru'
                    ? 'Простой режим'
                    : 'Simple mode'}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!hasChart}
                onClick={() => {
                  onCloseMobileMenu();
                  onOpenAi();
                }}
              >
                <Sparkles size={14} /> {t.askAi}
              </button>
              <div className="overflow-row">
                <span>{locale === 'ru' ? 'Язык' : 'Language'}</span>
                <div className="chip-group">
                  <button
                    type="button"
                    className={`chip ${locale === 'ru' ? 'active' : ''}`}
                    onClick={() => onChangeLocale('ru')}
                  >
                    RU
                  </button>
                  <button
                    type="button"
                    className={`chip ${locale === 'en' ? 'active' : ''}`}
                    onClick={() => onChangeLocale('en')}
                  >
                    EN
                  </button>
                </div>
              </div>

              <div className="overflow-row">
                <span>{locale === 'ru' ? 'Термины' : 'Terms'}</span>
                <div className="chip-group">
                  <button
                    type="button"
                    className={`chip ${terminology === 'localized' ? 'active' : ''}`}
                    title={t.termsLocalizedHint}
                    onClick={() => onChangeTerminology('localized')}
                  >
                    {t.termsLocalized}
                  </button>
                  <button
                    type="button"
                    className={`chip ${terminology === 'sanskrit' ? 'active' : ''}`}
                    title={t.termsSanskritHint}
                    onClick={() => onChangeTerminology('sanskrit')}
                  >
                    {t.termsSanskrit}
                  </button>
                </div>
              </div>

              <div className="overflow-row">
                <span>{locale === 'ru' ? 'Ретро' : 'Retro'}</span>
                <div className="chip-group">
                  <button
                    type="button"
                    className={`chip ${retroStyle === 'parentheses' ? 'active' : ''}`}
                    onClick={() => onChangeRetroStyle('parentheses')}
                  >
                    (Sa)
                  </button>
                  <button
                    type="button"
                    className={`chip ${retroStyle === 'index_r' ? 'active' : ''}`}
                    onClick={() => onChangeRetroStyle('index_r')}
                  >
                    Sa<sup style={{ fontSize: '0.72em' }}>R</sup>
                  </button>
                  <button
                    type="button"
                    className={`chip ${retroStyle === 'rx' ? 'active' : ''}`}
                    onClick={() => onChangeRetroStyle('rx')}
                  >
                    Sa&#8201;℞
                  </button>
                </div>
              </div>

              <div className="overflow-row">
                <span>{locale === 'ru' ? 'Тема' : 'Theme'}</span>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '4px 9px', fontSize: 12 }}
                  onClick={onToggleTheme}
                >
                  {theme === 'paper' ? <Moon size={13} /> : <Sun size={13} />}
                  <span>
                    {theme === 'paper'
                      ? locale === 'ru'
                        ? 'Тёмная'
                        : 'Dark'
                      : locale === 'ru'
                        ? 'Светлая'
                        : 'Light'}
                  </span>
                </button>
              </div>

              <button
                type="button"
                className="btn"
                style={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => {
                  onCloseMobileMenu();
                  onOpenPedia();
                }}
              >
                <BookOpen size={14} />
                <span>{t.pediaTitle}</span>
              </button>

              <button
                type="button"
                className="btn"
                style={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => {
                  onCloseMobileMenu();
                  onOpenSettings();
                }}
              >
                <SlidersHorizontal size={14} />
                <span>{t.calcSettingsTitle}</span>
                {(updateSnapshot.updateAvailable || updateSnapshot.updatedInOtherTab) && (
                  <span className="badge warn" style={{ marginLeft: 'auto', fontSize: 10.2 }}>
                    {locale === 'ru' ? 'Обновление' : 'Update'}
                  </span>
                )}
              </button>

              <button
                type="button"
                className={`btn ${anonymize ? 'btn-active' : ''}`}
                style={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => {
                  onToggleAnonymize();
                  onCloseMobileMenu();
                }}
              >
                {anonymize ? <EyeOff size={14} /> : <Eye size={14} />}
                <span>{anonymize ? t.showIdentity : t.anonymize}</span>
              </button>

              <button
                type="button"
                className="btn"
                style={{ width: '100%', justifyContent: 'flex-start' }}
                disabled={!hasChart}
                onClick={() => {
                  onCloseMobileMenu();
                  onShareLink();
                }}
              >
                <Link2 size={14} />
                <span>{t.shareLink}</span>
              </button>

              {canShowInstallGuide && (
                <button
                  type="button"
                  className="btn"
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => {
                    onCloseMobileMenu();
                    onOpenInstall();
                  }}
                >
                  <Smartphone size={14} />
                  <span>
                    {platform === 'ios'
                      ? locale === 'ru'
                        ? 'На экран «Домой»'
                        : 'Add to Home Screen'
                      : locale === 'ru'
                        ? 'Установить приложение'
                        : 'Install App'}
                  </span>
                </button>
              )}

              <button
                type="button"
                className="btn"
                style={{ width: '100%', justifyContent: 'flex-start' }}
                disabled={!hasChart}
                onClick={() => {
                  onCloseMobileMenu();
                  onPrint();
                }}
              >
                <Printer size={14} />
                <span>{t.printA4}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
