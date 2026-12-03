import type {
  CelestialBody,
  FullChartResult,
  RashiIndex,
  VargaId,
} from '@jyotish/core';
import { ALL_GRAHAS, SHODASHAVARGAS } from '@jyotish/core';
import {
  formatGrahaShort,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';

export type ChartStyle = 'north' | 'south';

export interface ChartLayers {
  degrees: boolean;
  statuses: boolean;
  upagrahas: boolean;
  chalitShift: boolean;
}

interface CellItem {
  key: string;
  body?: CelestialBody;
  label: string;
  degText?: string;
  statusText?: string;
  tone: 'default' | 'benefic' | 'malefic' | 'upagraha';
}

interface VedicChartSvgProps {
  chart: FullChartResult;
  varga: VargaId;
  style: ChartStyle;
  layers: ChartLayers;
  locale: Locale;
  terminology: TerminologyStyle;
  selectedGraha: CelestialBody | null;
  onSelectGraha: (body: CelestialBody | null) => void;
  compact?: boolean;
}

function getAspectOffsets(body: CelestialBody): readonly { offset: number; label: string }[] {
  switch (body) {
    case 'Mars':
      return [
        { offset: 3, label: '4' },
        { offset: 6, label: '7' },
        { offset: 7, label: '8' },
      ];
    case 'Jupiter':
    case 'Rahu':
    case 'Ketu':
      return [
        { offset: 4, label: '5' },
        { offset: 6, label: '7' },
        { offset: 8, label: '9' },
      ];
    case 'Saturn':
      return [
        { offset: 2, label: '3' },
        { offset: 6, label: '7' },
        { offset: 9, label: '10' },
      ];
    default:
      return [{ offset: 6, label: '7' }];
  }
}

interface NorthHouseGeom {
  house: number;
  points: string;
  shape: 'diamond' | 'wide_tri' | 'tall_tri';
  cx: number;
  cy: number;
  boxW: number;
  boxH: number;
  signX: number;
  signY: number;
  badgeX: number;
  badgeY: number;
}

const NORTH_HOUSES: readonly NorthHouseGeom[] = [
  { house: 1, points: '200,8 104,104 200,200 296,104', shape: 'diamond', cx: 200, cy: 96, boxW: 126, boxH: 92, signX: 200, signY: 184, badgeX: 200, badgeY: 24 },
  { house: 2, points: '8,8 200,8 104,104', shape: 'wide_tri', cx: 104, cy: 40, boxW: 120, boxH: 50, signX: 104, signY: 91, badgeX: 174, badgeY: 22 },
  { house: 3, points: '8,8 8,200 104,104', shape: 'tall_tri', cx: 43, cy: 104, boxW: 62, boxH: 112, signX: 88, signY: 108, badgeX: 20, badgeY: 36 },
  { house: 4, points: '8,200 104,104 200,200 104,296', shape: 'diamond', cx: 98, cy: 200, boxW: 120, boxH: 98, signX: 180, signY: 204, badgeX: 26, badgeY: 204 },
  { house: 5, points: '8,200 8,392 104,296', shape: 'tall_tri', cx: 43, cy: 296, boxW: 62, boxH: 112, signX: 88, signY: 300, badgeX: 20, badgeY: 374 },
  { house: 6, points: '8,392 200,392 104,296', shape: 'wide_tri', cx: 104, cy: 360, boxW: 120, boxH: 50, signX: 104, signY: 316, badgeX: 174, badgeY: 384 },
  { house: 7, points: '200,200 104,296 200,392 296,296', shape: 'diamond', cx: 200, cy: 304, boxW: 126, boxH: 92, signX: 200, signY: 224, badgeX: 200, badgeY: 382 },
  { house: 8, points: '200,392 392,392 296,296', shape: 'wide_tri', cx: 296, cy: 360, boxW: 120, boxH: 50, signX: 296, signY: 316, badgeX: 226, badgeY: 384 },
  { house: 9, points: '392,392 392,200 296,296', shape: 'tall_tri', cx: 357, cy: 296, boxW: 62, boxH: 112, signX: 312, signY: 300, badgeX: 380, badgeY: 374 },
  { house: 10, points: '200,200 296,104 392,200 296,296', shape: 'diamond', cx: 302, cy: 200, boxW: 120, boxH: 98, signX: 220, signY: 204, badgeX: 374, badgeY: 204 },
  { house: 11, points: '392,8 392,200 296,104', shape: 'tall_tri', cx: 357, cy: 104, boxW: 62, boxH: 112, signX: 312, signY: 108, badgeX: 380, badgeY: 36 },
  { house: 12, points: '200,8 392,8 296,104', shape: 'wide_tri', cx: 296, cy: 40, boxW: 120, boxH: 50, signX: 296, signY: 91, badgeX: 226, badgeY: 22 },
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

function computeCellLayout(
  count: number,
  shape: 'diamond' | 'wide_tri' | 'tall_tri' | 'square',
  wantDegrees: boolean,
  compact: boolean,
): { cols: number; fontSize: number; lineHeight: number; showDeg: boolean } {
  if (shape === 'wide_tri') {
    if (count <= 2) return { cols: count, fontSize: 11.5, lineHeight: 14, showDeg: wantDegrees && !compact };
    if (count <= 4) return { cols: 2, fontSize: 10, lineHeight: 13, showDeg: wantDegrees && !compact && count <= 3 };
    return { cols: 3, fontSize: 8.6, lineHeight: 11.5, showDeg: false };
  }
  if (shape === 'tall_tri') {
    if (count <= 2) return { cols: 1, fontSize: 11.5, lineHeight: 15, showDeg: wantDegrees && !compact };
    if (count <= 4) return { cols: 1, fontSize: 10, lineHeight: 13.5, showDeg: wantDegrees && !compact && count <= 3 };
    return { cols: 2, fontSize: 8.4, lineHeight: 11.5, showDeg: false };
  }
  if (shape === 'square') {
    if (count <= 2) return { cols: 1, fontSize: 12.5, lineHeight: 16.5, showDeg: wantDegrees && !compact };
    if (count <= 4) return { cols: 2, fontSize: 10.5, lineHeight: 15, showDeg: wantDegrees && !compact && count <= 2 };
    if (count <= 6) return { cols: 2, fontSize: 9.4, lineHeight: 14, showDeg: false };
    return { cols: 2, fontSize: 8.6, lineHeight: 12.8, showDeg: false };
  }
  // diamond (spacious width)
  if (count <= 2) return { cols: 1, fontSize: 12.5, lineHeight: 16.5, showDeg: wantDegrees && !compact };
  if (count <= 4) return { cols: 2, fontSize: 11, lineHeight: 15, showDeg: wantDegrees && !compact };
  if (count <= 6) return { cols: 2, fontSize: 9.8, lineHeight: 13.5, showDeg: false };
  return { cols: 3, fontSize: 8.8, lineHeight: 12.5, showDeg: false };
}

function buildItemsBySign(
  chart: FullChartResult,
  varga: VargaId,
  layers: ChartLayers,
  locale: Locale,
  terminology: TerminologyStyle,
): Map<RashiIndex, CellItem[]> {
  const map = new Map<RashiIndex, CellItem[]>();
  const vargaChart = chart.vargas[varga];

  for (const body of ALL_GRAHAS) {
    const signIndex = vargaChart.grahas[body].signIndex;
    const g = chart.grahas[body];
    const degInt = Math.floor(g.degreeInSign);

    const statusParts: string[] = [];
    if (layers.statuses) {
      if (g.isRetrograde && body !== 'Rahu' && body !== 'Ketu') statusParts.push('R');
      if (g.isStationary) statusParts.push('S');
      if (g.isCombust) statusParts.push('^');
      if (g.dignity === 'exalted') statusParts.push('↑');
      if (g.dignity === 'debilitated') statusParts.push('↓');
      if (g.isVargottama) statusParts.push('▫');
    }
    if (
      layers.chalitShift &&
      varga === 'D1' &&
      chart.chalit.grahaChalitHouse[body] !== g.wholeSignHouse
    ) {
      statusParts.push('*');
    }

    const tone: CellItem['tone'] =
      g.dignity === 'exalted' || g.dignity === 'own' || g.dignity === 'moolatrikona'
        ? 'benefic'
        : g.dignity === 'debilitated' || g.isCombust
          ? 'malefic'
          : 'default';

    const list = map.get(signIndex) ?? [];
    list.push({
      key: body,
      body,
      label: formatGrahaShort(body, locale, terminology),
      ...(varga === 'D1' ? { degText: `${String(degInt).padStart(2, '0')}°` } : {}),
      ...(statusParts.length > 0 ? { statusText: statusParts.join('') } : {}),
      tone,
    });
    map.set(signIndex, list);
  }

  if (layers.upagrahas) {
    if (vargaChart.gulikaSign !== undefined) {
      const list = map.get(vargaChart.gulikaSign) ?? [];
      list.push({
        key: 'gulika',
        label: locale === 'ru' ? 'Гк' : 'Gk',
        tone: 'upagraha',
      });
      map.set(vargaChart.gulikaSign, list);
    }
    if (vargaChart.mandiSign !== undefined && vargaChart.mandiSign !== vargaChart.gulikaSign) {
      const list = map.get(vargaChart.mandiSign) ?? [];
      list.push({
        key: 'mandi',
        label: locale === 'ru' ? 'Мд' : 'Md',
        tone: 'upagraha',
      });
      map.set(vargaChart.mandiSign, list);
    }
  }

  return map;
}

export function VedicChartSvg({
  chart,
  varga,
  style,
  layers,
  locale,
  terminology,
  selectedGraha,
  onSelectGraha,
  compact = false,
}: VedicChartSvgProps) {
  const vargaChart = chart.vargas[varga];
  const lagnaSign = vargaChart.lagnaSign;
  const itemsBySign = buildItemsBySign(chart, varga, layers, locale, terminology);
  const vargaMeta = SHODASHAVARGAS.find((v) => v.id === varga)!;

  // Compute aspected signs when a graha is selected
  const selectedSign: RashiIndex | null = selectedGraha
    ? vargaChart.grahas[selectedGraha].signIndex
    : null;
  const aspectMap = new Map<RashiIndex, string>();
  if (selectedGraha && selectedSign !== null) {
    for (const asp of getAspectOffsets(selectedGraha)) {
      const targetSign = ((selectedSign + asp.offset) % 12) as RashiIndex;
      aspectMap.set(targetSign, asp.label);
    }
  }

  const getItemColor = (item: CellItem, isSelected: boolean) => {
    if (isSelected) return 'var(--accent)';
    if (item.tone === 'benefic') return 'var(--benefic)';
    if (item.tone === 'malefic') return 'var(--malefic)';
    if (item.tone === 'upagraha') return 'var(--muted)';
    return 'var(--ink)';
  };

  const renderItemsInBox = (
    items: readonly CellItem[],
    cx: number,
    cy: number,
    boxW: number,
    shape: 'diamond' | 'wide_tri' | 'tall_tri' | 'square',
  ) => {
    if (items.length === 0) return null;
    const { cols, fontSize, lineHeight, showDeg } = computeCellLayout(
      items.length,
      shape,
      layers.degrees && varga === 'D1',
      compact,
    );
    const rows = Math.ceil(items.length / cols);
    const colW = boxW / cols;
    const startY = cy - ((rows - 1) * lineHeight) / 2 + fontSize * 0.35;

    return items.map((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = cx - boxW / 2 + colW * (col + 0.5);
      const y = startY + row * lineHeight;
      const isSelected = item.body !== undefined && item.body === selectedGraha;

      const textParts = [item.label];
      if (item.statusText) textParts.push(item.statusText);
      if (showDeg && item.degText) textParts.push(item.degText);

      return (
        <text
          key={item.key}
          x={x}
          y={y}
          textAnchor="middle"
          fontSize={fontSize}
          fontWeight={isSelected ? 700 : 600}
          fill={getItemColor(item, isSelected)}
          style={{
            cursor: item.body ? 'pointer' : 'default',
            userSelect: 'none',
            textDecoration: isSelected ? 'underline' : 'none',
          }}
          onClick={(e) => {
            if (!item.body) return;
            e.stopPropagation();
            onSelectGraha(item.body === selectedGraha ? null : item.body);
          }}
        >
          {textParts.join(' ')}
        </text>
      );
    });
  };

  if (style === 'south') {
    const cell = 96;
    const pad = 8;
    return (
      <svg
        viewBox="0 0 400 400"
        width="100%"
        height="100%"
        role="img"
        aria-label={`${vargaMeta.id} ${vargaMeta.ru}`}
        onClick={() => onSelectGraha(null)}
        style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
      >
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
          const aspectLabel = aspectMap.get(signIndex);
          const isLagna = signIndex === lagnaSign;
          const items = itemsBySign.get(signIndex) ?? [];

          return (
            <g key={signIndex}>
              <rect
                x={x}
                y={y}
                width={cell}
                height={cell}
                fill={
                  isOwn
                    ? 'var(--accent-soft)'
                    : aspectLabel
                      ? 'var(--drishti-fill)'
                      : 'transparent'
                }
                stroke="var(--border-strong)"
                strokeWidth={1}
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
                </>
              )}
              <text
                x={x + cell - 6}
                y={y + 13}
                textAnchor="end"
                fontSize={9}
                fill="var(--muted)"
                opacity={0.75}
              >
                {signIndex + 1}
              </text>
              {aspectLabel && (
                <text
                  x={x + 7}
                  y={y + cell - 6}
                  fontSize={8.5}
                  fontWeight={700}
                  fill="var(--drishti-stroke)"
                >
                  {aspectLabel}↗
                </text>
              )}
              {renderItemsInBox(items, x + cell / 2, y + cell / 2 + 4, cell - 10, 'square')}
            </g>
          );
        })}

        {/* Center 2x2 info box */}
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
        <text
          x={200}
          y={172}
          textAnchor="middle"
          fontSize={16}
          fontWeight={700}
          fill="var(--ink)"
        >
          {vargaMeta.id} · {locale === 'ru' ? vargaMeta.ru : vargaMeta.en}
        </text>
        <text
          x={200}
          y={194}
          textAnchor="middle"
          fontSize={11}
          fill="var(--muted)"
        >
          {locale === 'ru' ? 'Лагна: ' : 'Lagna: '}
          {formatRashiName(lagnaSign, locale, terminology)}
        </text>
        <text
          x={200}
          y={214}
          textAnchor="middle"
          fontSize={10}
          fill="var(--muted)"
        >
          {locale === 'ru' ? vargaMeta.domainRu : vargaMeta.domainEn}
        </text>
        <text
          x={200}
          y={236}
          textAnchor="middle"
          fontSize={9.5}
          fill="var(--muted)"
          opacity={0.8}
        >
          {chart.panchanga.tithi[locale]}
        </text>
      </svg>
    );
  }

  // North Indian Diamond Style
  return (
    <svg
      viewBox="0 0 400 400"
      width="100%"
      height="100%"
      role="img"
      aria-label={`${vargaMeta.id} ${vargaMeta.ru}`}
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
        const aspectLabel = aspectMap.get(signIndex);
        const items = itemsBySign.get(signIndex) ?? [];

        return (
          <g key={h.house}>
            <polygon
              points={h.points}
              fill={
                isOwn
                  ? 'var(--accent-soft)'
                  : aspectLabel
                    ? 'var(--drishti-fill)'
                    : 'transparent'
              }
              stroke="var(--border-strong)"
              strokeWidth={1}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {/* Muted sign number (1..12) tucked in inner corner */}
            <text
              x={h.signX}
              y={h.signY}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={500}
              fill="var(--muted)"
              opacity={0.78}
              style={{ userSelect: 'none' }}
            >
              {signIndex + 1}
            </text>
            {aspectLabel && (
              <text
                x={h.badgeX}
                y={h.badgeY}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={700}
                fill="var(--drishti-stroke)"
                style={{ userSelect: 'none' }}
              >
                {aspectLabel}↗
              </text>
            )}
            {renderItemsInBox(items, h.cx, h.cy, h.boxW, h.shape)}
          </g>
        );
      })}
    </svg>
  );
}
