import './calcSettingsModal.css';
import {
  type AyanamshaId,
  type CalculationConfig,
  type CalendarSystem,
  type CoordinateFrame,
  type DashaYearLength,
  type GulikaRule,
  type MandiRule,
  type NodeType,
  type PolarFallback,
  PRESET_CLASSIC_RU,
  PRESET_JHORA_SJC,
  type SunriseMode,
  type VargaVariants,
} from '@jyotish/core';
import { Moon, SlidersHorizontal, Sun, X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import {
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
  UI_TEXT,
} from '../i18n/terms.ts';
import { isPreview } from '../services/channel.ts';
import type { DesktopLayoutPreference } from '../services/layoutMode.ts';
import type { ExperienceMode } from '../services/uiPrefs.ts';
import { Term } from './Term.tsx';
import type { ChartLayers, ChartStyle } from './VedicChartSvg.tsx';

interface CalcSettingsModalProps {
  open: boolean;
  onClose: () => void;
  config: CalculationConfig;
  onChangeConfig: (next: CalculationConfig) => void;
  calendar: CalendarSystem;
  onChangeCalendar: (cal: CalendarSystem) => void;
  experienceMode: ExperienceMode;
  onChangeExperienceMode: (mode: ExperienceMode) => void;
  showChakrasTable: boolean;
  onChangeShowChakrasTable: (enabled: boolean) => void;
  chartStyle: ChartStyle;
  onChangeChartStyle: (s: ChartStyle) => void;
  retroStyle: RetrogradeStyle;
  onChangeRetroStyle: (r: RetrogradeStyle) => void;
  layers: ChartLayers;
  onToggleLayer: (key: keyof ChartLayers) => void;
  theme: 'paper' | 'graphite';
  onChangeTheme: (th: 'paper' | 'graphite') => void;
  locale: Locale;
  onChangeLocale: (loc: Locale) => void;
  terminology: TerminologyStyle;
  onChangeTerminology: (term: TerminologyStyle) => void;
  termHints: boolean;
  onChangeTermHints: (enabled: boolean) => void;
  desktopLayout: DesktopLayoutPreference;
  canToggleDesktopLayout: boolean;
  onChangeDesktopLayout: (layout: DesktopLayoutPreference) => void;
  storageSection?: ReactNode;
  appVersionSection?: ReactNode;
}

export function CalcSettingsModal({
  open,
  onClose,
  config,
  onChangeConfig,
  calendar,
  onChangeCalendar,
  experienceMode,
  onChangeExperienceMode,
  showChakrasTable,
  onChangeShowChakrasTable,
  chartStyle,
  onChangeChartStyle,
  retroStyle,
  onChangeRetroStyle,
  layers,
  onToggleLayer,
  theme,
  onChangeTheme,
  locale,
  onChangeLocale,
  terminology,
  onChangeTerminology,
  termHints,
  onChangeTermHints,
  desktopLayout,
  canToggleDesktopLayout,
  onChangeDesktopLayout,
  storageSection,
  appVersionSection,
}: CalcSettingsModalProps) {
  const t = UI_TEXT[locale];
  const ru = locale === 'ru';
  const dialogRef = useRef<HTMLDivElement>(null);
  const uid = useId();

  useFocusTrap(dialogRef, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const updateCustom = (patch: Partial<CalculationConfig>) => {
    onChangeConfig({
      ...config,
      ...patch,
      presetId: 'custom',
    });
  };

  const updateVarga = <K extends keyof VargaVariants>(key: K, val: VargaVariants[K]) => {
    onChangeConfig({
      ...config,
      presetId: 'custom',
      vargaVariants: {
        ...config.vargaVariants,
        [key]: val,
      },
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.calcSettingsTitle}
      onClick={onClose}
    >
      <div ref={dialogRef} className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <SlidersHorizontal size={16} color="var(--accent)" />
            <strong>{ru ? 'Настройки вида и расчёта' : 'Display & Calculation Settings'}</strong>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label={t.close}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          {/* Display & Interface preferences */}
          <div className="settings-section-bar">
            <div className="settings-inline-item">
              <span className="settings-inline-label">{ru ? 'Режим' : 'Mode'}</span>
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${experienceMode === 'astrologer' ? 'active' : ''}`}
                  onClick={() => onChangeExperienceMode('astrologer')}
                  aria-pressed={experienceMode === 'astrologer'}
                >
                  {ru ? 'Астролог' : 'Astrologer'}
                </button>
                <button
                  type="button"
                  className={`chip ${experienceMode === 'simple' ? 'active' : ''}`}
                  onClick={() => onChangeExperienceMode('simple')}
                  aria-pressed={experienceMode === 'simple'}
                >
                  {ru ? 'Простой' : 'Simple'}
                </button>
              </div>
            </div>

            <div className="settings-inline-item">
              <span className="settings-inline-label">{ru ? 'Стиль карты' : 'Chart Style'}</span>
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${chartStyle === 'north' ? 'active' : ''}`}
                  onClick={() => onChangeChartStyle('north')}
                  aria-pressed={chartStyle === 'north'}
                >
                  {t.northStyle}
                </button>
                <button
                  type="button"
                  className={`chip ${chartStyle === 'south' ? 'active' : ''}`}
                  onClick={() => onChangeChartStyle('south')}
                  aria-pressed={chartStyle === 'south'}
                >
                  {t.southStyle}
                </button>
              </div>
            </div>

            <div className="settings-inline-item">
              <span className="settings-inline-label">{ru ? 'Тема' : 'Theme'}</span>
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${theme === 'paper' ? 'active' : ''}`}
                  onClick={() => onChangeTheme('paper')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  aria-pressed={theme === 'paper'}
                >
                  <Sun size={12} /> {ru ? 'Светлая' : 'Light'}
                </button>
                <button
                  type="button"
                  className={`chip ${theme === 'graphite' ? 'active' : ''}`}
                  onClick={() => onChangeTheme('graphite')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  aria-pressed={theme === 'graphite'}
                >
                  <Moon size={12} /> {ru ? 'Тёмная' : 'Dark'}
                </button>
              </div>
            </div>

            <div className="settings-inline-item">
              <span className="settings-inline-label">{ru ? 'Язык' : 'Language'}</span>
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${locale === 'ru' ? 'active' : ''}`}
                  onClick={() => onChangeLocale('ru')}
                  aria-pressed={locale === 'ru'}
                >
                  RU
                </button>
                <button
                  type="button"
                  className={`chip ${locale === 'en' ? 'active' : ''}`}
                  onClick={() => onChangeLocale('en')}
                  aria-pressed={locale === 'en'}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="settings-inline-item">
              <span className="settings-inline-label">{ru ? 'Термины' : 'Terms'}</span>
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${terminology === 'localized' ? 'active' : ''}`}
                  title={t.termsLocalizedHint}
                  onClick={() => onChangeTerminology('localized')}
                  aria-pressed={terminology === 'localized'}
                >
                  {t.termsLocalized}
                </button>
                <button
                  type="button"
                  className={`chip ${terminology === 'sanskrit' ? 'active' : ''}`}
                  title={t.termsSanskritHint}
                  onClick={() => onChangeTerminology('sanskrit')}
                  aria-pressed={terminology === 'sanskrit'}
                >
                  {t.termsSanskrit}
                </button>
              </div>
            </div>

            <div className="settings-inline-item">
              <span className="settings-inline-label">{ru ? 'Ретро' : 'Retro'}</span>
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${retroStyle === 'parentheses' ? 'active' : ''}`}
                  title={
                    ru
                      ? 'В скобках — стандарт Astro.Expert и JHora'
                      : 'Parentheses — JHora & Astro.Expert standard'
                  }
                  onClick={() => onChangeRetroStyle('parentheses')}
                  aria-pressed={retroStyle === 'parentheses'}
                >
                  (Sa)
                </button>
                <button
                  type="button"
                  className={`chip ${retroStyle === 'index_r' ? 'active' : ''}`}
                  title={
                    ru
                      ? 'Верхний индекс R — стиль Vedic-Horo / AstroSage'
                      : 'Superscript R — Vedic-Horo / AstroSage style'
                  }
                  onClick={() => onChangeRetroStyle('index_r')}
                  aria-pressed={retroStyle === 'index_r'}
                >
                  Sa<sup style={{ fontSize: '0.72em' }}>R</sup>
                </button>
                <button
                  type="button"
                  className={`chip ${retroStyle === 'rx' ? 'active' : ''}`}
                  title={
                    ru ? 'Классический астрологический символ ℞' : 'Classical retrograde glyph ℞'
                  }
                  onClick={() => onChangeRetroStyle('rx')}
                  aria-pressed={retroStyle === 'rx'}
                >
                  Sa&#8201;℞
                </button>
              </div>
            </div>

            <div className="settings-inline-item desktop-only">
              <span className="settings-inline-label">{t.desktopLayoutLabel}</span>
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${desktopLayout === 'studio' || !canToggleDesktopLayout ? 'active' : ''}`}
                  title={t.switchToStudioHint}
                  onClick={() => onChangeDesktopLayout('studio')}
                  aria-pressed={desktopLayout === 'studio' || !canToggleDesktopLayout}
                >
                  {t.layoutStudioLabel}
                </button>
                <button
                  type="button"
                  className={`chip ${desktopLayout === 'panorama' && canToggleDesktopLayout ? 'active' : ''}`}
                  disabled={!canToggleDesktopLayout}
                  title={
                    canToggleDesktopLayout
                      ? t.switchToPanoramaHint
                      : ru
                        ? 'Панорама 1×4 доступна на широких экранах от 1560 px'
                        : '1×4 Panorama requires a wide display (≥ 1560 px)'
                  }
                  onClick={() => onChangeDesktopLayout('panorama')}
                  aria-pressed={desktopLayout === 'panorama' && canToggleDesktopLayout}
                >
                  {t.layoutPanoramaLabel}
                </button>
              </div>
            </div>

            <div className="settings-layers-row">
              <span className="settings-inline-label">
                {ru ? 'Подписи на карте:' : 'Chart markers:'}
              </span>
              {(
                [
                  ['degrees', t.layerDegrees],
                  ['statuses', t.layerStatuses],
                  ['charaKarakas', ru ? 'Чара-караки (AK…DK)' : 'Chara karakas (AK…DK)'],
                  ['ashtakavargaSav', ru ? 'Аштакаварга (SAV / BAV)' : 'Ashtakavarga (SAV / BAV)'],
                  ['transits', ru ? 'Транзиты (Гочара)' : 'Transits (Gochara)'],
                  ['upagrahas', ru ? 'Гулика/Манди (Gk/Md)' : 'Gulika/Mandi (Gk/Md)'],
                  ['chalitShift', ru ? 'Сдвиг Чалит (*)' : 'Chalit Shift (*)'],
                  ['yogaMarkers', ru ? 'Метки йог на домах (✦)' : 'House yoga dots (✦)'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(layers[key])}
                    onChange={() => onToggleLayer(key)}
                  />
                  <span>{label}</span>
                </label>
              ))}
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={termHints}
                  onChange={(e) => onChangeTermHints(e.target.checked)}
                />
                <span>{ru ? 'Подсказки терминов (пунктир)' : 'Term hints (dotted underline)'}</span>
              </label>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
                title={
                  ru
                    ? 'Дополнительная современная таблица распределения грах по 6 чакрам (не входит в классическую БПХШ)'
                    : 'Optional modern table grouping grahas across 6 chakras (not part of classical BPHS)'
                }
              >
                <input
                  type="checkbox"
                  checked={showChakrasTable}
                  onChange={(e) => onChangeShowChakrasTable(e.target.checked)}
                />
                <span>{ru ? 'Таблица чакр (совр. схема)' : 'Chakra table (modern scheme)'}</span>
              </label>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="field">
            <div className="field-label-row">
              <span>{ru ? 'Быстрый пресет школы' : 'School Preset'}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-wrap ${config.presetId === 'classic_ru' ? 'btn-active' : ''}`}
                onClick={() => onChangeConfig({ ...PRESET_CLASSIC_RU })}
                aria-pressed={config.presetId === 'classic_ru'}
              >
                {t.presetClassic}
              </button>
              <button
                type="button"
                className={`btn btn-wrap ${config.presetId === 'jhora_sjc' ? 'btn-active' : ''}`}
                onClick={() => onChangeConfig({ ...PRESET_JHORA_SJC })}
                aria-pressed={config.presetId === 'jhora_sjc'}
              >
                {t.presetJhora}
              </button>
              {config.presetId === 'custom' && (
                <span className="badge warn" style={{ alignSelf: 'center', padding: '4px 8px' }}>
                  {t.presetCustom}
                </span>
              )}
            </div>
          </div>

          <div className="settings-grid">
            {/* Ayanamsha */}
            <div className="field">
              <div className="field-label-row">
                <label htmlFor={`${uid}-ayanamsha`}>{t.ayanamsha}</label>
                <Term id="concept.ayanamsha" variant="badge" showBadgeIcon>
                  {ru ? 'справка' : 'info'}
                </Term>
              </div>
              <select
                id={`${uid}-ayanamsha`}
                className="select"
                value={config.ayanamsha}
                onChange={(e) => updateCustom({ ayanamsha: e.target.value as AyanamshaId })}
              >
                <option value="lahiri_standard">
                  {ru ? 'Standard Lahiri (по умолч., Astro.Expert)' : 'Standard Lahiri (Default)'}
                </option>
                <option value="lahiri_true_chitrapaksha">
                  {ru
                    ? 'True Chitrapaksha (180° от Спики, JHora)'
                    : 'True Chitrapaksha (Spica 180°, JHora)'}
                </option>
                <option value="raman">B.V. Raman</option>
                <option value="krishnamurti">Krishnamurti (KP)</option>
                <option value="pushya_paksha">Pushya Paksha (P.V.R.)</option>
                <option value="fagan_bradley">Fagan / Bradley</option>
              </select>
            </div>

            {/* Lunar Nodes */}
            <div className="field">
              <div className="field-label-row">
                <label htmlFor={`${uid}-nodes`}>
                  {ru ? 'Лунные узлы (Раху / Кету)' : 'Lunar Nodes (Rahu / Ketu)'}
                </label>
                <Term id="concept.lunar_nodes" variant="badge" showBadgeIcon>
                  {ru ? 'справка' : 'info'}
                </Term>
              </div>
              <select
                id={`${uid}-nodes`}
                className="select"
                value={config.nodeType}
                onChange={(e) => updateCustom({ nodeType: e.target.value as NodeType })}
              >
                <option value="true">{ru ? 'Истинные (True Nodes)' : 'True Nodes'}</option>
                <option value="mean">
                  {ru ? 'Средние (Mean Nodes, JHora)' : 'Mean Nodes (JHora)'}
                </option>
              </select>
            </div>

            {/* Sunrise Mode */}
            <div className="field">
              <label htmlFor={`${uid}-sunrise`}>
                {ru ? 'Определение восхода Солнца' : 'Sunrise Definition'}
              </label>
              <select
                id={`${uid}-sunrise`}
                className="select"
                value={config.sunriseMode}
                onChange={(e) => updateCustom({ sunriseMode: e.target.value as SunriseMode })}
              >
                <option value="upper_limb_refraction">
                  {ru ? 'Верхний край + рефракция (видимый)' : 'Upper limb + refraction (Apparent)'}
                </option>
                <option value="center_refraction">
                  {ru ? 'Центр диска + рефракция' : 'Disc center + refraction'}
                </option>
                <option value="center_no_refraction">
                  {ru
                    ? 'Центр диска без рефракции (JHora Hindu)'
                    : 'Disc center, no refraction (JHora Hindu)'}
                </option>
              </select>
            </div>

            {/* Polar Fallback */}
            <div className="field">
              <label htmlFor={`${uid}-polar`}>
                {ru ? 'Полярные широты (за полярным кругом)' : 'Polar Latitudes Fallback'}
              </label>
              <select
                id={`${uid}-polar`}
                className="select"
                value={config.polarFallback}
                onChange={(e) => updateCustom({ polarFallback: e.target.value as PolarFallback })}
              >
                <option value="lmt_6am">
                  {ru ? 'Местное время 06:00 / 18:00 LMT' : '06:00 / 18:00 LMT approximation'}
                </option>
                <option value="nearest_latitude">
                  {ru ? 'Ближайшая широта с восходом' : 'Nearest latitude with sunrise'}
                </option>
                <option value="none">
                  {ru ? 'Не подменять (скрыть восход/упаграхи)' : 'None (omit sunrise/upagrahas)'}
                </option>
              </select>
            </div>

            {/* Dasha Year Length */}
            <div className="field">
              <div className="field-label-row">
                <label htmlFor={`${uid}-dasha-year`}>
                  {ru ? 'Длина года Вимшоттари' : 'Vimshottari Year Length'}
                </label>
                <Term id="dasha.year_length" variant="badge" showBadgeIcon>
                  {ru ? 'справка' : 'info'}
                </Term>
              </div>
              <select
                id={`${uid}-dasha-year`}
                className="select"
                value={config.dashaYearLength}
                onChange={(e) =>
                  updateCustom({ dashaYearLength: e.target.value as DashaYearLength })
                }
              >
                <option value="tropical_365_2425">
                  {ru ? 'Григорианский (365.2425 дн.)' : 'Gregorian (365.2425 days)'}
                </option>
                <option value="solar_360_deg">
                  {ru ? '360° солнечный (возврат Солнца, JHora)' : '360° Solar return (JHora)'}
                </option>
                <option value="savana_360_days">
                  {ru ? 'Савана (360 дн.)' : 'Savana (360 days)'}
                </option>
                <option value="sidereal_365_25636">
                  {ru ? 'Сидерический (365.25636 дн.)' : 'Sidereal (365.25636 days)'}
                </option>
              </select>
            </div>

            {/* Coordinate Frame & Calendar */}
            <div className="field">
              <label htmlFor={`${uid}-frame`}>
                {ru ? 'Система координат' : 'Coordinate Frame'}
              </label>
              <select
                id={`${uid}-frame`}
                className="select"
                value={config.coordinateFrame}
                onChange={(e) =>
                  updateCustom({ coordinateFrame: e.target.value as CoordinateFrame })
                }
              >
                <option value="geocentric">
                  {ru ? 'Геоцентрическая (стандарт)' : 'Geocentric (standard)'}
                </option>
                <option value="topocentric">
                  {ru ? 'Топоцентрическая (поверхность)' : 'Topocentric (surface)'}
                </option>
              </select>
            </div>

            {/* Gulika & Mandi */}
            <div className="field">
              <div className="field-label-row">
                <label htmlFor={`${uid}-gulika`}>
                  {ru ? 'Правило расчёта Гулики' : 'Gulika Calculation Rule'}
                </label>
                <Term id="concept.gulika" variant="badge" showBadgeIcon>
                  {ru ? 'справка' : 'info'}
                </Term>
              </div>
              <select
                id={`${uid}-gulika`}
                className="select"
                value={config.gulikaRule}
                onChange={(e) => updateCustom({ gulikaRule: e.target.value as GulikaRule })}
              >
                <option value="parashara_end">
                  {ru ? 'Конец части Сатурна (Парашара)' : 'End of Saturn part (Parashara)'}
                </option>
                <option value="middle_of_part">
                  {ru ? 'Середина части Сатурна (JHora)' : 'Middle of Saturn part (JHora)'}
                </option>
                <option value="start_of_part">
                  {ru ? 'Начало части Сатурна' : 'Start of Saturn part'}
                </option>
              </select>
            </div>

            <div className="field">
              <div className="field-label-row">
                <label htmlFor={`${uid}-mandi`}>
                  {ru ? 'Правило расчёта Манди' : 'Mandi Calculation Rule'}
                </label>
                <Term id="concept.mandi" variant="badge" showBadgeIcon>
                  {ru ? 'справка' : 'info'}
                </Term>
              </div>
              <select
                id={`${uid}-mandi`}
                className="select"
                value={config.mandiRule}
                onChange={(e) => updateCustom({ mandiRule: e.target.value as MandiRule })}
              >
                <option value="bphs_ghati">
                  {ru ? 'БПХШ Гхати 26/22/18/14/10/6/2' : 'BPHS Ghati 26/22/18/14/10/6/2'}
                </option>
                <option value="middle_of_part">
                  {ru ? 'Середина части Сатурна' : 'Middle of Saturn part'}
                </option>
                <option value="start_of_part">
                  {ru ? 'Начало части Сатурна' : 'Start of Saturn part'}
                </option>
                <option value="parashara_end">
                  {ru ? 'Конец части Сатурна (= Гулика)' : 'End of Saturn part (= Gulika)'}
                </option>
              </select>
            </div>

            {/* Varga Variants */}
            <div className="field">
              <div className="field-label-row">
                <label htmlFor={`${uid}-d2`}>
                  {ru ? 'Вариант D-2 (Хора)' : 'D-2 (Hora) Method'}
                </label>
                <Term id="chart.D2" variant="badge" showBadgeIcon>
                  {ru ? 'справка' : 'info'}
                </Term>
              </div>
              <select
                id={`${uid}-d2`}
                className="select"
                value={config.vargaVariants.D2}
                onChange={(e) => updateVarga('D2', e.target.value as VargaVariants['D2'])}
              >
                <option value="parashara">
                  {ru ? 'Парашара (Рак / Лев)' : 'Parashara (Cancer / Leo)'}
                </option>
                <option value="kashinatha">
                  {ru ? 'Кашинатха (JHora)' : 'Kashinatha (JHora)'}
                </option>
                <option value="somanatha">{ru ? 'Соманатха' : 'Somanatha'}</option>
                <option value="parivritti">
                  {ru ? 'Паривритти (12 знаков)' : 'Parivritti (12 signs)'}
                </option>
              </select>
            </div>

            <div className="field">
              <div className="field-label-row">
                <label htmlFor={`${uid}-d3`}>
                  {ru ? 'Вариант D-3 (Дреккана)' : 'D-3 (Drekkana) Method'}
                </label>
                <Term id="chart.D3" variant="badge" showBadgeIcon>
                  {ru ? 'справка' : 'info'}
                </Term>
              </div>
              <select
                id={`${uid}-d3`}
                className="select"
                value={config.vargaVariants.D3}
                onChange={(e) => updateVarga('D3', e.target.value as VargaVariants['D3'])}
              >
                <option value="parashara">
                  {ru ? 'Парашара (1 / 5 / 9)' : 'Parashara (1 / 5 / 9)'}
                </option>
                <option value="jagannatha">{ru ? 'Джаганнатха' : 'Jagannatha'}</option>
                <option value="somanatha">{ru ? 'Соманатха' : 'Somanatha'}</option>
              </select>
            </div>

            <div className="field">
              <div className="field-label-row">
                <Term id="chart.D24">D-24</Term>
                <span>/</span>
                <Term id="chart.D30">D-30</Term>
                <span>{ru ? 'вариант' : 'Method'}</span>
              </div>
              <div className="row-2">
                <select
                  aria-label={ru ? 'Вариант D-24' : 'D-24 Method'}
                  className="select"
                  value={config.vargaVariants.D24}
                  onChange={(e) => updateVarga('D24', e.target.value as VargaVariants['D24'])}
                >
                  <option value="parashara_direct">D-24 {ru ? 'Парашара' : 'Parashara'}</option>
                  <option value="even_reverse">D-24 {ru ? 'Чётн. обр.' : 'Even rev.'}</option>
                </select>
                <select
                  aria-label={ru ? 'Вариант D-30' : 'D-30 Method'}
                  className="select"
                  value={config.vargaVariants.D30}
                  onChange={(e) => updateVarga('D30', e.target.value as VargaVariants['D30'])}
                >
                  <option value="parashara">D-30 {ru ? 'Парашара' : 'Parashara'}</option>
                  <option value="parivritti">D-30 {ru ? 'Паривритти' : 'Parivritti'}</option>
                </select>
              </div>
            </div>

            {/* Calendar System */}
            <div className="field">
              <label htmlFor={`${uid}-calendar`}>{t.calendarLabel}</label>
              <select
                id={`${uid}-calendar`}
                className="select"
                value={calendar}
                onChange={(e) => onChangeCalendar(e.target.value as CalendarSystem)}
              >
                <option value="auto">{t.calendarAuto}</option>
                <option value="gregorian">{t.calendarGregorian}</option>
                <option value="julian">{t.calendarJulian}</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 4 }}>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={config.ketuAspects !== false}
                onChange={(e) => updateCustom({ ketuAspects: e.target.checked })}
              />
              <span>
                {ru
                  ? 'Аспекты Кету (5 / 7 / 9) в карте и йогах'
                  : 'Ketu aspects (5 / 7 / 9) in chart and yogas'}
              </span>
            </label>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 6,
                fontSize: 12.5,
                maxWidth: '100%',
              }}
            >
              <Term id="concept.chara_karakas">{ru ? 'Чара-караки' : 'Chara karakas'}</Term>
              <select
                className="select"
                aria-label={ru ? 'Схема чара-карак' : 'Chara karaka scheme'}
                value={config.charaKarakaScheme}
                onChange={(e) =>
                  updateCustom({ charaKarakaScheme: e.target.value === '8' ? 8 : 7 })
                }
              >
                <option value="7">{ru ? '7 · без узлов' : '7 · no nodes'}</option>
                <option value="8">{ru ? '8 · с Раху' : '8 · include Rahu'}</option>
              </select>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 6,
                fontSize: 12.5,
                maxWidth: '100%',
              }}
            >
              <span>{ru ? 'Исключение Арудхи' : 'Arudha exception'}</span>
              <select
                className="select"
                aria-label={ru ? 'Исключение арудха-пад' : 'Arudha exception rule'}
                value={config.arudhaException}
                onChange={(e) =>
                  updateCustom({
                    arudhaException:
                      e.target.value === 'no_exception' ? 'no_exception' : 'parashara_standard',
                  })
                }
              >
                <option value="parashara_standard">
                  {ru ? 'Парашара: 1/7 → 10-й' : 'Parashara: 1/7 → 10th'}
                </option>
                <option value="no_exception">
                  {ru ? 'Без исключения (строго)' : 'No exception (strict)'}
                </option>
              </select>
            </div>
          </div>

          {storageSection && (
            <div className="settings-storage-section">
              <div className="settings-storage-heading">
                {ru ? 'Локальное хранение карт и бэкап' : 'Local Chart Storage & Backup'}
              </div>
              {isPreview && (
                <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  {ru
                    ? 'У новой версии отдельная база. Чтобы перенести карты между версиями, используйте резервную копию JSON.'
                    : 'This version has its own library. Use a JSON backup to move charts between versions.'}
                </p>
              )}
              {storageSection}
            </div>
          )}

          {appVersionSection && (
            <div className="settings-storage-section">
              <div className="settings-storage-heading">
                {ru ? 'Приложение и обновления' : 'App & Updates'}
              </div>
              {appVersionSection}
            </div>
          )}
        </div>

        <div className="modal-foot">
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            {ru
              ? 'Изменения применяются мгновенно в офлайн-воркере Swiss Ephemeris.'
              : 'Changes recalculate immediately in the offline Swiss Ephemeris worker.'}
          </span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {ru ? 'Готово' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
