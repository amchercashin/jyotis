import type { CalendarSystem } from '@jyotish/core';
import './birthDataDrawer.css';
import type { TimezoneResolution } from '@jyotish/geo';
import type { CityRecord } from '@jyotish/geo/cities';
import { Download, Pin, PinOff, Save, X } from 'lucide-react';
import { type MutableRefObject, useId } from 'react';
import { type Locale, UI_TEXT } from '../i18n/terms.ts';
import { formatOffsetHm, formatOffsetStr, parseOffsetHm } from '../utils/chartHelpers.ts';
import type { ClockFormat, DateFormatId } from '../utils/dateTimeInput.ts';
import { DateInput, TimeInput } from './DateTimeInputs.tsx';
import { InfoPopover } from './InfoPopover.tsx';

interface BirthDataDrawerProps {
  locale: Locale;
  isMobileViewport: boolean;
  canPinDrawer: boolean;
  drawerPinned: boolean;
  onTogglePinDrawer: () => void;
  onCloseDrawer: () => void;
  onNewChart: () => void;
  anonymize: boolean;
  onShowIdentity: () => void;
  displayChartTitle: string;
  activeId: string;
  formResetSeq: number;
  hidden: boolean;
  onDateValidity: (valid: boolean) => void;
  onTimeValidity: (valid: boolean) => void;
  saveBlocked: boolean;
  zoneProblem: string | null;
  chartName: string;
  onChangeChartName: (v: string) => void;
  birthDate: string;
  onChangeBirthDate: (v: string) => void;
  birthTime: string;
  onChangeBirthTime: (v: string) => void;
  birthYear: number;
  calendar: CalendarSystem;
  onChangeCalendar: (v: CalendarSystem) => void;
  effectiveDateFormatId: DateFormatId;
  effectiveClockFormat: ClockFormat;
  onCycleEnDateFormat: () => void;
  onToggleClockFormat: () => void;
  locationName: string;
  locationCarriedOver?: boolean;
  regionCode: string | undefined;
  latitude: number;
  longitude: number;
  latText: string;
  onChangeLatText: (v: string) => void;
  lonText: string;
  onChangeLonText: (v: string) => void;
  latFocusedRef: MutableRefObject<boolean>;
  lonFocusedRef: MutableRefObject<boolean>;
  onManualCoordsChange: (lat: number, lon: number) => void;
  ianaTimezone: string;
  utcOffsetMinutes: number;
  onChangeUtcOffsetMinutes: (v: number) => void;
  offsetText: string;
  onChangeOffsetText: (v: string) => void;
  offsetFocusedRef: MutableRefObject<boolean>;
  isManualOffset: boolean;
  onChangeIsManualOffset: (v: boolean) => void;
  tzResolution: TimezoneResolution | null;
  tzCompactSummary: string | undefined;
  tzExplanation: string | undefined;
  tzSourceLabel: string | undefined;
  cityQuery: string;
  onChangeCityQuery: (v: string) => void;
  cityResults: CityRecord[];
  cityDropdownOpen: boolean;
  onChangeCityDropdownOpen: (v: boolean) => void;
  cityActiveIdx: number;
  onChangeCityActiveIdx: (fn: (prev: number) => number) => void;
  citiesIndexing: boolean;
  citiesError: string | null;
  onRetryCitiesIndex: () => void;
  osmSearching: boolean;
  onSelectCity: (city: CityRecord) => void;
  onSearchOsm: () => void;
  onScheduleCloseCityDropdown: () => void;
  folder?: string;
  onChangeFolder?: (v: string) => void;
  existingFolders?: readonly string[];
  tagsInput: string;
  onChangeTagsInput: (v: string) => void;
  onSaveChart: () => void;
  onExportJhd: () => void;
}

export function BirthDataDrawer({
  locale,
  isMobileViewport,
  canPinDrawer,
  drawerPinned,
  onTogglePinDrawer,
  onCloseDrawer,
  onNewChart,
  anonymize,
  onShowIdentity,
  displayChartTitle,
  activeId,
  formResetSeq,
  hidden,
  onDateValidity,
  onTimeValidity,
  saveBlocked,
  zoneProblem,
  chartName,
  onChangeChartName,
  birthDate,
  onChangeBirthDate,
  birthTime,
  onChangeBirthTime,
  birthYear,
  calendar,
  onChangeCalendar,
  effectiveDateFormatId,
  effectiveClockFormat,
  onCycleEnDateFormat,
  onToggleClockFormat,
  locationName,
  locationCarriedOver = false,
  regionCode,
  latitude,
  longitude,
  latText,
  onChangeLatText,
  lonText,
  onChangeLonText,
  latFocusedRef,
  lonFocusedRef,
  onManualCoordsChange,
  ianaTimezone,
  utcOffsetMinutes,
  onChangeUtcOffsetMinutes,
  offsetText,
  onChangeOffsetText,
  offsetFocusedRef,
  isManualOffset,
  onChangeIsManualOffset,
  tzResolution,
  tzCompactSummary,
  tzExplanation,
  tzSourceLabel,
  cityQuery,
  onChangeCityQuery,
  cityResults,
  cityDropdownOpen,
  onChangeCityDropdownOpen,
  cityActiveIdx,
  onChangeCityActiveIdx,
  citiesIndexing,
  citiesError,
  onRetryCitiesIndex,
  osmSearching,
  onSelectCity,
  onSearchOsm,
  onScheduleCloseCityDropdown,
  folder = '',
  onChangeFolder,
  existingFolders = [],
  tagsInput,
  onChangeTagsInput,
  onSaveChart,
  onExportJhd,
}: BirthDataDrawerProps) {
  const t = UI_TEXT[locale];
  const uid = useId();
  const nameId = `${uid}-name`;
  const calendarId = `${uid}-cal`;
  const cityId = `${uid}-city`;
  const latId = `${uid}-lat`;
  const lonId = `${uid}-lon`;
  const offsetId = `${uid}-offset`;
  const folderId = `${uid}-folder`;
  const folderListId = `${uid}-folder-list`;
  const tagsId = `${uid}-tags`;
  const suggestedFolders = Array.from(
    new Set([
      ...existingFolders,
      ...(locale === 'ru' ? ['Клиенты', 'Семья', 'Разборы'] : ['Clients', 'Family', 'Studies']),
    ]),
  );

  return (
    <div
      className="panel drawer-panel"
      style={{ marginBottom: isMobileViewport ? 14 : 0, display: hidden ? 'none' : undefined }}
    >
      <div className="panel-title">
        <span>{locale === 'ru' ? 'Данные карты' : 'Birth Data'}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="btn"
            style={{
              padding: '2px 7px',
              fontSize: 12,
              minHeight: isMobileViewport ? 40 : undefined,
            }}
            aria-label={t.newChart}
            onClick={onNewChart}
          >
            + {t.newChart}
          </button>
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

      <div className="field">
        {anonymize ? (
          <div className="tz-compact-line" style={{ marginBottom: 4 }}>
            <button type="button" className="field-micro-action" onClick={onShowIdentity}>
              {t.showIdentity}
            </button>
            <InfoPopover
              title={t.anonymize}
              ariaLabel={locale === 'ru' ? 'Что скрыто' : 'What is hidden'}
              align="right"
            >
              <p>{t.privacyTip}</p>
              <p>
                {locale === 'ru'
                  ? 'В полной резервной копии сохраняются все данные.'
                  : 'Full backups keep all chart data.'}
              </p>
            </InfoPopover>
          </div>
        ) : (
          <label htmlFor={nameId}>{locale === 'ru' ? 'Имя / название' : 'Name'}</label>
        )}
        <input
          id={nameId}
          aria-label={locale === 'ru' ? 'Имя / название' : 'Name'}
          className="input"
          value={anonymize ? displayChartTitle : chartName}
          disabled={anonymize}
          onChange={(e) => onChangeChartName(e.target.value)}
        />
      </div>

      <div
        className={`row-2 row-2-datetime date-time-row ${effectiveClockFormat === '12h' ? 'is-12h' : ''}`}
      >
        <DateInput
          onValidityChange={onDateValidity}
          value={birthDate}
          onChange={onChangeBirthDate}
          locale={locale}
          calendar={calendar}
          resetKey={`${activeId}:${formResetSeq}`}
          dateFormatId={effectiveDateFormatId}
          onCycleDateFormat={onCycleEnDateFormat}
          onSwitchToJulian={() => onChangeCalendar('julian')}
        />
        <TimeInput
          onValidityChange={onTimeValidity}
          value={birthTime}
          onChange={onChangeBirthTime}
          locale={locale}
          resetKey={`${activeId}:${formResetSeq}`}
          clockFormat={effectiveClockFormat}
          onToggleClockFormat={onToggleClockFormat}
        />
      </div>

      {(birthYear < 1925 || calendar !== 'auto') && (
        <div className="field">
          <label htmlFor={calendarId}>{t.calendarLabel}</label>
          <select
            id={calendarId}
            className="select"
            value={calendar}
            onChange={(e) => onChangeCalendar(e.target.value as CalendarSystem)}
          >
            <option value="auto">{t.calendarAuto}</option>
            <option value="gregorian">{t.calendarGregorian}</option>
            <option value="julian">{t.calendarJulian}</option>
          </select>
          {calendar === 'julian' && birthYear >= 1925 && (
            <div className="field-micro-hint is-error">
              <span>
                {locale === 'ru'
                  ? 'Включён юлианский календарь для даты ≥ 1925'
                  : 'Julian calendar is active for a ≥ 1925 date'}
              </span>
              <button
                type="button"
                className="field-micro-action"
                onClick={() => onChangeCalendar('auto')}
              >
                {locale === 'ru' ? 'Сбросить на авто' : 'Reset to Auto'}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="field city-dropdown">
        <label htmlFor={cityId}>
          {locale === 'ru' ? 'Город рождения (офлайн 42k)' : 'Birth City (42k offline)'}
        </label>
        <input
          id={cityId}
          className="input"
          disabled={anonymize}
          value={anonymize ? '••••••' : cityDropdownOpen ? cityQuery : locationName}
          placeholder={t.searchCityPlaceholder}
          onFocus={() => {
            if (anonymize) return;
            onChangeCityDropdownOpen(true);
          }}
          onChange={(e) => {
            onChangeCityQuery(e.target.value);
            onChangeCityDropdownOpen(true);
          }}
          onKeyDown={(e) => {
            if (!cityDropdownOpen) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              onChangeCityActiveIdx((i) => Math.min(i + 1, Math.max(0, cityResults.length - 1)));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              onChangeCityActiveIdx((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter' && cityResults[cityActiveIdx]) {
              e.preventDefault();
              onSelectCity(cityResults[cityActiveIdx]!);
            } else if (e.key === 'Escape') {
              onChangeCityDropdownOpen(false);
            }
          }}
          onBlur={onScheduleCloseCityDropdown}
        />
        {!anonymize && !locationName && !cityDropdownOpen && (
          <div className="field-micro-hint">
            <span>
              {locale === 'ru'
                ? 'Укажите город рождения для точной Лагны и часового пояса'
                : 'Select birth city for accurate Lagna and timezone'}
            </span>
          </div>
        )}
        {!anonymize && locationCarriedOver && (
          <div className="field-micro-hint" role="status">
            <span>
              {locale === 'ru'
                ? 'Локация перенесена из предыдущей карты — проверьте город для новой.'
                : 'Location carried over from the previous chart — check the city.'}
            </span>
          </div>
        )}
        {!anonymize && cityDropdownOpen && (
          <div className="city-results">
            {citiesIndexing && cityResults.length === 0 && !citiesError && (
              <div className="city-option" style={{ color: 'var(--muted)', cursor: 'default' }}>
                <span>{t.indexingCities}</span>
              </div>
            )}
            {citiesError && cityResults.length === 0 && (
              <div className="city-option" style={{ color: 'var(--malefic)', cursor: 'default' }}>
                <span>
                  {locale === 'ru'
                    ? 'Офлайн-база городов недоступна'
                    : 'Offline city index unavailable'}
                </span>
                <button type="button" className="field-micro-action" onClick={onRetryCitiesIndex}>
                  {locale === 'ru' ? 'Повторить' : 'Retry'}
                </button>
              </div>
            )}
            {cityResults.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                className={`city-option ${idx === cityActiveIdx ? 'focused' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSelectCity(c)}
              >
                <span>{c.nameRu ? `${c.nameRu} (${c.nameEn})` : c.nameEn}</span>
                <span className="city-option-meta">
                  {c.regionCode ? c.regionCode : c.country} · {c.ianaTimezone.split('/').pop()}
                </span>
              </button>
            ))}
            {cityQuery.trim().length >= 2 && (
              <button
                type="button"
                className="city-option"
                style={{ color: 'var(--accent)', fontWeight: 600 }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={onSearchOsm}
              >
                <span>{osmSearching ? '...' : `🌐 ${t.searchOsm}: «${cityQuery}»`}</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="row-2">
        <div className="field">
          <label htmlFor={latId}>{locale === 'ru' ? 'Широта (N+)' : 'Latitude'}</label>
          <input
            id={latId}
            className="input tabular"
            type="text"
            inputMode="decimal"
            disabled={anonymize}
            value={anonymize ? '••.••••' : latText}
            placeholder="55.7558"
            onFocus={() => {
              latFocusedRef.current = true;
            }}
            onChange={(e) => {
              const raw = e.target.value.replace(',', '.');
              onChangeLatText(raw);
              if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(raw.trim())) {
                const n = parseFloat(raw);
                if (Number.isFinite(n)) {
                  onManualCoordsChange(n, longitude);
                }
              }
            }}
            onBlur={() => {
              latFocusedRef.current = false;
              onChangeLatText(String(latitude));
            }}
          />
        </div>
        <div className="field">
          <label htmlFor={lonId}>{locale === 'ru' ? 'Долгота (E+)' : 'Longitude'}</label>
          <input
            id={lonId}
            className="input tabular"
            type="text"
            inputMode="decimal"
            disabled={anonymize}
            value={anonymize ? '••.••••' : lonText}
            placeholder="37.6173"
            onFocus={() => {
              lonFocusedRef.current = true;
            }}
            onChange={(e) => {
              const raw = e.target.value.replace(',', '.');
              onChangeLonText(raw);
              if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(raw.trim())) {
                const n = parseFloat(raw);
                if (Number.isFinite(n)) {
                  onManualCoordsChange(latitude, n);
                }
              }
            }}
            onBlur={() => {
              lonFocusedRef.current = false;
              onChangeLonText(String(longitude));
            }}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor={offsetId}>
          {locale === 'ru' ? 'Часовой пояс (UTC)' : 'UTC Offset'} ·{' '}
          <strong className="tabular">{formatOffsetStr(utcOffsetMinutes)}</strong>{' '}
          {!anonymize && ianaTimezone && <span style={{ fontWeight: 400 }}>({ianaTimezone})</span>}
        </label>
        <div className="utc-input-row">
          <input
            id={offsetId}
            className="input tabular"
            type="text"
            value={offsetText}
            placeholder="+03:00"
            data-utc-offset-input="true"
            aria-label={locale === 'ru' ? 'Часовой пояс (UTC), формат ±ЧЧ:ММ' : 'UTC offset ±HH:MM'}
            onFocus={() => {
              offsetFocusedRef.current = true;
            }}
            onChange={(e) => {
              const val = e.target.value;
              onChangeOffsetText(val);
              const parsed = parseOffsetHm(val);
              if (parsed !== null) {
                onChangeIsManualOffset(true);
                onChangeUtcOffsetMinutes(parsed);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                offsetFocusedRef.current = false;
                onChangeOffsetText(formatOffsetHm(utcOffsetMinutes));
              }
            }}
            onBlur={() => {
              offsetFocusedRef.current = false;
              onChangeOffsetText(formatOffsetHm(utcOffsetMinutes));
            }}
          />
          <button
            type="button"
            className="btn"
            style={{ padding: '4px 7px', fontSize: 11.5 }}
            title={
              locale === 'ru'
                ? 'Установить местное среднее солнечное время (LMT = долгота × 4 мин)'
                : 'Set Local Mean Time (LMT = longitude × 4 min)'
            }
            onClick={() => {
              onChangeIsManualOffset(true);
              onChangeUtcOffsetMinutes(Math.round(longitude * 240) / 60);
            }}
          >
            {t.lmtBtn}
          </button>
          {isManualOffset && ianaTimezone && ianaTimezone !== 'UTC' && (
            <button
              type="button"
              className="btn"
              style={{ padding: '4px 7px', fontSize: 11.5 }}
              onClick={() => onChangeIsManualOffset(false)}
              title={
                locale === 'ru'
                  ? 'Вернуть авто-определение по IANA tzdb'
                  : 'Restore automatic IANA timezone lookup'
              }
            >
              {t.autoBtn}
            </button>
          )}
        </div>
      </div>

      {(zoneProblem || tzCompactSummary || isManualOffset) && (
        <div
          className={`tz-compact-bar tabular ${
            zoneProblem ||
            (
              !isManualOffset &&
                tzResolution &&
                (tzResolution.isAmbiguousDst ||
                  tzResolution.isNonExistentGap ||
                  tzResolution.sourceType === 'regional_override' ||
                  tzResolution.sourceType === 'city_lmt' ||
                  Boolean(tzResolution.alternatives?.length))
            )
              ? 'is-warn'
              : ''
          }`}
        >
          <div className="tz-compact-line">
            {zoneProblem ? (
              <span role="alert">
                {zoneProblem}{' '}
                <button
                  type="button"
                  className="field-micro-action"
                  onClick={() => onChangeIsManualOffset(true)}
                >
                  {locale === 'ru' ? 'Задать вручную' : 'Use fixed offset'}{' '}
                  {formatOffsetStr(utcOffsetMinutes)}
                </button>
              </span>
            ) : (
              <span>{tzCompactSummary}</span>
            )}
            {!anonymize && tzExplanation && (
              <InfoPopover
                title={
                  locale === 'ru' ? 'Как определён часовой пояс' : 'How UTC Offset Was Determined'
                }
                ariaLabel={locale === 'ru' ? 'Подробнее о часовом поясе' : 'Timezone details'}
                align="left"
                width={310}
              >
                {isManualOffset && tzResolution && (
                  <p style={{ fontWeight: 600 }}>
                    {locale === 'ru'
                      ? `Задано вручную: ${formatOffsetStr(utcOffsetMinutes)} (авто: ${formatOffsetStr(tzResolution.utcOffsetMinutes)})`
                      : `Manual: ${formatOffsetStr(utcOffsetMinutes)} (auto: ${formatOffsetStr(tzResolution.utcOffsetMinutes)})`}
                  </p>
                )}
                <p>{tzExplanation}</p>
                {tzSourceLabel && (
                  <div className="tz-explain-source">
                    <span>
                      {locale === 'ru' ? 'Источник: ' : 'Source: '}
                      {tzSourceLabel}
                    </span>
                    {!anonymize && regionCode && <span>{regionCode}</span>}
                  </div>
                )}
              </InfoPopover>
            )}
          </div>

          {!anonymize && tzResolution?.alternatives && tzResolution.alternatives.length > 0 && (
            <div className="tz-explain-actions">
              {tzResolution.alternatives.map((alt) => {
                const isCurrent = Math.abs(utcOffsetMinutes - alt.utcOffsetMinutes) < 1 / 120;
                const isAutoValue =
                  Math.abs(tzResolution.utcOffsetMinutes - alt.utcOffsetMinutes) < 1 / 120;
                return (
                  <button
                    key={`${alt.utcOffsetSeconds}-${alt.labelEn}`}
                    type="button"
                    className={`btn btn-wrap ${isCurrent ? 'btn-active' : ''}`}
                    style={{ padding: '2px 7px', fontSize: 11 }}
                    onClick={() => {
                      if (isAutoValue) {
                        onChangeIsManualOffset(false);
                        onChangeUtcOffsetMinutes(alt.utcOffsetMinutes);
                      } else {
                        onChangeIsManualOffset(true);
                        onChangeUtcOffsetMinutes(alt.utcOffsetMinutes);
                      }
                    }}
                    aria-pressed={isCurrent}
                  >
                    {locale === 'ru' ? alt.labelRu : alt.labelEn}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {!anonymize && onChangeFolder && (
        <div className="field">
          <label htmlFor={folderId}>{locale === 'ru' ? 'Папка / группа' : 'Folder / group'}</label>
          <input
            id={folderId}
            list={folderListId}
            className="input"
            value={folder}
            placeholder={
              locale === 'ru' ? 'Например: Клиенты, Семья...' : 'e.g. Clients, Family...'
            }
            onChange={(e) => onChangeFolder(e.target.value)}
          />
          <datalist id={folderListId}>
            {suggestedFolders.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </div>
      )}

      {!anonymize && (
        <div className="field">
          <label htmlFor={tagsId}>{t.tagsLabel}</label>
          <input
            id={tagsId}
            className="input"
            value={tagsInput}
            placeholder={t.tagsPlaceholder}
            onChange={(e) => onChangeTagsInput(e.target.value)}
          />
        </div>
      )}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        <button
          type="button"
          className="btn btn-primary"
          style={{ flex: 1 }}
          disabled={saveBlocked}
          onClick={onSaveChart}
        >
          <Save size={14} />
          <span>{t.saveChart}</span>
        </button>
        <button
          type="button"
          className="btn"
          disabled={saveBlocked}
          onClick={onExportJhd}
          title={t.exportJhd}
        >
          <Download size={13} /> .jhd
        </button>
      </div>
    </div>
  );
}
