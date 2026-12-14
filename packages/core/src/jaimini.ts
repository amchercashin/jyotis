import type { CelestialBody } from '@jyotish/ephemeris-interface';
import type { FullChartResult } from './chart.ts';
import {
  ALL_GRAHAS_LIST_INTERNAL,
  charaKarakas,
  getBaseDignity,
  RASHIS,
  type CharaKaraka,
  type RashiIndex,
} from './jaiminiHelpers.ts';

export type ArudhaExceptionRule = 'parashara' | 'strict';

export interface ArudhaPada {
  /** 1..12 (1 = AL / Arudha Lagna, 12 = UL / Upapada Lagna) */
  readonly house: number;
  readonly code: string;
  readonly houseSign: RashiIndex;
  readonly lord: CelestialBody;
  readonly lordSign: RashiIndex;
  readonly signIndex: RashiIndex;
  /** True when Parashara's 1st/7th exception shifted the pada to the 10th from raw. */
  readonly exceptionApplied: boolean;
}

export interface JaiminiSummary {
  readonly karakas: Partial<Record<CelestialBody, CharaKaraka>>;
  readonly atmakaraka: CelestialBody | null;
  readonly amatyakaraka: CelestialBody | null;
  readonly darakaraka: CelestialBody | null;
  /** Sign of Atmakaraka in D-9 (Navamsha) */
  readonly karakamshaSign: RashiIndex | null;
  /** House of Karakamsha counted from D-1 Lagna (1..12) */
  readonly karakamshaHouseInD1: number | null;
  readonly arudhas: readonly ArudhaPada[];
  readonly arudhaLagna: ArudhaPada;
  readonly upapadaLagna: ArudhaPada;
  readonly arudhasBySign: ReadonlyMap<RashiIndex, readonly string[]>;
  readonly scorpioLord: 'Mars' | 'Ketu';
  readonly aquariusLord: 'Saturn' | 'Rahu';
}

const MOVABLE_SIGNS: readonly RashiIndex[] = [0, 3, 6, 9];
const FIXED_SIGNS: readonly RashiIndex[] = [1, 4, 7, 10];
const DUAL_SIGNS: readonly RashiIndex[] = [2, 5, 8, 11];

/**
 * Rashi Drishti (Jaimini sign aspects, BPHS ch. 8 / Jaimini Sutras 1.1.15–18).
 * Symmetric relation:
 * - Movable signs aspect all Fixed signs except the adjacent one (+1).
 * - Fixed signs aspect all Movable signs except the adjacent one (-1).
 * - Dual signs aspect the other 3 Dual signs.
 */
export function getRashiDrishtiTargets(sign: RashiIndex): readonly RashiIndex[] {
  const modality = RASHIS[sign]!.modality;
  if (modality === 'movable') {
    const adjacent = ((sign + 1) % 12) as RashiIndex;
    return FIXED_SIGNS.filter((s) => s !== adjacent);
  }
  if (modality === 'fixed') {
    const adjacent = ((sign + 11) % 12) as RashiIndex;
    return MOVABLE_SIGNS.filter((s) => s !== adjacent);
  }
  return DUAL_SIGNS.filter((s) => s !== sign);
}

export function hasRashiDrishti(fromSign: RashiIndex, toSign: RashiIndex): boolean {
  return getRashiDrishtiTargets(fromSign).includes(toSign);
}

function dignityRank(body: CelestialBody, longitude: number): number {
  const d = getBaseDignity(body, longitude);
  if (d === 'exalted') return 4;
  if (d === 'moolatrikona') return 3;
  if (d === 'own') return 2;
  if (d === 'debilitated') return 0;
  return 1;
}

function modalityStrength(sign: RashiIndex): number {
  const mod = RASHIS[sign]!.modality;
  // Jaimini sign strength: Dual > Fixed > Movable
  return mod === 'dual' ? 3 : mod === 'fixed' ? 2 : 1;
}

/**
 * Choose the stronger co-lord for Scorpio (Mars vs Ketu) or Aquarius (Saturn vs Rahu)
 * per classical Jaimini / K.N. Rao / JHora hierarchy:
 * 1. If one co-lord is in the sign itself and the other is not, pick the one outside
 *    (so dual-lordship yields a non-trivial placement for Arudha / Chara Dasha).
 * 2. Greater number of planets conjoined in the same sign.
 * 3. Higher dignity (Exalted > MT > Own > Neutral > Debilitated).
 * 4. Stronger sign modality (Dual > Fixed > Movable).
 * 5. Higher degree advancement in sign (nodes measured from end of sign: 30 - deg).
 */
export function pickStrongerCoLord<A extends CelestialBody, B extends CelestialBody>(
  chart: FullChartResult,
  sign: RashiIndex,
  first: A,
  second: B,
): A | B {
  const gA = chart.grahas[first];
  const gB = chart.grahas[second];

  const aInOwn = gA.signIndex === sign;
  const bInOwn = gB.signIndex === sign;
  if (aInOwn && !bInOwn) return second;
  if (bInOwn && !aInOwn) return first;

  const countInSign = (s: RashiIndex) =>
    ALL_GRAHAS_LIST_INTERNAL.filter((b) => chart.grahas[b].signIndex === s).length;

  const cA = countInSign(gA.signIndex);
  const cB = countInSign(gB.signIndex);
  if (cA !== cB) return cA > cB ? first : second;

  const dA = dignityRank(first, gA.longitude);
  const dB = dignityRank(second, gB.longitude);
  if (dA !== dB) return dA > dB ? first : second;

  const mA = modalityStrength(gA.signIndex);
  const mB = modalityStrength(gB.signIndex);
  if (mA !== mB) return mA > mB ? first : second;

  const degA = first === 'Rahu' || first === 'Ketu' ? 30 - gA.degreeInSign : gA.degreeInSign;
  const degB = second === 'Rahu' || second === 'Ketu' ? 30 - gB.degreeInSign : gB.degreeInSign;
  return degA >= degB ? first : second;
}

export function getJaiminiSignLord(chart: FullChartResult, sign: RashiIndex): CelestialBody {
  if (sign === 7) return pickStrongerCoLord(chart, 7, 'Mars', 'Ketu');
  if (sign === 10) return pickStrongerCoLord(chart, 10, 'Saturn', 'Rahu');
  return RASHIS[sign]!.lord;
}

/**
 * Compute all 12 Arudha Padas (AL = A1, A2..A11, UL = A12) per BPHS 29.1–6.
 */
export function calculateArudhaPadas(
  chart: FullChartResult,
  exceptionRule: ArudhaExceptionRule = 'parashara',
): readonly ArudhaPada[] {
  const lagnaSign = chart.lagna.signIndex;
  const out: ArudhaPada[] = [];

  for (let house = 1; house <= 12; house++) {
    const houseSign = ((lagnaSign + house - 1) % 12) as RashiIndex;
    const lord = getJaiminiSignLord(chart, houseSign);
    const lordSign = chart.grahas[lord].signIndex;
    const dist = (lordSign - houseSign + 12) % 12;
    const raw = ((lordSign + dist) % 12) as RashiIndex;
    const offsetFromHouse = (raw - houseSign + 12) % 12;

    let signIndex = raw;
    let exceptionApplied = false;
    if (exceptionRule === 'parashara' && (offsetFromHouse === 0 || offsetFromHouse === 6)) {
      // Shift to 10th from raw (1st -> 10th from house; 7th -> 4th from house)
      signIndex = ((raw + 9) % 12) as RashiIndex;
      exceptionApplied = true;
    }

    const code = house === 1 ? 'AL' : house === 12 ? 'UL' : `A${house}`;
    out.push({
      house,
      code,
      houseSign,
      lord,
      lordSign,
      signIndex,
      exceptionApplied,
    });
  }

  return out;
}

export function calculateJaiminiSummary(
  chart: FullChartResult,
  exceptionRule?: ArudhaExceptionRule,
): JaiminiSummary {
  // Respect the chart's calculation setting unless a caller explicitly overrides
  // it. `no_exception` maps to the strict BPHS 29 reading without the 1st/7th
  // shift; all preset charts use `parashara_standard`.
  const arudhaRule: ArudhaExceptionRule =
    exceptionRule ?? (chart.config.arudhaException === 'no_exception' ? 'strict' : 'parashara');
  const karakas = charaKarakas(chart.grahas, chart.config.charaKarakaScheme);
  const findByRole = (role: CharaKaraka): CelestialBody | null => {
    for (const body of ALL_GRAHAS_LIST_INTERNAL) {
      if (karakas[body] === role) return body;
    }
    return null;
  };

  const atmakaraka = findByRole('AK');
  const amatyakaraka = findByRole('AmK');
  const darakaraka = findByRole('DK');

  const karakamshaSign = atmakaraka ? chart.vargas.D9.grahas[atmakaraka].signIndex : null;
  const karakamshaHouseInD1 =
    karakamshaSign !== null ? ((karakamshaSign - chart.lagna.signIndex + 12) % 12) + 1 : null;

  const arudhas = calculateArudhaPadas(chart, arudhaRule);
  const arudhasBySign = new Map<RashiIndex, string[]>();
  for (const pada of arudhas) {
    const list = arudhasBySign.get(pada.signIndex) ?? [];
    list.push(pada.code);
    arudhasBySign.set(pada.signIndex, list);
  }

  return {
    karakas,
    atmakaraka,
    amatyakaraka,
    darakaraka,
    karakamshaSign,
    karakamshaHouseInD1,
    arudhas,
    arudhaLagna: arudhas[0]!,
    upapadaLagna: arudhas[11]!,
    arudhasBySign,
    scorpioLord: pickStrongerCoLord(chart, 7, 'Mars', 'Ketu'),
    aquariusLord: pickStrongerCoLord(chart, 10, 'Saturn', 'Rahu'),
  };
}
