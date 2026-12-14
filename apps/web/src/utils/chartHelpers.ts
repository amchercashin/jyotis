import { channelKey } from '../services/channel.ts';
import {
  parseCustomConfig,
  SHODASHAVARGAS,
  formatDms,
  type CalculationConfig,
  type CalendarSystem,
  type FullChartResult,
  type SavedChartRecord,
} from '@jyotish/core';
import { formatOffsetSeconds } from '@jyotish/geo/format';
import {
  getChartViewLagnaSign,
  getChartViewMeta,
  type ChartViewId,
} from '../components/VedicChartSvg.tsx';
import { UI_TEXT, formatRashiName, type Locale, type TerminologyStyle } from '../i18n/terms.ts';

export type CenterTab =
  | 'table'
  | 'ashtakavarga'
  | 'nakshatras'
  | 'yogas'
  | 'dasha'
  | 'panchanga'
  | 'notes';
export type MobileSection = 'charts' | 'table' | 'dasha' | 'db';
export type DrawerTab = 'input' | 'db' | null;
export type DbPanelTab = 'saved' | 'library';
export type ChartSlotsTuple = [ChartViewId, ChartViewId, ChartViewId, ChartViewId];

export interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export const DEFAULT_CHART_SLOTS: ChartSlotsTuple = ['D1', 'D9', 'CHANDRA', 'D10'];
export const MOBILE_SLOT_ORDER = [0, 2, 1, 3] as const;

export const VALID_CHART_VIEWS = new Set<string>([
  'CHANDRA',
  'SURYA',
  'CHALIT',
  ...SHODASHAVARGAS.map((v) => v.id),
]);

export const PRIORITY_VARGA_ORDER = ['D10', 'D7', 'D12', 'D4', 'D2', 'D3', 'D60'] as const;

export const REFINING_VARGAS = [
  ...PRIORITY_VARGA_ORDER.map((id) => SHODASHAVARGAS.find((v) => v.id === id)!),
  ...SHODASHAVARGAS.filter(
    (v) =>
      v.id !== 'D1' && v.id !== 'D9' && !(PRIORITY_VARGA_ORDER as readonly string[]).includes(v.id),
  ),
];

export function splitIsoLocal(iso: string): { date: string; time: string } {
  const [date = '1986-07-14', time = '14:25:00'] = iso.split('T');
  return { date, time: time.slice(0, 8) };
}

export function makeEditorDraftSignature(fields: {
  id: string;
  name: string;
  birthDate: string;
  birthTime: string;
  calendar: CalendarSystem;
  locationName: string;
  latitude: number;
  longitude: number;
  elevationMeters?: number | undefined;
  regionCode?: string | undefined;
  countryCode?: string | undefined;
  ianaTimezone: string;
  utcOffsetMinutes: number;
  isManualOffset: boolean;
  presetId: string;
  calcConfig?: CalculationConfig | undefined;
  folder?: string | undefined;
  tagsInput: string;
  notes: string;
}): string {
  const normalizedTags = fields.tagsInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .join(',');
  return JSON.stringify([
    fields.id,
    fields.name.trim(),
    fields.birthDate,
    fields.birthTime.length === 5 ? `${fields.birthTime}:00` : fields.birthTime,
    fields.calendar,
    fields.locationName.trim(),
    fields.latitude,
    fields.longitude,
    fields.elevationMeters ?? null,
    fields.countryCode ?? '',
    fields.regionCode ?? '',
    fields.ianaTimezone,
    Math.round(fields.utcOffsetMinutes * 60),
    fields.isManualOffset,
    fields.presetId,
    fields.presetId === 'custom' ? parseCustomConfig(fields.calcConfig) : null,
    (fields.folder ?? '').trim(),
    normalizedTags,
    fields.notes,
  ]);
}

export function makeRecordDraftSignature(rec: SavedChartRecord): string {
  const { date, time } = splitIsoLocal(rec.localDateTime);
  return makeEditorDraftSignature({
    id: rec.id,
    name: rec.name,
    birthDate: date,
    birthTime: time,
    calendar: rec.calendar ?? 'auto',
    locationName: rec.locationName,
    latitude: rec.coordinates.latitude,
    longitude: rec.coordinates.longitude,
    ianaTimezone: rec.ianaTimezone,
    utcOffsetMinutes: rec.utcOffsetMinutes,
    isManualOffset: rec.isManualOffset,
    presetId: rec.presetId,
    calcConfig: rec.calcConfig,
    elevationMeters: rec.coordinates.elevationMeters,
    regionCode: rec.regionCode,
    countryCode: rec.countryCode,
    folder: rec.folder ?? '',
    tagsInput: rec.tags.join(', '),
    notes: rec.notes,
  });
}

export function loadSavedChartSlots(): ChartSlotsTuple {
  try {
    const raw = window.localStorage.getItem(channelKey('jyotish_chart_slots'));
    if (raw) {
      const arr = JSON.parse(raw);
      if (
        Array.isArray(arr) &&
        arr.length === 4 &&
        arr.every((v) => typeof v === 'string' && VALID_CHART_VIEWS.has(v))
      ) {
        return arr as ChartSlotsTuple;
      }
    }
    const legacy = window.localStorage.getItem(channelKey('jyotish_4th_varga'));
    if (legacy && VALID_CHART_VIEWS.has(legacy)) {
      return ['D1', 'D9', 'CHANDRA', legacy as ChartViewId];
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_CHART_SLOTS;
}

export function formatOffsetStr(minutes: number): string {
  return `UTC${formatOffsetSeconds(Math.round(minutes * 60), true)}`;
}

export function formatOffsetHm(minutes: number): string {
  return formatOffsetSeconds(Math.round(minutes * 60), true);
}

export function parseOffsetHm(raw: string): number | null {
  const clean = raw.trim().replace(/^utc/i, '').trim();
  const match = clean.match(/^([+-])?(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?$/);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const h = parseInt(match[2]!, 10);
  const m = match[3] ? parseInt(match[3], 10) : 0;
  const s = match[4] ? parseInt(match[4], 10) : 0;
  if (h > 14 || m > 59 || s > 59) return null;
  const total = sign * (h * 60 + m + s / 60);
  return Math.abs(total) <= 840 ? total : null;
}

export function jdToLocalTimeStr(jdUt: number | null, offsetMinutes: number): string {
  if (jdUt === null) return '—';
  const localJd = jdUt + offsetMinutes / 1440;
  const frac = localJd + 0.5 - Math.floor(localJd + 0.5);
  const totalSec = Math.round(frac * 86400) % 86400;
  const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function nowAsJdUt(): number {
  return Date.now() / 86400000 + 2440587.5;
}

export function getLocalTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${String(y).padStart(4, '0')}-${m}-${d}`;
}

export function getLocalNowTimeStr(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8',
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatDmShort(deg: number): string {
  const totalMin = Math.floor(Math.max(0, deg) * 60 + 1e-6);
  const d = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}′`;
}

export function formatSlotRefCaption(
  chartRes: FullChartResult,
  view: ChartViewId,
  locale: Locale,
  terminology: TerminologyStyle,
  compact = false,
): string {
  const meta = getChartViewMeta(view, locale);
  const refSign = getChartViewLagnaSign(chartRes, view);
  const signStr = formatRashiName(refSign, locale, terminology);
  if (view === 'D1' || view === 'CHALIT') {
    if (compact) {
      return `${signStr} ${formatDmShort(chartRes.lagna.degreeInSign)}`;
    }
    return `${meta.refLabel}: ${signStr} ${formatDms(chartRes.lagna.degreeInSign)}`;
  }
  if (view === 'CHANDRA') {
    return `${signStr} ${compact ? formatDmShort(chartRes.grahas.Moon.degreeInSign) : formatDms(chartRes.grahas.Moon.degreeInSign)}`;
  }
  if (view === 'SURYA') {
    return `${signStr} ${compact ? formatDmShort(chartRes.grahas.Sun.degreeInSign) : formatDms(chartRes.grahas.Sun.degreeInSign)}`;
  }
  return compact ? signStr : `${meta.refLabel}: ${signStr}`;
}

/**
 * Shifts a local ISO date-time string (`YYYY-MM-DDTHH:MM:SS`) by `deltaSeconds`,
 * preserving Gregorian civil date rollover cleanly without touching timezone offsets.
 */
export function shiftIsoLocalDateTimeSeconds(iso: string, deltaSeconds: number): string {
  if (!deltaSeconds) return iso;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return iso;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? '0');
  const ms = Date.UTC(year, month - 1, day, hour, minute, second) + deltaSeconds * 1000;
  const d = new Date(ms);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

/**
 * Builds a clean, privacy-safe document title used by browsers as the default PDF filename
 * during print / Save as PDF.
 */
export function buildPrintDocumentTitle(
  title: string,
  birthDate: string,
  anonymize: boolean,
  locale: Locale,
): string {
  const safeBase = (anonymize ? UI_TEXT[locale].nativeAnon : title)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const label = safeBase || UI_TEXT[locale].native;
  const datePart = birthDate.trim();
  return datePart
    ? `${label} (${datePart}) — ${UI_TEXT[locale].appTitle}`
    : `${label} — ${UI_TEXT[locale].appTitle}`;
}
