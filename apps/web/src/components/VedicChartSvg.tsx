import type {
  CelestialBody,
  FullChartResult,
  RashiIndex,
  SevenGraha,
  TransitResult,
  VargaId,
} from '@jyotish/core';
import {
  ALL_GRAHAS,
  calculateAshtakavarga,
  calculateJaiminiSummary,
  charaKarakas,
  formatDms,
  getRashiDrishtiTargets,
  getVargaSignDignity,
  SHODASHAVARGAS,
} from '@jyotish/core';
import type { DetectedYoga } from '@jyotish/rules';
import { getFullAspectOffsets } from '@jyotish/rules/aspects';
import { memo, useId, useMemo } from 'react';
import {
  formatGrahaName,
  formatGrahaShort,
  formatRashiName,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
  UI_TEXT,
} from '../i18n/terms.ts';

export type ChartStyle = 'north' | 'south';
export type ChartViewId = VargaId | 'CHANDRA' | 'SURYA' | 'CHALIT';

export interface ChartLayers {
  degrees: boolean;
  statuses: boolean;
  upagrahas: boolean;
  chalitShift: boolean;
  moonHouses: boolean;
  yogaMarkers?: boolean;
  charaKarakas?: boolean;
  ashtakavargaSav?: boolean;
  transits?: boolean;
  arudhas?: boolean;
  rashiDrishti?: boolean;
}

export function getChartViewLagnaSign(chart: FullChartResult, view: ChartViewId): RashiIndex {
  if (view === 'CHANDRA') return chart.grahas.Moon.signIndex;
  if (view === 'SURYA') return chart.grahas.Sun.signIndex;
  if (view === 'CHALIT') return chart.lagna.signIndex;
  return chart.vargas[view].lagnaSign;
}

export function getChartViewShortTab(view: ChartViewId, locale: Locale): string {
  if (view === 'CHANDRA') return locale === 'ru' ? 'Луна' : 'Moon';
  if (view === 'SURYA') return locale === 'ru' ? 'Солнце' : 'Sun';
  if (view === 'CHALIT') return locale === 'ru' ? 'Чалит' : 'Chalit';
  return view.replace(/^D/, 'D-');
}

export function getChartViewMeta(
  view: ChartViewId,
  locale: Locale,
): {
  id: string;
  ru: string;
  en: string;
  domainRu: string;
  domainEn: string;
  refLabel: string;
  cornerMark: string;
} {
  const t = UI_TEXT[locale];
  if (view === 'CHANDRA') {
    return {
      id: locale === 'ru' ? 'Луна' : 'Moon',
      ru: 'Чандра-лагна',
      en: 'Chandra Lagna',
      domainRu: UI_TEXT.ru.chandraDomain,
      domainEn: UI_TEXT.en.chandraDomain,
      refLabel: t.chandraRef,
      cornerMark: 'Mo',
    };
  }
  if (view === 'SURYA') {
    return {
      id: locale === 'ru' ? 'Солнце' : 'Sun',
      ru: 'Сурья-лагна',
      en: 'Surya Lagna',
      domainRu: UI_TEXT.ru.suryaDomain,
      domainEn: UI_TEXT.en.suryaDomain,
      refLabel: t.suryaRef,
      cornerMark: 'Su',
    };
  }
  if (view === 'CHALIT') {
    return {
      id: locale === 'ru' ? 'Чалит' : 'Chalit',
      ru: 'Бхава-чалит',
      en: 'Bhava Chalit',
      domainRu: UI_TEXT.ru.chalitDomain,
      domainEn: UI_TEXT.en.chalitDomain,
      refLabel: t.lagna,
      cornerMark: t.lagnaShort,
    };
  }
  const v = SHODASHAVARGAS.find((item) => item.id === view)!;
  return {
    ...v,
    refLabel: t.lagna,
    cornerMark: t.lagnaShort,
  };
}

interface CellItem {
  key: string;
  body?: CelestialBody;
  label: string;
  isRetro?: boolean;
  isTransit?: boolean;
  degText?: string;
  statusText?: string;
  karakaText?: string;
  transitFullDeg?: string;
  tone: 'default' | 'benefic' | 'malefic' | 'upagraha' | 'transit';
}

interface VedicChartSvgProps {
  chart: FullChartResult;
  varga: ChartViewId;
  style: ChartStyle;
  retroStyle?: RetrogradeStyle;
  layers: ChartLayers;
  locale: Locale;
  terminology: TerminologyStyle;
  selectedGraha: CelestialBody | null;
  onSelectGraha: (body: CelestialBody | null) => void;
  compact?: boolean;
  /** Активная подсвечиваемая йога/связь (отображается только если совпадает с линзой этой карты) */
  highlightedYoga?: DetectedYoga | null;
  /** Опциональная карта количества йог по знакам для тихих угловых микро-меток (когда включён слой yogaMarkers) */
  yogaCountBySign?: ReadonlyMap<RashiIndex, number>;
  /** Опциональные транзитные положения планет для слоя Гочары поверх D-1 / Чандры */
  transitSky?: TransitResult | null;
  /** Временная Лагна для поворота карты от любого дома (Бхават-бхавам, применяется к D-1) */
  rotatedLagnaSign?: RashiIndex | null;
  /** Клик по номеру знака для поворота карты от выбранного дома */
  onRotateToSign?: (sign: RashiIndex | null) => void;
  /** Явная подсветка выбранного дома (Simple mode): знак получает рамку. */
  highlightedHouse?: number | null;
  /** Клик/Enter по номеру знака выбирает дом (Simple mode). */
  onSelectHouse?: (house: number) => void;
}

export function getAspectOffsets(
  body: CelestialBody,
  ketuAspects: boolean,
): readonly { offset: number; label: string }[] {
  return getFullAspectOffsets(body, ketuAspects).map((offset) => ({
    offset,
    label: String(offset + 1),
  }));
}

interface NorthHouseGeom {
  house: number;
  points: string;
  shape: 'diamond' | 'wide_tri_top' | 'wide_tri_bottom' | 'tall_tri_left' | 'tall_tri_right';
  cx: number;
  cy: number;
  boxW: number;
  signX: number;
  signY: number;
  badgeX: number;
  badgeY: number;
  moonX: number;
  moonY: number;
  moonAnchor: 'start' | 'middle' | 'end';
}

const NORTH_HOUSES: readonly NorthHouseGeom[] = [
  {
    house: 1,
    points: '200,8 104,104 200,200 296,104',
    shape: 'diamond',
    cx: 200,
    cy: 96,
    boxW: 122,
    signX: 200,
    signY: 184,
    badgeX: 200,
    badgeY: 26,
    moonX: 282,
    moonY: 107,
    moonAnchor: 'end',
  },
  {
    house: 2,
    points: '8,8 200,8 104,104',
    shape: 'wide_tri_top',
    cx: 104,
    cy: 38,
    boxW: 150,
    signX: 104,
    signY: 92,
    badgeX: 104,
    badgeY: 79,
    moonX: 23,
    moonY: 19,
    moonAnchor: 'start',
  },
  {
    house: 3,
    points: '8,8 8,200 104,104',
    shape: 'tall_tri_left',
    cx: 36,
    cy: 104,
    boxW: 66,
    signX: 88,
    signY: 108,
    badgeX: 22,
    badgeY: 44,
    moonX: 12,
    moonY: 173,
    moonAnchor: 'start',
  },
  {
    house: 4,
    points: '8,200 104,104 200,200 104,296',
    shape: 'diamond',
    cx: 98,
    cy: 200,
    boxW: 118,
    signX: 180,
    signY: 204,
    badgeX: 28,
    badgeY: 204,
    moonX: 104,
    moonY: 125,
    moonAnchor: 'middle',
  },
  {
    house: 5,
    points: '8,200 8,392 104,296',
    shape: 'tall_tri_left',
    cx: 36,
    cy: 296,
    boxW: 66,
    signX: 88,
    signY: 300,
    badgeX: 22,
    badgeY: 366,
    moonX: 12,
    moonY: 233,
    moonAnchor: 'start',
  },
  {
    house: 6,
    points: '8,392 200,392 104,296',
    shape: 'wide_tri_bottom',
    cx: 104,
    cy: 362,
    boxW: 150,
    signX: 104,
    signY: 315,
    badgeX: 104,
    badgeY: 329,
    moonX: 23,
    moonY: 387,
    moonAnchor: 'start',
  },
  {
    house: 7,
    points: '200,200 104,296 200,392 296,296',
    shape: 'diamond',
    cx: 200,
    cy: 304,
    boxW: 122,
    signX: 200,
    signY: 224,
    badgeX: 200,
    badgeY: 380,
    moonX: 282,
    moonY: 299,
    moonAnchor: 'end',
  },
  {
    house: 8,
    points: '200,392 392,392 296,296',
    shape: 'wide_tri_bottom',
    cx: 296,
    cy: 362,
    boxW: 150,
    signX: 296,
    signY: 315,
    badgeX: 296,
    badgeY: 329,
    moonX: 377,
    moonY: 387,
    moonAnchor: 'end',
  },
  {
    house: 9,
    points: '392,392 392,200 296,296',
    shape: 'tall_tri_right',
    cx: 364,
    cy: 296,
    boxW: 66,
    signX: 312,
    signY: 300,
    badgeX: 378,
    badgeY: 366,
    moonX: 388,
    moonY: 233,
    moonAnchor: 'end',
  },
  {
    house: 10,
    points: '200,200 296,104 392,200 296,296',
    shape: 'diamond',
    cx: 302,
    cy: 200,
    boxW: 118,
    signX: 220,
    signY: 204,
    badgeX: 372,
    badgeY: 204,
    moonX: 296,
    moonY: 125,
    moonAnchor: 'middle',
  },
  {
    house: 11,
    points: '392,8 392,200 296,104',
    shape: 'tall_tri_right',
    cx: 364,
    cy: 104,
    boxW: 66,
    signX: 312,
    signY: 108,
    badgeX: 378,
    badgeY: 44,
    moonX: 388,
    moonY: 173,
    moonAnchor: 'end',
  },
  {
    house: 12,
    points: '200,8 392,8 296,104',
    shape: 'wide_tri_top',
    cx: 296,
    cy: 38,
    boxW: 150,
    signX: 296,
    signY: 92,
    badgeX: 296,
    badgeY: 79,
    moonX: 377,
    moonY: 19,
    moonAnchor: 'end',
  },
];

// South Indian fixed sign grid: [signIndex, col (0..3), row (0..3)]
const SOUTH_SIGNS: readonly [RashiIndex, number, number][] = [
  [11, 0, 0],
  [0, 1, 0],
  [1, 2, 0],
  [2, 3, 0],
  [3, 3, 1],
  [4, 3, 2],
  [5, 3, 3],
  [6, 2, 3],
  [7, 1, 3],
  [8, 0, 3],
  [9, 0, 2],
  [10, 0, 1],
];

interface PositionedItem {
  item: CellItem;
  x: number;
  y: number;
  fontSize: number;
  textAnchor: 'start' | 'middle' | 'end';
  showDeg: boolean;
  showKaraka: boolean;
  hitW: number;
  hitH: number;
}

/**
 * Размещает грахи в любой ячейке (ромб, квадрат, широкий или высокий треугольник),
 * математически гарантируя отсутствие вылета текста за диагональные рёбра треугольников.
 */
function layoutItemsForShape(
  items: readonly CellItem[],
  cx: number,
  cy: number,
  boxW: number,
  shape: NorthHouseGeom['shape'] | 'square',
  wantDegrees: boolean,
  compact: boolean,
): PositionedItem[] {
  const count = items.length;
  if (count === 0) return [];
  const hasKaraka = !compact && items.some((it) => Boolean(it.karakaText));
  const hasDenseStatus = items.some((it) => (it.statusText?.length ?? 0) >= 2);

  // 1. Wide triangles (Houses 2, 6, 8, 12): trapezoidal rows from wide base toward narrow apex
  if (shape === 'wide_tri_top' || shape === 'wide_tri_bottom') {
    const isTop = shape === 'wide_tri_top';
    const baseY = isTop ? 8 : 392;
    const dir = isTop ? 1 : -1;

    const showKaraka = !compact && count <= 3;
    const hasVisibleKaraka = showKaraka && hasKaraka;
    const showDeg = wantDegrees && !compact && (hasVisibleKaraka ? count <= 1 : count <= 2);
    const fontSize =
      count <= 1
        ? 12.2
        : count === 2
          ? hasVisibleKaraka
            ? 10.8
            : 11.8
          : count === 3
            ? hasVisibleKaraka
              ? 10.0
              : hasDenseStatus
                ? 10.2
                : 11.0
            : count <= 4
              ? 10.6
              : count <= 6
                ? 10.2
                : 9.8;
    const lineHeight = count <= 4 ? 14.2 : 12.8;

    // Distribute items across trapezoidal rows: widest row closest to horizontal outer wall
    let rowCapacities: number[];
    if (count <= 2) rowCapacities = [count];
    else if (count === 3) rowCapacities = [2, 1];
    else if (count === 4) rowCapacities = [3, 1];
    else if (count === 5) rowCapacities = [3, 2];
    else if (count === 6) rowCapacities = [4, 2];
    else if (count === 7) rowCapacities = [4, 3];
    else rowCapacities = [4, 3, count - 7];

    const rows: CellItem[][] = [];
    let cursor = 0;
    for (const cap of rowCapacities) {
      if (cursor >= count) break;
      rows.push(items.slice(cursor, cursor + cap));
      cursor += cap;
    }

    const startDist = rows.length === 1 ? 26 : 16.5;
    const positioned: PositionedItem[] = [];
    rows.forEach((rowItems, rIdx) => {
      const distFromBase = startDist + rIdx * lineHeight;
      const y = baseY + dir * distFromBase + (isTop ? fontSize * 0.3 : fontSize * 0.2);
      // Exact safe horizontal width inside 45° triangle at distance distFromBase from outer wall
      const safeSpan = Math.max(44, 192 - 2 * distFromBase - 36);
      const colW = safeSpan / rowItems.length;
      rowItems.forEach((item, cIdx) => {
        const x = cx - safeSpan / 2 + colW * (cIdx + 0.5);
        positioned.push({
          item,
          x,
          y,
          fontSize,
          textAnchor: 'middle',
          showDeg,
          showKaraka,
          hitW: Math.max(24, colW),
          hitH: Math.max(16, lineHeight),
        });
      });
    });
    return positioned;
  }

  // 2. Tall triangles (Houses 3, 5, 9, 11): vertical base column near outer wall + optional short inner column
  if (shape === 'tall_tri_left' || shape === 'tall_tri_right') {
    const isLeft = shape === 'tall_tri_left';
    const anchor: 'start' | 'end' = isLeft ? 'start' : 'end';
    const outerX = isLeft ? 16 : 384;
    const innerX = isLeft ? 45 : 355;

    const showKaraka = !compact && count <= 4;
    const hasVisibleKaraka = showKaraka && hasKaraka;
    const showDeg =
      wantDegrees &&
      !compact &&
      (hasVisibleKaraka ? count <= 1 : count <= (hasDenseStatus ? 2 : 3));

    if (count <= 5) {
      const fontSize =
        count <= 2
          ? hasVisibleKaraka
            ? 11.2
            : 12.0
          : count <= 4
            ? hasVisibleKaraka
              ? 10.2
              : 11.2
            : 10.4;
      const lineHeight = count <= 3 ? 15.8 : 14.0;
      const startY = cy - ((count - 1) * lineHeight) / 2 + fontSize * 0.35;
      return items.map((item, idx) => ({
        item,
        x: outerX,
        y: startY + idx * lineHeight,
        fontSize,
        textAnchor: anchor,
        showDeg,
        showKaraka,
        hitW: 48,
        hitH: Math.max(16, lineHeight),
      }));
    }

    // Stellium (6–9 items): 5 items in outer long column, remaining 1–4 in inner shorter column
    const col1Items = items.slice(0, 5);
    const col2Items = items.slice(5);
    const fontSize = 10.0;
    const lineHeight = 13.2;
    const positioned: PositionedItem[] = [];

    const startY1 = cy - ((col1Items.length - 1) * lineHeight) / 2 + fontSize * 0.35;
    col1Items.forEach((item, idx) => {
      positioned.push({
        item,
        x: outerX,
        y: startY1 + idx * lineHeight,
        fontSize,
        textAnchor: anchor,
        showDeg: false,
        showKaraka: false,
        hitW: 28,
        hitH: 14,
      });
    });

    const startY2 = cy - ((col2Items.length - 1) * lineHeight) / 2 + fontSize * 0.35;
    col2Items.forEach((item, idx) => {
      positioned.push({
        item,
        x: innerX,
        y: startY2 + idx * lineHeight,
        fontSize,
        textAnchor: anchor,
        showDeg: false,
        showKaraka: false,
        hitW: 26,
        hitH: 14,
      });
    });

    return positioned;
  }

  // 3. Square (South Indian) & Diamond (North Indian houses 1, 4, 7, 10)
  let cols = 1;
  let fontSize = 12;
  let lineHeight = 16;
  let showDeg = wantDegrees && !compact;
  const showKaraka = !compact && (shape === 'square' ? count <= 4 : count <= 5);
  const hasVisibleKaraka = showKaraka && hasKaraka;

  if (shape === 'square') {
    if (count <= 2) {
      cols = 1;
      fontSize = hasVisibleKaraka ? 11.8 : 12.4;
      lineHeight = 17;
      showDeg = wantDegrees && !compact && (!hasVisibleKaraka || count === 1);
    } else if (count === 3 && (hasVisibleKaraka || hasDenseStatus)) {
      cols = 1;
      fontSize = 10.6;
      lineHeight = 15;
      showDeg = false;
    } else if (count === 4 && hasVisibleKaraka) {
      cols = 1;
      fontSize = 10.0;
      lineHeight = 13.8;
      showDeg = false;
    } else if (count <= 4) {
      cols = 2;
      fontSize = 11.0;
      lineHeight = 15.2;
      showDeg = false;
    } else if (count <= 6) {
      cols = 2;
      fontSize = 10.6;
      lineHeight = 14.2;
      showDeg = false;
    } else {
      cols = 2;
      fontSize = 9.8;
      lineHeight = 13.2;
      showDeg = false;
    }
  } else {
    // Diamond
    if (count <= 2) {
      cols = 1;
      fontSize = hasVisibleKaraka ? 12.2 : 12.8;
      lineHeight = items.some((it) => it.isTransit) ? 20 : 17;
      showDeg = wantDegrees && !compact && (!hasVisibleKaraka || count === 1);
    } else if (count === 3 && hasVisibleKaraka) {
      cols = 1;
      fontSize = 11.0;
      lineHeight = 15.6;
      showDeg = false;
    } else if (count <= 4) {
      cols = 2;
      fontSize = hasVisibleKaraka ? 10.6 : 11.4;
      lineHeight = 15.8;
      showDeg = wantDegrees && !compact && !hasVisibleKaraka && count <= 3;
    } else if (count <= 6) {
      cols = 2;
      fontSize = hasVisibleKaraka ? 10.0 : 10.8;
      lineHeight = 14.2;
      showDeg = false;
    } else {
      cols = 3;
      fontSize = 9.8;
      lineHeight = 13.2;
      showDeg = false;
    }
  }

  const rows = Math.ceil(count / cols);
  const colW = boxW / cols;
  const startY = cy - ((rows - 1) * lineHeight) / 2 + fontSize * 0.35;

  const positioned: PositionedItem[] = items.map((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      item,
      x: cx - boxW / 2 + colW * (col + 0.5),
      y: startY + row * lineHeight,
      fontSize,
      textAnchor: 'middle',
      showDeg,
      showKaraka,
      hitW: Math.max(26, colW),
      hitH: Math.max(16, lineHeight),
    };
  });

  return positioned;
}

function wrapTwoLines(text: string, maxChars: number): [string] | [string, string] {
  if (text.length <= maxChars) return [text];
  const words = text.split(/\s+/);
  let line1 = '';
  let splitIdx = 0;
  for (let i = 0; i < words.length; i++) {
    const cand = line1 ? `${line1} ${words[i]}` : words[i]!;
    if (cand.length > maxChars && line1.length > 0) break;
    line1 = cand;
    splitIdx = i + 1;
  }
  const line2 = words.slice(splitIdx).join(' ');
  return line2 ? [line1, line2] : [line1];
}

function buildItemsBySign(
  chart: FullChartResult,
  view: ChartViewId,
  layers: ChartLayers,
  transitSky?: TransitResult | null,
): { itemsBySign: Map<RashiIndex, CellItem[]>; lagnaSign: RashiIndex } {
  const map = new Map<RashiIndex, CellItem[]>();
  const isChalit = view === 'CHALIT';
  const isD1 = view === 'D1';
  const isRashiRotated = view === 'CHANDRA' || view === 'SURYA';
  const isRashiBase = isD1 || isRashiRotated || isChalit;
  const vargaChart = isRashiBase ? chart.vargas.D1 : chart.vargas[view];
  const lagnaSign = getChartViewLagnaSign(chart, view);
  const karakaMap =
    layers.charaKarakas && isRashiBase
      ? charaKarakas(chart.grahas, chart.config.charaKarakaScheme)
      : null;

  for (const body of ALL_GRAHAS) {
    const g = chart.grahas[body];
    const chalitHouse = chart.chalit.grahaChalitHouse[body];
    const signIndex: RashiIndex = isChalit
      ? (((lagnaSign + chalitHouse - 1) % 12) as RashiIndex)
      : vargaChart.grahas[body].signIndex;
    const degInt = Math.floor(g.degreeInSign);

    // P0 1.5 fix: in divisional charts (D-2..D-60), compute sign-only dignity in that varga!
    const dignity = isRashiBase ? g.dignity : getVargaSignDignity(body, signIndex);

    const isRetro = layers.statuses && g.isRetrograde && body !== 'Rahu' && body !== 'Ketu';
    const statusParts: string[] = [];
    if (layers.statuses) {
      if (isRashiBase && g.isStationary) statusParts.push('S');
      if (isRashiBase && g.isCombust) statusParts.push('^');
      if (dignity === 'exalted') statusParts.push('↑');
      if (dignity === 'debilitated') statusParts.push('↓');
      if ((isRashiBase || view === 'D9') && g.isVargottama) statusParts.push('▫');
    }
    if (layers.chalitShift && isD1 && chalitHouse !== g.wholeSignHouse) {
      statusParts.push('*');
    }

    const tone: CellItem['tone'] =
      dignity === 'exalted' || dignity === 'own' || dignity === 'moolatrikona'
        ? 'benefic'
        : dignity === 'debilitated' || (isRashiBase && g.isCombust)
          ? 'malefic'
          : 'default';

    const karakaRole = karakaMap?.[body];
    const list = map.get(signIndex) ?? [];
    list.push({
      key: body,
      body,
      label: formatGrahaShort(body),
      ...(isRetro ? { isRetro: true } : {}),
      ...(isRashiBase ? { degText: `${String(degInt).padStart(2, '0')}°` } : {}),
      ...(statusParts.length > 0 ? { statusText: statusParts.join('') } : {}),
      ...(karakaRole ? { karakaText: karakaRole } : {}),
      tone,
    });
    map.set(signIndex, list);
  }

  if (layers.transits && transitSky && (isD1 || view === 'CHANDRA')) {
    for (const body of ALL_GRAHAS) {
      const tp = transitSky.grahas[body];
      const degInt = Math.floor(tp.degreeInSign);
      const list = map.get(tp.signIndex) ?? [];
      list.push({
        key: `tr-${body}`,
        body,
        isTransit: true,
        label: formatGrahaShort(body),
        ...(tp.isRetrograde && body !== 'Rahu' && body !== 'Ketu' ? { isRetro: true } : {}),
        degText: `${String(degInt).padStart(2, '0')}°`,
        transitFullDeg: formatDms(Math.min(30 - 1 / 3600, tp.degreeInSign)),
        tone: 'transit',
      });
      map.set(tp.signIndex, list);
    }
  }

  if (layers.upagrahas && !isChalit) {
    const gSign = vargaChart.gulikaSign;
    const mSign = vargaChart.mandiSign;
    if (gSign !== undefined && mSign !== undefined && gSign === mSign) {
      const list = map.get(gSign) ?? [];
      list.push({
        key: 'gulika-mandi',
        label: 'Gk/Md',
        tone: 'upagraha',
      });
      map.set(gSign, list);
    } else {
      if (gSign !== undefined) {
        const list = map.get(gSign) ?? [];
        list.push({
          key: 'gulika',
          label: 'Gk',
          tone: 'upagraha',
        });
        map.set(gSign, list);
      }
      if (mSign !== undefined) {
        const list = map.get(mSign) ?? [];
        list.push({
          key: 'mandi',
          label: 'Md',
          tone: 'upagraha',
        });
        map.set(mSign, list);
      }
    }
  }

  return { itemsBySign: map, lagnaSign };
}

export const VedicChartSvg = memo(function VedicChartSvg({
  chart,
  varga,
  style,
  retroStyle = 'parentheses',
  layers,
  locale,
  terminology,
  selectedGraha,
  onSelectGraha,
  compact = false,
  highlightedYoga = null,
  yogaCountBySign,
  transitSky = null,
  rotatedLagnaSign = null,
  onRotateToSign,
  highlightedHouse = null,
  onSelectHouse,
}: VedicChartSvgProps) {
  const clipId = useId();
  const isChalit = varga === 'CHALIT';
  const isRashiRotated = varga === 'CHANDRA' || varga === 'SURYA';
  const isRashiBase = varga === 'D1' || isRashiRotated || isChalit;
  const vargaMeta = getChartViewMeta(varga, locale);
  const showMoonOverlay = layers.moonHouses && (varga === 'D1' || isChalit);
  const showAvOverlay =
    Boolean(layers.ashtakavargaSav) && (varga === 'D1' || varga === 'CHANDRA' || varga === 'SURYA');
  const showArudhaOverlay =
    Boolean(layers.arudhas) && (varga === 'D1' || varga === 'CHANDRA' || varga === 'SURYA');
  const moonSignIndex = chart.grahas.Moon.signIndex;

  const avData = useMemo(
    () => (showAvOverlay ? calculateAshtakavarga(chart) : null),
    [showAvOverlay, chart],
  );
  const jaiminiData = useMemo(
    () => (showArudhaOverlay ? calculateJaiminiSummary(chart) : null),
    [showArudhaOverlay, chart],
  );
  const selectedSevenGraha: SevenGraha | null =
    selectedGraha && selectedGraha !== 'Rahu' && selectedGraha !== 'Ketu' ? selectedGraha : null;

  const activeYoga = highlightedYoga && highlightedYoga.lens === varga ? highlightedYoga : null;
  const yogaSignSet = new Set<RashiIndex>(activeYoga ? activeYoga.signs : []);
  const yogaGrahaSet = new Set<CelestialBody>(activeYoga ? activeYoga.grahas : []);
  const yogaToneFill = activeYoga
    ? activeYoga.tone === 'benefic'
      ? 'var(--benefic-soft)'
      : activeYoga.tone === 'malefic'
        ? 'var(--malefic-soft)'
        : activeYoga.tone === 'warn'
          ? 'var(--warn-bg)'
          : 'var(--accent-soft)'
    : 'transparent';
  const yogaToneStroke = activeYoga
    ? activeYoga.tone === 'benefic'
      ? 'var(--benefic)'
      : activeYoga.tone === 'malefic'
        ? 'var(--malefic)'
        : activeYoga.tone === 'warn'
          ? 'var(--drishti-stroke)'
          : 'var(--accent)'
    : 'var(--accent)';
  const showYogaMarkers =
    Boolean(layers.yogaMarkers) && Boolean(yogaCountBySign && yogaCountBySign.size > 0);

  const { itemsBySign, lagnaSign: baseLagnaSign } = buildItemsBySign(
    chart,
    varga,
    layers,
    transitSky,
  );
  const isRotatedView =
    varga === 'D1' && rotatedLagnaSign !== null && rotatedLagnaSign !== baseLagnaSign;
  const lagnaSign: RashiIndex = isRotatedView ? rotatedLagnaSign : baseLagnaSign;
  const canRotateByClick = varga === 'D1' && Boolean(onRotateToSign);
  const canSelectHouseByNumber = varga === 'D1' && Boolean(onSelectHouse);
  const selectedHouseSign: RashiIndex | null =
    varga === 'D1' && highlightedHouse
      ? (((lagnaSign + highlightedHouse - 1) % 12) as RashiIndex)
      : null;

  // Compute aspected signs when a graha is selected (Graha Drishti or Jaimini Rashi Drishti)
  const selectedSign: RashiIndex | null = selectedGraha
    ? isChalit
      ? (((lagnaSign + chart.chalit.grahaChalitHouse[selectedGraha] - 1) % 12) as RashiIndex)
      : isRashiRotated
        ? chart.vargas.D1.grahas[selectedGraha].signIndex
        : chart.vargas[varga].grahas[selectedGraha].signIndex
    : null;
  const aspectMap = new Map<RashiIndex, string>();
  const ketuAspects = chart.config.ketuAspects !== false;
  const altHouseLines = Array.from({ length: 12 }, (_, idx) => {
    const house = idx + 1;
    const signIndex = ((lagnaSign + idx) % 12) as RashiIndex;
    const signName = formatRashiName(signIndex, locale, terminology);
    const items = itemsBySign.get(signIndex) ?? [];
    const occupants =
      items.length > 0
        ? items
            .map((it) => {
              const nm = it.body ? formatGrahaName(it.body, locale, terminology) : it.label;
              const details = [it.statusText, it.degText].filter(Boolean).join(' ');
              return details ? `${nm} ${details}` : nm;
            })
            .join(', ')
        : locale === 'ru'
          ? 'нет планет'
          : 'no planets';
    return locale === 'ru'
      ? `Дом ${house}, ${signName}: ${occupants}.`
      : `House ${house}, ${signName}: ${occupants}.`;
  });
  if (selectedGraha && selectedSign !== null) {
    if (layers.rashiDrishti) {
      for (const targetSign of getRashiDrishtiTargets(selectedSign)) {
        aspectMap.set(targetSign, 'RD');
      }
    } else {
      for (const asp of getAspectOffsets(selectedGraha, ketuAspects)) {
        const targetSign = ((selectedSign + asp.offset) % 12) as RashiIndex;
        aspectMap.set(targetSign, asp.label);
      }
    }
  }

  const formatAspectOrdinalEn = (label: string): string => {
    const n = parseInt(label, 10);
    if (n === 1) return '1st house';
    if (n === 2) return '2nd house';
    if (n === 3) return '3rd house';
    return `${label}th house`;
  };

  const selectedGrahaName = selectedGraha
    ? formatGrahaName(selectedGraha, locale, terminology)
    : null;

  const getCellTooltip = (
    isOwn: boolean,
    aspectLabel: string | undefined,
    isMoonSign: boolean,
    isYogaSign: boolean,
  ): string | null => {
    if (isYogaSign && activeYoga) {
      const yogaTitle = locale === 'ru' ? activeYoga.nameRu : activeYoga.nameEn;
      return locale === 'ru'
        ? `Дом участвует в йоге «${yogaTitle}»`
        : `House involved in ${yogaTitle}`;
    }
    if (isOwn && selectedGrahaName) {
      return locale === 'ru'
        ? `${selectedGrahaName}: дом выбранной грахи`
        : `${selectedGrahaName}: selected graha's house`;
    }
    if (aspectLabel && selectedGrahaName) {
      if (aspectLabel === 'RD') {
        return locale === 'ru'
          ? `Раши-дришти (${selectedGrahaName}): знаковый аспект Джаймини`
          : `Rashi Drishti (${selectedGrahaName}): Jaimini sign aspect`;
      }
      return locale === 'ru'
        ? `Аспект (${selectedGrahaName}): ${aspectLabel}-й дом от неё · граха-дришти`
        : `Aspect (${selectedGrahaName}): ${formatAspectOrdinalEn(aspectLabel)} from it · Graha Drishti`;
    }
    if (isMoonSign) {
      return locale === 'ru' ? 'Знак Луны (Чандра-лагна)' : 'Moon sign (Chandra Lagna)';
    }
    return null;
  };

  const getItemColor = (item: CellItem, isSelected: boolean) => {
    if (item.tone === 'transit') return 'var(--moon-layer)';
    if (isSelected) return 'var(--accent)';
    if (item.tone === 'benefic') return 'var(--benefic)';
    if (item.tone === 'malefic') return 'var(--malefic)';
    if (item.tone === 'upagraha') return 'var(--muted)';
    return 'var(--ink)';
  };

  const getAvDisplay = (signIndex: RashiIndex) => {
    if (!avData) return null;
    const savScore = avData.sav[signIndex]!;
    if (selectedSevenGraha) {
      const bavScore = avData.bav[selectedSevenGraha][signIndex]!;
      const pName = formatGrahaName(selectedSevenGraha, locale, terminology);
      return {
        text: `${bavScore}/${savScore}`,
        fill: bavScore >= 5 ? 'var(--benefic)' : bavScore <= 2 ? 'var(--malefic)' : 'var(--muted)',
        tip:
          locale === 'ru'
            ? `Аштакаварга · BAV ${pName}: ${bavScore}/8 · SAV: ${savScore}`
            : `Ashtakavarga · ${pName} BAV: ${bavScore}/8 · SAV: ${savScore}`,
      };
    }
    return {
      text: String(savScore),
      fill: savScore >= 30 ? 'var(--benefic)' : savScore <= 24 ? 'var(--malefic)' : 'var(--muted)',
      tip:
        locale === 'ru'
          ? `Сарваштакаварга (SAV): ${savScore} бинду`
          : `Sarvashtakavarga (SAV): ${savScore} bindus`,
    };
  };

  const getArudhaDisplay = (signIndex: RashiIndex) => {
    const codes = jaiminiData?.arudhasBySign.get(signIndex);
    if (!codes || codes.length === 0) return null;
    const priority = [...codes].sort((a, b) => {
      const score = (c: string) => (c === 'AL' ? 0 : c === 'UL' ? 1 : 2);
      return score(a) - score(b);
    });
    const isMajor = priority.includes('AL') || priority.includes('UL');
    const text = priority.length <= 2 ? priority.join(' ') : `${priority.slice(0, 2).join(' ')}+`;
    return {
      text,
      isMajor,
      tip:
        locale === 'ru'
          ? `Арудха-пады (Джаймини): ${priority.join(', ')}`
          : `Arudha Padas (Jaimini): ${priority.join(', ')}`,
    };
  };

  const getNorthArudhaPos = (h: NorthHouseGeom) => {
    if (h.house === 1) return { x: 248, y: 66, anchor: 'end' as const };
    if (h.house === 2) return { x: 38, y: 21, anchor: 'start' as const };
    if (h.house === 3) return { x: 14, y: 59, anchor: 'start' as const };
    if (h.house === 4) return { x: 104, y: 134, anchor: 'middle' as const };
    if (h.house === 5) return { x: 14, y: 349, anchor: 'start' as const };
    if (h.house === 6) return { x: 38, y: 384, anchor: 'start' as const };
    if (h.house === 7) return { x: 248, y: 338, anchor: 'end' as const };
    if (h.house === 8) return { x: 362, y: 384, anchor: 'end' as const };
    if (h.house === 9) return { x: 386, y: 349, anchor: 'end' as const };
    if (h.house === 10) return { x: 296, y: 134, anchor: 'middle' as const };
    if (h.house === 11) return { x: 386, y: 59, anchor: 'end' as const };
    return { x: 362, y: 21, anchor: 'end' as const };
  };

  const getNorthAvPos = (h: NorthHouseGeom) => {
    if (h.house === 1) return { x: 152, y: 66, anchor: 'start' as const };
    if (h.house === 2) return { x: 162, y: 21, anchor: 'end' as const };
    if (h.house === 3) return { x: 14, y: showMoonOverlay ? 152 : 162, anchor: 'start' as const };
    if (h.house === 4) return { x: 104, y: 274, anchor: 'middle' as const };
    if (h.house === 5) return { x: 14, y: showMoonOverlay ? 255 : 245, anchor: 'start' as const };
    if (h.house === 6) return { x: 162, y: 384, anchor: 'end' as const };
    if (h.house === 7) return { x: 152, y: 338, anchor: 'start' as const };
    if (h.house === 8) return { x: 238, y: 384, anchor: 'start' as const };
    if (h.house === 9) return { x: 386, y: showMoonOverlay ? 255 : 245, anchor: 'end' as const };
    if (h.house === 10) return { x: 296, y: 274, anchor: 'middle' as const };
    if (h.house === 11) return { x: 386, y: showMoonOverlay ? 152 : 162, anchor: 'end' as const };
    return { x: 238, y: 21, anchor: 'start' as const };
  };

  // Cycle or select planet when user taps anywhere inside a house/sign polygon
  const handleCellClick = (items: readonly CellItem[], e: React.MouseEvent) => {
    const grahas = items.filter((it): it is CellItem & { body: CelestialBody } => Boolean(it.body));
    if (grahas.length === 0) {
      onSelectGraha(null);
      return;
    }
    e.stopPropagation();
    const currIdx = selectedGraha ? grahas.findIndex((g) => g.body === selectedGraha) : -1;
    const next = grahas[(currIdx + 1) % grahas.length]!;
    onSelectGraha(next.body);
  };

  const wantDeg = layers.degrees && isRashiBase;

  const renderPositioned = (
    items: readonly CellItem[],
    cx: number,
    cy: number,
    boxW: number,
    shape: NorthHouseGeom['shape'] | 'square',
  ) => {
    const positioned = layoutItemsForShape(items, cx, cy, boxW, shape, wantDeg, compact);

    return positioned.map(
      ({ item, x, y, fontSize, textAnchor, showDeg, showKaraka, hitW, hitH }) => {
        const isSelected =
          !item.isTransit && item.body !== undefined && item.body === selectedGraha;
        const isTransitSelected =
          Boolean(item.isTransit) && item.body !== undefined && item.body === selectedGraha;
        const isYogaGraha =
          !item.isTransit && item.body !== undefined && yogaGrahaSet.has(item.body);
        const tailParts: string[] = [];
        if (item.statusText) tailParts.push(item.statusText);
        if (showDeg && item.degText) tailParts.push(item.degText);
        if (showKaraka && item.karakaText) tailParts.push(item.karakaText);
        const tail = tailParts.length > 0 ? ` ${tailParts.join(' ')}` : '';
        const approxLen =
          (item.isRetro
            ? item.label.length + (retroStyle === 'parentheses' ? 2 : 1)
            : item.label.length) + tail.length;

        const hitX =
          textAnchor === 'start' ? x - 2 : textAnchor === 'end' ? x - hitW + 2 : x - hitW / 2;
        const pillW = Math.min(hitW + 4, Math.max(22, approxLen * fontSize * 0.62 + 8));
        const rawPillX =
          textAnchor === 'start' ? x - 3 : textAnchor === 'end' ? x - pillW + 3 : x - pillW / 2;
        const pillX = Math.max(11, Math.min(389 - pillW, rawPillX));
        const drawX = item.isTransit ? pillX + pillW / 2 : x;
        const drawAnchor: 'start' | 'middle' | 'end' = item.isTransit ? 'middle' : textAnchor;

        const grahaTooltip = item.body
          ? (() => {
              const fullName = formatGrahaName(item.body, locale, terminology);
              if (item.isTransit) {
                const degLabel = item.transitFullDeg ? ` ${item.transitFullDeg}` : '';
                return locale === 'ru'
                  ? `Транзит: ${fullName}${degLabel} — нажмите, чтобы выделить натальную планету`
                  : `Transit: ${fullName}${degLabel} — click to highlight natal planet`;
              }
              const karakaSuffix = item.karakaText ? ` (${item.karakaText})` : '';
              if (isSelected) {
                return locale === 'ru'
                  ? `${fullName}${karakaSuffix} (выбрана) — нажмите ещё раз, чтобы снять подсветку`
                  : `${fullName}${karakaSuffix} (selected) — click again to clear highlight`;
              }
              return locale === 'ru'
                ? `${fullName}${karakaSuffix} — нажмите, чтобы подсветить дом и аспекты (дришти)`
                : `${fullName}${karakaSuffix} — click to highlight house and aspects (drishti)`;
            })()
          : null;

        const body = item.body;
        const inner = (
          <>
            {grahaTooltip && <title>{grahaTooltip}</title>}
            {item.isTransit && (
              <rect
                x={pillX}
                y={y - fontSize * 0.9}
                width={pillW}
                height={fontSize * 1.24}
                rx={3.5}
                fill="var(--moon-soft)"
                stroke="var(--moon-layer)"
                strokeWidth={isTransitSelected ? 1.3 : 0.9}
                strokeDasharray="2.5 1.6"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {isYogaGraha && (
              <rect
                x={pillX}
                y={y - fontSize * 0.92}
                width={pillW}
                height={fontSize * 1.28}
                rx={4}
                fill="var(--surface)"
                stroke={yogaToneStroke}
                strokeWidth={1.25}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {body && (
              <rect x={hitX} y={y - hitH * 0.72} width={hitW} height={hitH} fill="transparent" />
            )}
            <text
              x={drawX}
              y={y}
              textAnchor={drawAnchor}
              fontSize={fontSize}
              fontWeight={isSelected || isYogaGraha ? 700 : 600}
              fill={isYogaGraha ? yogaToneStroke : getItemColor(item, isSelected)}
              style={{
                userSelect: 'none',
                textDecoration: isSelected ? 'underline' : 'none',
              }}
            >
              {item.isRetro ? (
                retroStyle === 'parentheses' ? (
                  `(${item.label})${tail}`
                ) : retroStyle === 'rx' ? (
                  <>
                    {item.label}
                    <tspan dx={fontSize * 0.08} fontSize={fontSize * 0.92}>
                      ℞
                    </tspan>
                    {tail}
                  </>
                ) : (
                  <>
                    {item.label}
                    <tspan fontSize={fontSize * 0.68} dy={-fontSize * 0.28}>
                      R
                    </tspan>
                    {tail && <tspan dy={fontSize * 0.28}>{tail}</tspan>}
                  </>
                )
              ) : (
                `${item.label}${tail}`
              )}
            </text>
          </>
        );

        if (!body) {
          return (
            <g key={item.key} style={{ cursor: 'default' }}>
              {inner}
            </g>
          );
        }

        return (
          <g
            key={item.key}
            role="button"
            tabIndex={0}
            aria-label={grahaTooltip ?? undefined}
            aria-pressed={isSelected}
            style={{ cursor: 'pointer' }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectGraha(body === selectedGraha ? null : body);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onSelectGraha(body === selectedGraha ? null : body);
              }
            }}
          >
            {inner}
            <rect
              className="chart-focus-ring"
              x={(item.isTransit ? Math.min(hitX, pillX) : hitX) - 2}
              y={y - hitH * 0.72 - 1}
              width={(item.isTransit ? Math.max(hitW, pillW) : hitW) + 4}
              height={hitH + 2}
              rx={4}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={1.8}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        );
      },
    );
  };

  // Single-focus curved connection arc between two signs when a pairwise yoga is highlighted
  const renderYogaLinksOverlay = (signCenter: (sign: RashiIndex) => { x: number; y: number }) => {
    if (!activeYoga || activeYoga.links.length === 0) return null;
    const pairwise = activeYoga.links.filter((l) => l.fromSign !== l.toSign);
    if (pairwise.length === 0) return null;

    return (
      <g style={{ pointerEvents: 'none' }}>
        {pairwise.map((link, idx) => {
          const p1 = signCenter(link.fromSign);
          const p2 = signCenter(link.toSign);
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          // Gently bow curve toward chart center (200, 200) for clean readability
          const cx = mx + (200 - mx) * 0.24;
          const cy = my + (200 - my) * 0.24;
          const badgeX = 0.25 * p1.x + 0.5 * cx + 0.25 * p2.x;
          const badgeY = 0.25 * p1.y + 0.5 * cy + 0.25 * p2.y;

          return (
            <g key={`${link.kind}-${idx}`}>
              <path
                d={`M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}`}
                fill="none"
                stroke={yogaToneStroke}
                strokeWidth={1.6}
                strokeDasharray="4 3"
                opacity={0.85}
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={p1.x} cy={p1.y} r={3} fill={yogaToneStroke} opacity={0.85} />
              <circle cx={p2.x} cy={p2.y} r={3} fill={yogaToneStroke} opacity={0.85} />
              <rect
                x={badgeX - 10}
                y={badgeY - 8.5}
                width={20}
                height={17}
                rx={8.5}
                fill="var(--surface)"
                stroke={yogaToneStroke}
                strokeWidth={1.2}
                vectorEffect="non-scaling-stroke"
              />
              <text
                x={badgeX}
                y={badgeY + 3.5}
                textAnchor="middle"
                fontSize={11.8}
                fontWeight={700}
                fill={yogaToneStroke}
              >
                {link.glyph}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  const titleText = `${vargaMeta.id} · ${locale === 'ru' ? vargaMeta.ru : vargaMeta.en}`;
  const lagnaFullText = `${vargaMeta.refLabel}: ${formatRashiName(lagnaSign, locale, terminology)}`;
  const domainText = locale === 'ru' ? vargaMeta.domainRu : vargaMeta.domainEn;
  const lagnaLines = wrapTwoLines(lagnaFullText, 24);
  const domainLines = wrapTwoLines(domainText, 26);

  const svgNode =
    style === 'south' ? (
      (() => {
        const cell = 96;
        const pad = 8;
        return (
          <svg
            viewBox="6 6 388 388"
            width="100%"
            height="100%"
            className="vedic-chart-svg"
            role="group"
            aria-label={`${titleText}. ${lagnaFullText}`}
            onClick={() => onSelectGraha(null)}
            style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
          >
            <defs>
              <clipPath id={clipId}>
                <rect
                  x={pad + cell + 6}
                  y={pad + cell + 6}
                  width={cell * 2 - 12}
                  height={cell * 2 - 12}
                />
              </clipPath>
            </defs>

            <rect
              x={pad}
              y={pad}
              width={cell * 4}
              height={cell * 4}
              fill="var(--surface)"
              stroke="var(--border-strong)"
              strokeWidth={1.3}
              vectorEffect="non-scaling-stroke"
            />

            {SOUTH_SIGNS.map(([signIndex, col, row]) => {
              const x = pad + col * cell;
              const y = pad + row * cell;
              const isOwn = selectedSign === signIndex;
              const isHighlightedHouse = selectedHouseSign === signIndex;
              const isYogaSign = yogaSignSet.has(signIndex);
              const aspectLabel = aspectMap.get(signIndex);
              const isLagna = signIndex === lagnaSign;
              const moonHouseNum = ((signIndex - moonSignIndex + 12) % 12) + 1;
              const isMoonSign = showMoonOverlay && moonHouseNum === 1;
              const items = itemsBySign.get(signIndex) ?? [];
              const houseYogas = showYogaMarkers ? (yogaCountBySign?.get(signIndex) ?? 0) : 0;
              const cellTooltip = getCellTooltip(isOwn, aspectLabel, isMoonSign, isYogaSign);

              return (
                <g key={signIndex} onClick={(e) => handleCellClick(items, e)}>
                  {cellTooltip && <title>{cellTooltip}</title>}
                  <rect
                    x={x}
                    y={y}
                    width={cell}
                    height={cell}
                    fill={
                      isHighlightedHouse
                        ? 'var(--accent-soft)'
                        : isYogaSign
                          ? yogaToneFill
                          : isOwn
                            ? 'var(--accent-soft)'
                            : aspectLabel
                              ? 'var(--drishti-fill)'
                              : isMoonSign
                                ? 'var(--moon-soft)'
                                : 'transparent'
                    }
                    stroke={
                      isHighlightedHouse
                        ? 'var(--accent)'
                        : isYogaSign
                          ? yogaToneStroke
                          : 'var(--border-strong)'
                    }
                    strokeWidth={isHighlightedHouse ? 2.2 : isYogaSign ? 1.6 : 1}
                    vectorEffect="non-scaling-stroke"
                  />
                  {isLagna && (
                    <>
                      <line
                        x1={x}
                        y1={y + 18}
                        x2={x + 18}
                        y2={y}
                        stroke="var(--accent)"
                        strokeWidth={1.3}
                        vectorEffect="non-scaling-stroke"
                      />
                      <line
                        x1={x}
                        y1={y + 23}
                        x2={x + 23}
                        y2={y}
                        stroke="var(--accent)"
                        strokeWidth={1}
                        vectorEffect="non-scaling-stroke"
                      />
                      <text
                        x={x + 23}
                        y={y + 12}
                        fontSize={9.5}
                        fontWeight={700}
                        fill="var(--accent)"
                        style={{ userSelect: 'none' }}
                      >
                        {vargaMeta.cornerMark}
                      </text>
                    </>
                  )}
                  {showArudhaOverlay &&
                    (() => {
                      const ar = getArudhaDisplay(signIndex);
                      if (!ar) return null;
                      const arFontSize = isLagna ? 9.2 : 10.2;
                      const arX = x + cell - 20;
                      const arY = y + 12.5;
                      const arW = ar.text.length * (arFontSize * 0.58) + 7;
                      return (
                        <g style={{ userSelect: 'none' }}>
                          <title>{ar.tip}</title>
                          <rect
                            x={arX - arW + 3}
                            y={arY - arFontSize * 0.8}
                            width={arW}
                            height={arFontSize + 1.5}
                            rx={3}
                            fill="var(--surface)"
                            fillOpacity={0.86}
                          />
                          <text
                            x={arX}
                            y={arY}
                            textAnchor="end"
                            fontSize={arFontSize}
                            fontWeight={ar.isMajor ? 700 : 600}
                            fill={ar.isMajor ? 'var(--accent)' : 'var(--muted)'}
                          >
                            {ar.text}
                          </text>
                        </g>
                      );
                    })()}
                  {(() => {
                    const houseNum = ((signIndex - lagnaSign + 12) % 12) + 1;
                    const signLabel = formatRashiName(signIndex, locale, terminology);
                    const actionLabel = canRotateByClick
                      ? locale === 'ru'
                        ? signIndex === lagnaSign && isRotatedView
                          ? 'Вернуть натальную Лагну'
                          : `Повернуть карту от ${signLabel} (Бхават-бхавам)`
                        : signIndex === lagnaSign && isRotatedView
                          ? 'Restore natal Lagna'
                          : `Rotate chart to ${signLabel} (Bhavat Bhavam)`
                      : locale === 'ru'
                        ? `Выбрать дом ${houseNum}, ${signLabel}`
                        : `Select house ${houseNum}, ${signLabel}`;
                    const activatable = canRotateByClick || canSelectHouseByNumber;
                    const activate = (e: { stopPropagation: () => void }) => {
                      e.stopPropagation();
                      if (canRotateByClick) {
                        onRotateToSign?.(
                          signIndex === baseLagnaSign || signIndex === rotatedLagnaSign
                            ? null
                            : signIndex,
                        );
                      } else if (onSelectHouse) {
                        onSelectHouse(houseNum);
                      }
                    };
                    return (
                      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: role="button" is set for the activatable state
                      <g
                        style={{ cursor: activatable ? 'pointer' : 'default' }}
                        role={activatable ? 'button' : undefined}
                        tabIndex={activatable ? 0 : undefined}
                        aria-label={activatable ? actionLabel : undefined}
                        aria-pressed={canSelectHouseByNumber ? isHighlightedHouse : undefined}
                        onClick={activatable ? activate : undefined}
                        onKeyDown={
                          activatable
                            ? (e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  activate(e);
                                }
                              }
                            : undefined
                        }
                      >
                        {activatable && (
                          <>
                            <title>{actionLabel}</title>
                            <rect
                              x={x + cell - 32}
                              y={y - 2}
                              width={32}
                              height={28}
                              fill="transparent"
                            />
                            <rect
                              className="chart-focus-ring"
                              x={x + cell - 32}
                              y={y - 2}
                              width={32}
                              height={28}
                              rx={4}
                              fill="none"
                              stroke="var(--accent)"
                              strokeWidth={1.8}
                              vectorEffect="non-scaling-stroke"
                            />
                          </>
                        )}
                        <text
                          x={x + cell - 6}
                          y={y + 14}
                          textAnchor="end"
                          fontSize={12.5}
                          fontWeight={isRotatedView && signIndex === lagnaSign ? 700 : 500}
                          fill={
                            isHighlightedHouse
                              ? 'var(--accent)'
                              : isRotatedView && signIndex === lagnaSign
                                ? 'var(--accent)'
                                : 'var(--muted)'
                          }
                          opacity={isRotatedView && signIndex === lagnaSign ? 1 : 0.85}
                          style={{ userSelect: 'none' }}
                        >
                          {signIndex + 1}
                        </text>
                      </g>
                    );
                  })()}
                  {aspectLabel && (
                    <text
                      x={x + 6}
                      y={y + cell - 6}
                      fontSize={10.8}
                      fontWeight={700}
                      fill="var(--drishti-stroke)"
                      style={{ userSelect: 'none' }}
                    >
                      {aspectLabel}↗
                    </text>
                  )}
                  {showMoonOverlay && (
                    <text
                      x={x + cell - 5}
                      y={y + cell - 6}
                      textAnchor="end"
                      fontSize={isMoonSign ? 10.5 : 9.8}
                      fontWeight={isMoonSign ? 700 : 600}
                      fill="var(--moon-layer)"
                      opacity={isMoonSign ? 1 : 0.85}
                      style={{ userSelect: 'none' }}
                    >
                      ☾{moonHouseNum}
                    </text>
                  )}
                  {showAvOverlay &&
                    (() => {
                      const av = getAvDisplay(signIndex);
                      if (!av) return null;
                      const avW = av.text.length * 5.9 + 7;
                      return (
                        <g style={{ userSelect: 'none' }}>
                          <title>{av.tip}</title>
                          <rect
                            x={x + cell / 2 - avW / 2}
                            y={y + cell - 14.5}
                            width={avW}
                            height={11}
                            rx={3}
                            fill="var(--surface)"
                            fillOpacity={0.86}
                          />
                          <text
                            x={x + cell / 2}
                            y={y + cell - 6}
                            textAnchor="middle"
                            fontSize={10.2}
                            fontWeight={700}
                            fill={av.fill}
                            opacity={0.94}
                          >
                            {av.text}
                          </text>
                        </g>
                      );
                    })()}
                  {houseYogas > 0 && !aspectLabel && (
                    <text
                      x={x + 6}
                      y={y + cell - 6}
                      fontSize={10.8}
                      fontWeight={700}
                      fill="var(--drishti-stroke)"
                      opacity={0.85}
                      style={{ userSelect: 'none' }}
                    >
                      ✦
                    </text>
                  )}
                  {renderPositioned(items, x + cell / 2, y + cell / 2 + 1, cell - 10, 'square')}
                </g>
              );
            })}

            {renderYogaLinksOverlay((sign) => {
              const found = SOUTH_SIGNS.find(([s]) => s === sign)!;
              return { x: pad + found[1] * cell + cell / 2, y: pad + found[2] * cell + cell / 2 };
            })}

            {/* Center 2x2 info box with strict clipPath & 2-line wrapping */}
            <rect
              x={pad + cell}
              y={pad + cell}
              width={cell * 2}
              height={cell * 2}
              fill="var(--bg)"
              stroke="var(--border-strong)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            <g clipPath={`url(#${clipId})`} style={{ userSelect: 'none' }}>
              <text
                x={200}
                y={158}
                textAnchor="middle"
                fontSize={titleText.length > 20 ? 13.5 : 15.5}
                fontWeight={700}
                fill="var(--ink)"
              >
                {titleText}
              </text>
              <text x={200} y={180} textAnchor="middle" fontSize={11.8} fill="var(--ink-secondary)">
                {lagnaLines.map((ln, idx) => (
                  <tspan key={idx} x={200} dy={idx === 0 ? 0 : 13}>
                    {ln}
                  </tspan>
                ))}
              </text>
              <text
                x={200}
                y={lagnaLines.length > 1 ? 215 : 206}
                textAnchor="middle"
                fontSize={11}
                fill="var(--muted)"
              >
                {domainLines.map((ln, idx) => (
                  <tspan key={idx} x={200} dy={idx === 0 ? 0 : 12}>
                    {ln}
                  </tspan>
                ))}
              </text>
              <text
                x={200}
                y={254}
                textAnchor="middle"
                fontSize={10.8}
                fill="var(--muted)"
                opacity={0.85}
              >
                {chart.panchanga.tithi[locale]}
              </text>
            </g>
          </svg>
        );
      })()
    ) : (
      <svg
        viewBox="6 6 388 388"
        width="100%"
        height="100%"
        className="vedic-chart-svg"
        role="group"
        aria-label={`${titleText}. ${lagnaFullText}`}
        onClick={() => onSelectGraha(null)}
        style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
      >
        <rect
          x={8}
          y={8}
          width={384}
          height={384}
          fill="var(--surface)"
          stroke="var(--border-strong)"
          strokeWidth={1.3}
          vectorEffect="non-scaling-stroke"
        />

        {NORTH_HOUSES.map((h) => {
          const signIndex = ((lagnaSign + h.house - 1) % 12) as RashiIndex;
          const isOwn = selectedSign === signIndex;
          const isHighlightedHouse = selectedHouseSign === signIndex;
          const isYogaSign = yogaSignSet.has(signIndex);
          const aspectLabel = aspectMap.get(signIndex);
          const moonHouseNum = ((signIndex - moonSignIndex + 12) % 12) + 1;
          const isMoonSign = showMoonOverlay && moonHouseNum === 1;
          const items = itemsBySign.get(signIndex) ?? [];
          const houseYogas = showYogaMarkers ? (yogaCountBySign?.get(signIndex) ?? 0) : 0;
          const cellTooltip = getCellTooltip(isOwn, aspectLabel, isMoonSign, isYogaSign);

          return (
            <g key={h.house} onClick={(e) => handleCellClick(items, e)}>
              {cellTooltip && <title>{cellTooltip}</title>}
              <polygon
                points={h.points}
                fill={
                  isHighlightedHouse
                    ? 'var(--accent-soft)'
                    : isYogaSign
                      ? yogaToneFill
                      : isOwn
                        ? 'var(--accent-soft)'
                        : aspectLabel
                          ? 'var(--drishti-fill)'
                          : isMoonSign
                            ? 'var(--moon-soft)'
                            : 'transparent'
                }
                stroke={
                  isHighlightedHouse
                    ? 'var(--accent)'
                    : isYogaSign
                      ? yogaToneStroke
                      : 'var(--border-strong)'
                }
                strokeWidth={isHighlightedHouse ? 2.2 : isYogaSign ? 1.6 : 1}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              {/* Muted sign number (1..12) tucked in inner corner — clickable on D-1 to rotate */}
              {(() => {
                const signLabel = formatRashiName(signIndex, locale, terminology);
                const actionLabel = canRotateByClick
                  ? locale === 'ru'
                    ? h.house === 1 && isRotatedView
                      ? 'Вернуть натальную Лагну'
                      : `Повернуть карту от ${h.house}-го дома (${signLabel}) · Бхават-бхавам`
                    : h.house === 1 && isRotatedView
                      ? 'Restore natal Lagna'
                      : `Rotate chart from house ${h.house} (${signLabel}) · Bhavat Bhavam`
                  : locale === 'ru'
                    ? `Выбрать дом ${h.house}, ${signLabel}`
                    : `Select house ${h.house}, ${signLabel}`;
                const activatable = canRotateByClick || canSelectHouseByNumber;
                const activate = (e: { stopPropagation: () => void }) => {
                  e.stopPropagation();
                  if (canRotateByClick) {
                    onRotateToSign?.(
                      signIndex === baseLagnaSign || signIndex === rotatedLagnaSign
                        ? null
                        : signIndex,
                    );
                  } else if (onSelectHouse) {
                    onSelectHouse(h.house);
                  }
                };
                return (
                  // biome-ignore lint/a11y/useAriaPropsSupportedByRole: role="button" is set for the activatable state
                  <g
                    style={{ cursor: activatable ? 'pointer' : 'default' }}
                    role={activatable ? 'button' : undefined}
                    tabIndex={activatable ? 0 : undefined}
                    aria-label={activatable ? actionLabel : undefined}
                    aria-pressed={canSelectHouseByNumber ? isHighlightedHouse : undefined}
                    onClick={activatable ? activate : undefined}
                    onKeyDown={
                      activatable
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              activate(e);
                            }
                          }
                        : undefined
                    }
                  >
                    {activatable && (
                      <>
                        <title>{actionLabel}</title>
                        <circle cx={h.signX} cy={h.signY - 3} r={15} fill="transparent" />
                        <circle
                          className="chart-focus-ring"
                          cx={h.signX}
                          cy={h.signY - 3}
                          r={16.5}
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth={1.8}
                          vectorEffect="non-scaling-stroke"
                        />
                      </>
                    )}
                    <text
                      x={h.signX}
                      y={h.signY}
                      textAnchor="middle"
                      fontSize={12.5}
                      fontWeight={isRotatedView && h.house === 1 ? 700 : 500}
                      fill={
                        isHighlightedHouse || (isRotatedView && h.house === 1)
                          ? 'var(--accent)'
                          : 'var(--muted)'
                      }
                      opacity={isRotatedView && h.house === 1 ? 1 : 0.85}
                      style={{ userSelect: 'none' }}
                    >
                      {signIndex + 1}
                    </text>
                  </g>
                );
              })()}
              {showArudhaOverlay &&
                (() => {
                  const ar = getArudhaDisplay(signIndex);
                  if (!ar) return null;
                  const pos = getNorthArudhaPos(h);
                  const arW = ar.text.length * 5.9 + 8;
                  const arBgX =
                    pos.anchor === 'start'
                      ? pos.x - 3
                      : pos.anchor === 'end'
                        ? pos.x - arW + 3
                        : pos.x - arW / 2;
                  return (
                    <g style={{ userSelect: 'none' }}>
                      <title>{ar.tip}</title>
                      <rect
                        x={arBgX}
                        y={pos.y - 8}
                        width={arW}
                        height={10.2}
                        rx={3}
                        fill="var(--surface)"
                        fillOpacity={0.86}
                      />
                      <text
                        x={pos.x}
                        y={pos.y}
                        textAnchor={pos.anchor}
                        fontSize={10.2}
                        fontWeight={ar.isMajor ? 700 : 600}
                        fill={ar.isMajor ? 'var(--accent)' : 'var(--muted)'}
                        opacity={0.94}
                      >
                        {ar.text}
                      </text>
                    </g>
                  );
                })()}
              {aspectLabel && (
                <text
                  x={h.badgeX}
                  y={h.badgeY}
                  textAnchor="middle"
                  fontSize={10.8}
                  fontWeight={700}
                  fill="var(--drishti-stroke)"
                  style={{ userSelect: 'none' }}
                >
                  {aspectLabel}↗
                </text>
              )}
              {showMoonOverlay && (
                <text
                  x={h.moonX}
                  y={h.moonY}
                  textAnchor={h.moonAnchor}
                  fontSize={isMoonSign ? 10.5 : 9.8}
                  fontWeight={isMoonSign ? 700 : 600}
                  fill="var(--moon-layer)"
                  opacity={isMoonSign ? 1 : 0.85}
                  style={{ userSelect: 'none' }}
                >
                  ☾{moonHouseNum}
                </text>
              )}
              {showAvOverlay &&
                (() => {
                  const av = getAvDisplay(signIndex);
                  if (!av) return null;
                  const pos = getNorthAvPos(h);
                  const avW = av.text.length * 5.9 + 7;
                  const avBgX =
                    pos.anchor === 'start'
                      ? pos.x - 3
                      : pos.anchor === 'end'
                        ? pos.x - avW + 3
                        : pos.x - avW / 2;
                  return (
                    <g style={{ userSelect: 'none' }}>
                      <title>{av.tip}</title>
                      <rect
                        x={avBgX}
                        y={pos.y - 8.2}
                        width={avW}
                        height={10.5}
                        rx={3}
                        fill="var(--surface)"
                        fillOpacity={0.86}
                      />
                      <text
                        x={pos.x}
                        y={pos.y}
                        textAnchor={pos.anchor}
                        fontSize={10.2}
                        fontWeight={700}
                        fill={av.fill}
                        opacity={0.94}
                      >
                        {av.text}
                      </text>
                    </g>
                  );
                })()}
              {houseYogas > 0 && !aspectLabel && (
                <text
                  x={h.badgeX}
                  y={h.badgeY}
                  textAnchor="middle"
                  fontSize={10.8}
                  fontWeight={700}
                  fill="var(--drishti-stroke)"
                  opacity={0.85}
                  style={{ userSelect: 'none' }}
                >
                  ✦
                </text>
              )}
              {renderPositioned(items, h.cx, h.cy, h.boxW, h.shape)}
            </g>
          );
        })}

        {renderYogaLinksOverlay((sign) => {
          const houseNum = ((sign - lagnaSign + 12) % 12) + 1;
          const geom = NORTH_HOUSES[houseNum - 1]!;
          return { x: geom.cx, y: geom.cy };
        })}
      </svg>
    );

  return (
    <div className="vedic-chart" style={{ width: '100%' }}>
      {svgNode}
      <section
        className="sr-only"
        aria-label={locale === 'ru' ? 'Текстовая версия карты' : 'Text chart alternative'}
      >
        <p>
          {titleText}. {lagnaFullText}.
        </p>
        <ul>
          {altHouseLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </div>
  );
});
