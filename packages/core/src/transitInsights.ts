import type { CelestialBody } from '@jyotish/ephemeris-interface';
import {
  calculateAshtakavarga,
  explainAshtakavargaCell,
  type AshtakavargaContributor,
} from './ashtakavarga.ts';
import type { FullChartResult } from './chart.ts';
import { jdUtToLocalDateTime } from './dasha.ts';
import type { TransitResult } from './transits.ts';
import { getNakshatraPosition, SEVEN_GRAHAS, type RashiIndex, type SevenGraha } from './zodiac.ts';

// =============================================================================
// 1. SADE SATI & DHAIYA (Saturn transits relative to natal Moon)
// =============================================================================

export type SadeSatiPhaseId =
  | 'none'
  | 'rising_12th'
  | 'peak_1st'
  | 'setting_2nd'
  | 'dhaiya_4th'
  | 'dhaiya_8th';

export interface SadeSatiWindowEstimate {
  readonly phase: 'rising_12th' | 'peak_1st' | 'setting_2nd';
  readonly signIndex: RashiIndex;
  readonly approxStartDate: string;
  readonly approxEndDate: string;
  readonly isCurrent: boolean;
}

export interface SadeSatiStatus {
  readonly phase: SadeSatiPhaseId;
  readonly isActiveSadeSati: boolean;
  readonly isActiveDhaiya: boolean;
  readonly saturnHouseFromMoon: number; // 1..12
  readonly saturnSign: RashiIndex;
  readonly natalMoonSign: RashiIndex;
  readonly labelRu: string;
  readonly labelEn: string;
  readonly summaryRu: string;
  readonly summaryEn: string;
  /** Approximate 3-phase windows for the nearest Sade Sati cycle around the target date. */
  readonly nearestCycleWindows: readonly SadeSatiWindowEstimate[];
}

const SATURN_SYNODIC_YEAR_DAYS = 10759.22; // ~29.457 years per full 360° sidereal orbit
const SATURN_DEG_PER_DAY = 360 / SATURN_SYNODIC_YEAR_DAYS;

export function analyzeSadeSati(
  natalMoonSign: RashiIndex,
  transitSaturnLon: number,
  transitSaturnSign: RashiIndex,
  targetJd: number,
  utcOffsetMinutes = 0,
): SadeSatiStatus {
  const houseFromMoon = ((transitSaturnSign - natalMoonSign + 12) % 12) + 1;
  let phase: SadeSatiPhaseId = 'none';
  let labelRu = 'Нет Саде-Сати';
  let labelEn = 'Not in Sade Sati';
  let summaryRu = `Сатурн в ${houseFromMoon}-м доме от натальной Луны — спокойный цикл вне Саде-Сати и Дхайи.`;
  let summaryEn = `Saturn is in the ${houseFromMoon}th house from natal Moon — outside Sade Sati and Dhaiya.`;

  if (houseFromMoon === 12) {
    phase = 'rising_12th';
    labelRu = 'Саде-Сати · 1-я фаза (12-й от Луны)';
    labelEn = 'Sade Sati · Phase 1 (12th from Moon)';
    summaryRu =
      'Восходящая фаза: пересмотр трат, внутренних опор, скрытых задач и долгосрочных планов.';
    summaryEn =
      'Rising phase: restructuring expenses, inner foundations, and long-term commitments.';
  } else if (houseFromMoon === 1) {
    phase = 'peak_1st';
    labelRu = 'Саде-Сати · 2-я фаза, пик (на Луне)';
    labelEn = 'Sade Sati · Phase 2, Peak (on Moon)';
    summaryRu =
      'Кульминация Саде-Сати: личная ответственность, зрелость, проверка дисциплины и эмоциональной опоры.';
    summaryEn =
      'Peak Sade Sati: personal responsibility, discipline, and deep emotional maturation.';
  } else if (houseFromMoon === 2) {
    phase = 'setting_2nd';
    labelRu = 'Саде-Сати · 3-я фаза (2-й от Луны)';
    labelEn = 'Sade Sati · Phase 3 (2nd from Moon)';
    summaryRu =
      'Завершающая фаза: закрепление результатов, семейные и финансовые обязательства, выход из кризиса.';
    summaryEn =
      'Setting phase: consolidation of gains, family/financial grounding, and resolution.';
  } else if (houseFromMoon === 4) {
    phase = 'dhaiya_4th';
    labelRu = 'Кантака Шани · Дхайя (4-й от Луны)';
    labelEn = 'Kantaka Shani · Dhaiya (4th from Moon)';
    summaryRu = 'Малая Дхайя (~2.5 года): акцент на доме, недвижимости, внутреннем покое и семье.';
    summaryEn =
      'Small Dhaiya (~2.5 years): focus on home, property, domestic peace, and inner stability.';
  } else if (houseFromMoon === 8) {
    phase = 'dhaiya_8th';
    labelRu = 'Аштама Шани · Дхайя (8-й от Луны)';
    labelEn = 'Ashtama Shani · Dhaiya (8th from Moon)';
    summaryRu =
      'Аштама Шани (~2.5 года): период глубоких перемен, осторожности в рисках и бережного отношения к ресурсам.';
    summaryEn =
      'Ashtama Shani (~2.5 years): period of deep transformation, measured risks, and steadiness.';
  }

  // Estimate nearest Sade Sati start longitude (start of 12th sign from natal Moon)
  const sign12 = ((natalMoonSign + 11) % 12) as RashiIndex;
  const sign1 = natalMoonSign;
  const sign2 = ((natalMoonSign + 1) % 12) as RashiIndex;
  const startLon12 = sign12 * 30;
  // Signed angular delta from current Saturn longitude to startLon12, picking the active or next cycle
  let deltaDeg = (((startLon12 - transitSaturnLon) % 360) + 360) % 360;
  if (houseFromMoon === 12 || houseFromMoon === 1 || houseFromMoon === 2) {
    // Already inside Sade Sati -> back-project to start of 12th sign
    deltaDeg -= 360;
  } else if (deltaDeg > 330) {
    // Just exited within ~30° -> still show next cycle ahead
  }
  const startJd12 = targetJd + deltaDeg / SATURN_DEG_PER_DAY;
  const daysPerSign = 30 / SATURN_DEG_PER_DAY;

  const nearestCycleWindows: SadeSatiWindowEstimate[] = [
    {
      phase: 'rising_12th',
      signIndex: sign12,
      approxStartDate: jdUtToLocalDateTime(startJd12, utcOffsetMinutes).date,
      approxEndDate: jdUtToLocalDateTime(startJd12 + daysPerSign, utcOffsetMinutes).date,
      isCurrent: phase === 'rising_12th',
    },
    {
      phase: 'peak_1st',
      signIndex: sign1,
      approxStartDate: jdUtToLocalDateTime(startJd12 + daysPerSign, utcOffsetMinutes).date,
      approxEndDate: jdUtToLocalDateTime(startJd12 + daysPerSign * 2, utcOffsetMinutes).date,
      isCurrent: phase === 'peak_1st',
    },
    {
      phase: 'setting_2nd',
      signIndex: sign2,
      approxStartDate: jdUtToLocalDateTime(startJd12 + daysPerSign * 2, utcOffsetMinutes).date,
      approxEndDate: jdUtToLocalDateTime(startJd12 + daysPerSign * 3, utcOffsetMinutes).date,
      isCurrent: phase === 'setting_2nd',
    },
  ];

  return {
    phase,
    isActiveSadeSati: phase === 'rising_12th' || phase === 'peak_1st' || phase === 'setting_2nd',
    isActiveDhaiya: phase === 'dhaiya_4th' || phase === 'dhaiya_8th',
    saturnHouseFromMoon: houseFromMoon,
    saturnSign: transitSaturnSign,
    natalMoonSign,
    labelRu,
    labelEn,
    summaryRu,
    summaryEn,
    nearestCycleWindows,
  };
}

// =============================================================================
// 2. TARABALA (9 Taras) & CHANDRABALA (12 Houses from Natal Moon)
// =============================================================================

export type TaraQuality = 'good' | 'mixed' | 'caution';

export interface TarabalaInfo {
  readonly number: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  readonly paryaya: 1 | 2 | 3; // cycle 1..3 across 27 nakshatras
  readonly nameRu: string;
  readonly nameEn: string;
  readonly quality: TaraQuality;
  readonly meaningRu: string;
  readonly meaningEn: string;
}

const TARAS: readonly Omit<TarabalaInfo, 'paryaya'>[] = [
  {
    number: 1,
    nameRu: 'Джанма',
    nameEn: 'Janma',
    quality: 'mixed',
    meaningRu:
      'Своя накшатра: эмоциональная чувствительность, лучше для личных дел, чем для риска.',
    meaningEn: 'Birth star: heightened sensitivity; better for personal reflection than bold risk.',
  },
  {
    number: 2,
    nameRu: 'Сампат',
    nameEn: 'Sampat',
    quality: 'good',
    meaningRu: 'Благосостояние и ресурс: сильный день для начинаний, покупок и переговоров.',
    meaningEn: 'Wealth & prosperity: supportive for new starts, finances, and agreements.',
  },
  {
    number: 3,
    nameRu: 'Випат',
    nameEn: 'Vipat',
    quality: 'caution',
    meaningRu: 'Препятствия и задержки: избегайте спешки, споров и рискованных сделок.',
    meaningEn: 'Obstacles & friction: avoid rushing, disputes, or high-stakes launches.',
  },
  {
    number: 4,
    nameRu: 'Кшема',
    nameEn: 'Kshema',
    quality: 'good',
    meaningRu: 'Благополучие и защита: гармоничный фон для семьи, здоровья и важных встреч.',
    meaningEn: 'Well-being & stability: harmonious for family, health, and steady progress.',
  },
  {
    number: 5,
    nameRu: 'Пратьяри',
    nameEn: 'Pratyari',
    quality: 'caution',
    meaningRu: 'Сопротивление: возможны трения с людьми; хорош для рутины и завершения старого.',
    meaningEn: 'Resistance: watch for friction with others; best for routine and clearing tasks.',
  },
  {
    number: 6,
    nameRu: 'Садхана',
    nameEn: 'Sadhana',
    quality: 'good',
    meaningRu: 'Достижение: один из лучших дней для практики, обучения, проектов и результата.',
    meaningEn: 'Achievement: one of the best days for focused work, study, and execution.',
  },
  {
    number: 7,
    nameRu: 'Наидхана',
    nameEn: 'Naidhana',
    quality: 'caution',
    meaningRu: 'Уязвимость и усталость: берегите энергию, не начинайте критически важных дел.',
    meaningEn: 'Vulnerability & fatigue: conserve energy and postpone critical launches.',
  },
  {
    number: 8,
    nameRu: 'Митра',
    nameEn: 'Mitra',
    quality: 'good',
    meaningRu: 'Друг: лёгкое общение, поддержка союзников и продуктивное сотрудничество.',
    meaningEn: 'Friendly: smooth communication, helpful allies, and collaborative work.',
  },
  {
    number: 9,
    nameRu: 'Парама-митра',
    nameEn: 'Parama Mitra',
    quality: 'good',
    meaningRu: 'Лучший друг: очень благоприятный поток для любых созидательных шагов.',
    meaningEn: 'Best friend: strongly auspicious flow for constructive initiatives.',
  },
];

export interface ChandrabalaInfo {
  readonly houseFromNatalMoon: number; // 1..12
  readonly isGood: boolean;
  readonly isChandrashtama: boolean; // 8th from natal Moon
  readonly quality: TaraQuality;
  readonly summaryRu: string;
  readonly summaryEn: string;
}

const GOOD_CHANDRABALA_HOUSES = new Set([1, 3, 6, 7, 10, 11]);
const CAUTION_CHANDRABALA_HOUSES = new Set([4, 8, 12]);

export function calculateTarabala(
  natalMoonNakshatraIndex: number,
  transitMoonNakshatraIndex: number,
): TarabalaInfo {
  const count = ((transitMoonNakshatraIndex - natalMoonNakshatraIndex + 27) % 27) + 1; // 1..27
  const idx = (count - 1) % 9;
  const paryaya = (Math.floor((count - 1) / 9) + 1) as 1 | 2 | 3;
  return { ...TARAS[idx]!, paryaya };
}

export function calculateChandrabala(
  natalMoonSign: RashiIndex,
  transitMoonSign: RashiIndex,
): ChandrabalaInfo {
  const houseFromNatalMoon = ((transitMoonSign - natalMoonSign + 12) % 12) + 1;
  const isGood = GOOD_CHANDRABALA_HOUSES.has(houseFromNatalMoon);
  const isChandrashtama = houseFromNatalMoon === 8;
  const quality: TaraQuality = isGood
    ? 'good'
    : CAUTION_CHANDRABALA_HOUSES.has(houseFromNatalMoon)
      ? 'caution'
      : 'mixed';

  const summaryRu = isChandrashtama
    ? 'Чандраштама (8-й от натальной Луны): повышенная эмоциональная нагрузка, лучше не форсировать важные решения.'
    : isGood
      ? `Сильная Чандрабала (${houseFromNatalMoon}-й дом от натальной Луны): Луна поддерживает действия.`
      : quality === 'caution'
        ? `Ослабленная Чандрабала (${houseFromNatalMoon}-й дом от Луны): спокойный, бережный ритм.`
        : `Нейтральная Чандрабала (${houseFromNatalMoon}-й дом от Луны): ровный рабочий фон.`;

  const summaryEn = isChandrashtama
    ? 'Chandrashtama (8th from natal Moon): heightened emotional friction; avoid forcing critical choices.'
    : isGood
      ? `Strong Chandrabala (${houseFromNatalMoon}th from natal Moon): Moon supports initiative.`
      : quality === 'caution'
        ? `Cautious Chandrabala (${houseFromNatalMoon}th from Moon): keep a steady, low-stress pace.`
        : `Neutral Chandrabala (${houseFromNatalMoon}th from Moon): balanced everyday backdrop.`;

  return {
    houseFromNatalMoon,
    isGood,
    isChandrashtama,
    quality,
    summaryRu,
    summaryEn,
  };
}

// =============================================================================
// 3. KAKSHYA (Ashtakavarga Transit Sub-Divisions) & VEDHA (Phaladeepika 26)
// =============================================================================

export const KAKSHYA_LORDS: readonly AshtakavargaContributor[] = [
  'Saturn',
  'Jupiter',
  'Mars',
  'Sun',
  'Venus',
  'Mercury',
  'Moon',
  'Lagna',
] as const;

/** Phaladeepika 26.26–30 favorable houses from natal Moon -> obstructing Vedha house. */
const VEDHA_TABLE: Readonly<Record<SevenGraha, Readonly<Record<number, number>>>> = {
  Sun: { 3: 9, 6: 12, 10: 4, 11: 5 },
  Moon: { 1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8 },
  Mars: { 3: 12, 6: 9, 11: 5 },
  Mercury: { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 },
  Jupiter: { 2: 12, 5: 4, 7: 3, 9: 10, 11: 8 },
  Venus: { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 6, 12: 3 },
  Saturn: { 3: 12, 6: 9, 11: 5 },
};

function isVedhaExempt(transitBody: SevenGraha, blocker: CelestialBody): boolean {
  return (
    (transitBody === 'Sun' && blocker === 'Saturn') ||
    (transitBody === 'Saturn' && blocker === 'Sun') ||
    (transitBody === 'Moon' && blocker === 'Mercury') ||
    (transitBody === 'Mercury' && blocker === 'Moon')
  );
}

export interface GrahaTransitInsight {
  readonly body: SevenGraha;
  readonly signIndex: RashiIndex;
  readonly degreeInSign: number;
  readonly houseFromMoon: number;
  readonly houseFromLagna: number;
  readonly kakshyaNumber: number; // 1..8
  readonly kakshyaLord: AshtakavargaContributor;
  readonly kakshyaBindu: 0 | 1;
  readonly bavPoints: number;
  readonly savPoints: number;
  readonly isFavorableFromMoon: boolean;
  readonly vedhaHouse: number | null;
  readonly vedhaBlockers: readonly CelestialBody[];
}

export interface FullTransitInsights {
  readonly sadeSati: SadeSatiStatus;
  readonly tarabala: TarabalaInfo;
  readonly chandrabala: ChandrabalaInfo;
  readonly grahas: readonly GrahaTransitInsight[];
  readonly doubleTransitSigns: readonly RashiIndex[];
}

function getGrahaAspectSigns(body: 'Jupiter' | 'Saturn', sign: RashiIndex): readonly RashiIndex[] {
  const offsets = body === 'Jupiter' ? [0, 4, 6, 8] : [0, 2, 6, 9];
  return offsets.map((o) => ((sign + o) % 12) as RashiIndex);
}

export function analyzeTransitInsights(
  chart: FullChartResult,
  transit: TransitResult,
): FullTransitInsights {
  const natalMoonSign = chart.grahas.Moon.signIndex;
  const natalMoonNak = chart.grahas.Moon.nakshatra.index;
  const transitMoonNak = getNakshatraPosition(transit.grahas.Moon.longitude).nakshatra.index;

  const sadeSati = analyzeSadeSati(
    natalMoonSign,
    transit.grahas.Saturn.longitude,
    transit.grahas.Saturn.signIndex,
    transit.jdUt,
    chart.utcOffsetMinutes,
  );
  const tarabala = calculateTarabala(natalMoonNak, transitMoonNak);
  const chandrabala = calculateChandrabala(natalMoonSign, transit.grahas.Moon.signIndex);
  const av = calculateAshtakavarga(chart);

  // Map house-from-Moon -> occupying transit grahas for Vedha checks
  const transitByMoonHouse = new Map<number, CelestialBody[]>();
  for (const b of [
    'Sun',
    'Moon',
    'Mars',
    'Mercury',
    'Jupiter',
    'Venus',
    'Saturn',
    'Rahu',
    'Ketu',
  ] as const) {
    const h = ((transit.grahas[b].signIndex - natalMoonSign + 12) % 12) + 1;
    const list = transitByMoonHouse.get(h) ?? [];
    list.push(b);
    transitByMoonHouse.set(h, list);
  }

  const grahas: GrahaTransitInsight[] = SEVEN_GRAHAS.map((body) => {
    const tp = transit.grahas[body];
    const houseFromMoon = ((tp.signIndex - natalMoonSign + 12) % 12) + 1;
    const houseFromLagna = ((tp.signIndex - chart.lagna.signIndex + 12) % 12) + 1;
    const kakshyaIdx = Math.min(7, Math.floor(tp.degreeInSign / 3.75));
    const kakshyaLord = KAKSHYA_LORDS[kakshyaIdx]!;
    const prastara = explainAshtakavargaCell(chart, body, tp.signIndex);
    const cell = prastara.find((c) => c.source === kakshyaLord);
    const kakshyaBindu: 0 | 1 = cell ? cell.point : 0;

    const vedhaHouse = VEDHA_TABLE[body][houseFromMoon] ?? null;
    const isFavorableFromMoon = vedhaHouse !== null;
    const vedhaBlockers =
      vedhaHouse !== null
        ? (transitByMoonHouse.get(vedhaHouse) ?? []).filter(
            (other) => other !== body && !isVedhaExempt(body, other),
          )
        : [];

    return {
      body,
      signIndex: tp.signIndex,
      degreeInSign: tp.degreeInSign,
      houseFromMoon,
      houseFromLagna,
      kakshyaNumber: kakshyaIdx + 1,
      kakshyaLord,
      kakshyaBindu,
      bavPoints: av.bav[body][tp.signIndex]!,
      savPoints: av.sav[tp.signIndex]!,
      isFavorableFromMoon,
      vedhaHouse,
      vedhaBlockers,
    };
  });

  // Double transit of Jupiter & Saturn (signs influenced by BOTH by placement or full Graha Drishti)
  const jupSigns = new Set(getGrahaAspectSigns('Jupiter', transit.grahas.Jupiter.signIndex));
  const satSigns = getGrahaAspectSigns('Saturn', transit.grahas.Saturn.signIndex);
  const doubleTransitSigns = satSigns.filter((s) => jupSigns.has(s));

  return {
    sadeSati,
    tarabala,
    chandrabala,
    grahas,
    doubleTransitSigns,
  };
}
