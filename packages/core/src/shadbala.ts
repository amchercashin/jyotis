import type { FullChartResult } from './chart.ts';
import {
  angularDistance,
  getBaseDignity,
  getDegreeInSign,
  getRashiIndex,
  normalizeLongitude,
  RASHIS,
  SEVEN_GRAHAS,
  type PanchadhaRelation,
  type RashiIndex,
  type SevenGraha,
} from './zodiac.ts';
import type { VargaId } from './vargas.ts';

export interface SthanaBalaBreakdown {
  readonly uchcha: number;
  readonly saptavargaja: number;
  readonly ojayugma: number;
  readonly kendradi: number;
  readonly drekkana: number;
  readonly total: number;
}

export interface KalaBalaBreakdown {
  readonly natonnata: number;
  readonly paksha: number;
  readonly tribhaga: number;
  readonly abda: number;
  readonly masa: number;
  readonly vara: number;
  readonly hora: number;
  readonly ayana: number;
  readonly yuddha: number;
  readonly total: number;
}

export interface GrahaShadbala {
  readonly body: SevenGraha;
  readonly sthana: SthanaBalaBreakdown;
  readonly dig: number;
  readonly kala: KalaBalaBreakdown;
  readonly cheshta: number;
  readonly naisargika: number;
  readonly drig: number;
  readonly totalVirupas: number;
  readonly totalRupas: number;
  readonly requiredVirupas: number;
  readonly requiredRupas: number;
  readonly strengthRatio: number; // totalVirupas / requiredVirupas (1.0 = 100%)
  readonly isStrong: boolean;
  readonly rank: number; // 1 (strongest by ratio) .. 7
  readonly ishtaPhala: number; // 0..60
  readonly kashtaPhala: number; // 0..60
}

export interface BhavaBalaEntry {
  readonly house: number; // 1..12
  readonly signIndex: RashiIndex;
  readonly lord: SevenGraha;
  readonly bhavadhipati: number;
  readonly bhavaDig: number;
  readonly bhavaDrishti: number;
  readonly totalVirupas: number;
  readonly totalRupas: number;
  readonly rank: number; // 1 (strongest) .. 12
}

export interface ShadbalaResult {
  readonly grahas: Readonly<Record<SevenGraha, GrahaShadbala>>;
  readonly orderedGrahas: readonly GrahaShadbala[];
  readonly bhavas: readonly BhavaBalaEntry[];
}

/** Classical BPHS 27.32–33 minimum required Shadbala in virupas (shashtiamshas). */
export const SHADBALA_REQUIRED_VIRUPAS: Readonly<Record<SevenGraha, number>> = {
  Sun: 390, // 6.5 rupas
  Moon: 360, // 6.0 rupas
  Mars: 300, // 5.0 rupas
  Mercury: 420, // 7.0 rupas
  Jupiter: 390, // 6.5 rupas
  Venus: 330, // 5.5 rupas
  Saturn: 300, // 5.0 rupas
};

/** Exact deep debilitation (Neecha) sidereal longitudes in degrees (0..360). */
const DEBILITATION_DEG: Readonly<Record<SevenGraha, number>> = {
  Sun: 190, // Libra 10°
  Moon: 213, // Scorpio 3°
  Mars: 118, // Cancer 28°
  Mercury: 345, // Pisces 15°
  Jupiter: 275, // Capricorn 5°
  Venus: 177, // Virgo 27°
  Saturn: 20, // Aries 20°
};

/** Classical BPHS 27.14 Naisargika Bala (natural strength) in virupas. */
const NAISARGIKA_BALA: Readonly<Record<SevenGraha, number>> = {
  Sun: 60,
  Moon: 360 / 7, // 51.4286
  Venus: 300 / 7, // 42.8571
  Jupiter: 240 / 7, // 34.2857
  Mercury: 180 / 7, // 25.7143
  Mars: 120 / 7, // 17.1429
  Saturn: 60 / 7, // 8.5714
};

/** Apparent disc diameters (arcseconds) used in BPHS Yuddha Bala adjustment. */
const PLANET_DISC_ARCSEC: Readonly<Record<SevenGraha, number>> = {
  Sun: 1920,
  Moon: 1860,
  Mars: 9.4,
  Mercury: 6.6,
  Jupiter: 190.4,
  Venus: 16.6,
  Saturn: 158.0,
};

const SAPTAVARGAS: readonly VargaId[] = ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30'];
const VARA_CYCLE: readonly SevenGraha[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];
const HORA_CYCLE: readonly SevenGraha[] = [
  'Sun',
  'Venus',
  'Mercury',
  'Moon',
  'Saturn',
  'Jupiter',
  'Mars',
];

const KALI_YUGA_JD = 588465.5; // 3102-02-18 (Friday = index 5 in VARA_CYCLE)
const J2000_JD = 2451545.0;
const OBLIQUITY_RAD = (23.439291 * Math.PI) / 180;
const SIN_MAX_DECL = Math.sin((24 * Math.PI) / 180);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function relationVirupas(rel: PanchadhaRelation): number {
  switch (rel) {
    case 'great_friend':
      return 22.5;
    case 'friend':
      return 15;
    case 'neutral':
      return 7.5;
    case 'enemy':
      return 3.75;
    case 'great_enemy':
      return 1.875;
  }
}

/**
 * BPHS 26.2–5 continuous piecewise-linear Graha Drishti (in virupas, 0..60).
 */
export function calculateDrishtiVirupas(aspecting: SevenGraha, angleDeg: number): number {
  const a = normalizeLongitude(angleDeg);
  let base = 0;
  if (a < 30) {
    base = 0;
  } else if (a < 60) {
    base = (a - 30) / 2;
  } else if (a < 90) {
    base = 15 + (a - 60);
  } else if (a < 120) {
    base = 45 - (a - 90) / 2;
  } else if (a < 150) {
    base = 30 - (a - 120);
  } else if (a < 180) {
    base = (a - 150) * 2;
  } else if (a < 300) {
    base = (300 - a) / 2;
  } else {
    base = 0;
  }

  // Vishesha (special) additions per BPHS 26.5 / B.V. Raman (continuous across all 30° boundaries):
  if (aspecting === 'Saturn') {
    // Full 60 virupas at 3rd (60°) and 10th (270°) houses
    if (a >= 30 && a < 60) base = (a - 30) * 2;
    else if (a >= 60 && a < 90) base = 60 - (a - 60) * 0.5;
    else if (a >= 240 && a < 270) base = 30 + (a - 240);
    else if (a >= 270 && a < 300) base = 60 - (a - 270) * 2;
  } else if (aspecting === 'Jupiter') {
    // Full 60 virupas at 5th (120°) and 9th (240°) houses
    if (a >= 90 && a < 120) base = 45 + (a - 90) * 0.5;
    else if (a >= 120 && a < 150) base = 60 - (a - 120) * 2;
    else if (a >= 210 && a < 240) base = 45 + (a - 210) * 0.5;
    else if (a >= 240 && a < 270) base = 60 - (a - 240) * 1.5;
  } else if (aspecting === 'Mars') {
    // Full 60 virupas at 4th (90°) and 8th (210°) houses
    if (a >= 60 && a < 90) base = 15 + (a - 60) * 1.5;
    else if (a >= 90 && a < 120) base = 60 - (a - 90);
    else if (a >= 180 && a < 210) base = 60;
    else if (a >= 210 && a < 240) base = 60 - (a - 210);
  }

  return Math.max(0, Math.min(60, base));
}

/**
 * Drig Bala contribution of a single aspector, BPHS 27.19.
 *
 * The common quarter rule is applied first: +d/4 for a natural benefic and −d/4
 * for a natural malefic. BPHS 27.19 additionally names Mercury and Jupiter, whose
 * aspect is taken in full: the missing 3/4 of the full aspect is added in the
 * positive sign. Consequences of this reading:
 * - benefic Mercury / Jupiter: +d/4 + 3d/4 = +d (full aspect);
 * - malefic Mercury (joined with malefics): −d/4 + 3d/4 = +d/2.
 * We deliberately do not use the "replace the quarter with a signed full aspect"
 * alternative (malefic Mercury would then be −d): the BPHS clause adds the
 * Mercury/Jupiter aspect and does not turn it negative. The choice is documented
 * in the Shadbala panel and pinned by tests.
 */
export function drigBalaContribution(
  aspecting: SevenGraha,
  angleDeg: number,
  aspectorIsBenefic: boolean,
): number {
  const d = calculateDrishtiVirupas(aspecting, angleDeg);
  let value = aspectorIsBenefic ? d * 0.25 : -d * 0.25;
  if (aspecting === 'Mercury' || aspecting === 'Jupiter') value += d * 0.75;
  return value;
}

function circularMidpoint(lonA: number, lonB: number): number {
  const a = normalizeLongitude(lonA);
  const b = normalizeLongitude(lonB);
  let diff = b - a;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return normalizeLongitude(a + diff / 2);
}

/**
 * Mean tropical planetary longitudes at J2000 (degrees) + daily mean motion (deg/day),
 * converted to sidereal via chart.ayanamshaDeg for BPHS 27.22–24 Cheshta Kendra.
 */
const MEAN_ELEMENTS: Readonly<
  Record<'Sun' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn', { l0: number; rate: number }>
> = {
  Sun: { l0: 280.46646, rate: 0.98564736 },
  Mercury: { l0: 252.25091, rate: 4.09233445 },
  Venus: { l0: 181.9798, rate: 1.60213034 },
  Mars: { l0: 355.433, rate: 0.52403295 },
  Jupiter: { l0: 34.35152, rate: 0.08309121 },
  Saturn: { l0: 50.07744, rate: 0.03345965 },
};

function meanSiderealLongitude(
  body: 'Sun' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn',
  jdUt: number,
  ayanamshaDeg: number,
): number {
  const dt = jdUt - J2000_JD;
  const el = MEAN_ELEMENTS[body];
  return normalizeLongitude(el.l0 + el.rate * dt - ayanamshaDeg);
}

function getBhavaDigZeroHouse(cuspLon: number): number {
  const sign = getRashiIndex(cuspLon);
  const deg = getDegreeInSign(cuspLon);
  // Nara (human) signs: Gemini, Virgo, Libra, Aquarius, 1st half Sagittarius -> strong in 1st, 0 in 7th
  if (sign === 2 || sign === 5 || sign === 6 || sign === 10 || (sign === 8 && deg < 15)) {
    return 7;
  }
  // Jala (watery) signs: Cancer, Pisces, 2nd half Capricorn -> strong in 4th, 0 in 10th
  if (sign === 3 || sign === 11 || (sign === 9 && deg >= 15)) {
    return 10;
  }
  // Keeta (insect) sign: Scorpio -> strong in 7th, 0 in 1st
  if (sign === 7) {
    return 1;
  }
  // Chatushpada (quadruped) signs: Aries, Taurus, Leo, 2nd half Sagittarius, 1st half Capricorn -> strong in 10th, 0 in 4th
  return 4;
}

/**
 * Full classical Shadbala (6 planetary strengths + Ishta/Kashta Phala) and Bhavabala (12 house strengths)
 * per Brihat Parashara Hora Shastra ch. 27 & B.V. Raman's "Graha and Bhava Balas".
 */
export function calculateShadbala(chart: FullChartResult): ShadbalaResult {
  const sunLon = chart.grahas.Sun.longitude;
  const moonLon = chart.grahas.Moon.longitude;
  const moonSunArc = angularDistance(moonLon, sunLon); // 0..180°

  // Benefic/malefic polarity for Paksha & Drig Bala (B.V. Raman / BPHS):
  // Moon is benefic when arc >= 84° (Shukla 8th to Krishna 8th); Mercury is benefic if not conjoined with a natural malefic.
  const moonIsBenefic = moonSunArc >= 84;
  const maleficSigns = new Set<RashiIndex>([
    chart.grahas.Sun.signIndex,
    chart.grahas.Mars.signIndex,
    chart.grahas.Saturn.signIndex,
    chart.grahas.Rahu.signIndex,
    chart.grahas.Ketu.signIndex,
  ]);
  const mercuryIsBenefic = !maleficSigns.has(chart.grahas.Mercury.signIndex);
  const isNaturalBenefic = (b: SevenGraha): boolean => {
    if (b === 'Jupiter' || b === 'Venus') return true;
    if (b === 'Moon') return moonIsBenefic;
    if (b === 'Mercury') return mercuryIsBenefic;
    return false;
  };

  // Solar interval helpers for Natonnata, Tribhaga, Hora
  const { isDayBirth, intervalStartJd, intervalEndJd } = chart.sunInterval;
  let intervalProgress = 0.5;
  if (intervalStartJd !== null && intervalEndJd !== null && intervalEndJd > intervalStartJd) {
    intervalProgress = Math.max(
      0,
      Math.min(1, (chart.jdUt - intervalStartJd) / (intervalEndJd - intervalStartJd)),
    );
  }
  // Natonnata Bala (BPHS 27.8–9): apparent solar time measured from local apparent
  // midnight (0 at midnight, 60 at noon; the day/night groups take complementary
  // values). The Sun is on the local meridian at solar noon, which is the midpoint of
  // the birth day's sunrise and sunset. For a night birth the midpoint of sunset and
  // the next sunrise is local apparent midnight, so the preceding noon is half a day
  // earlier. This uses the sunrise/sunset symmetry as the apparent-time definition and
  // ignores the tiny equation-of-time drift within a single day. A configured polar
  // fallback supplies the synthetic sunrise/sunset; when no interval exists (polar
  // fallback 'none') all planets fall back to a neutral 30/30 split.
  let unnata = 30;
  if (intervalStartJd !== null && intervalEndJd !== null && intervalEndJd > intervalStartJd) {
    const solarNoonJd = isDayBirth
      ? (intervalStartJd + intervalEndJd) / 2
      : (intervalStartJd + intervalEndJd) / 2 - 0.5;
    const hoursFromMidnight = ((((chart.jdUt - solarNoonJd) * 24 + 12) % 24) + 24) % 24;
    const foldedHours = Math.min(hoursFromMidnight, 24 - hoursFromMidnight);
    unnata = (foldedHours * 15) / 3;
  }
  const nata = 60 - unnata;

  // Tribhaga lord
  const thirdIdx = Math.min(2, Math.floor(intervalProgress * 3));
  const tribhagaLord: SevenGraha = isDayBirth
    ? (['Mercury', 'Sun', 'Saturn'] as const)[thirdIdx]!
    : (['Moon', 'Venus', 'Mars'] as const)[thirdIdx]!;

  // Abda / Masa / Vara / Hora lords. The ahargana is anchored at the sunrise that
  // opened the astrological day. For a pre-dawn birth `sunRiseSet.sunriseJdUt` is the
  // *next* civil sunrise, so prefer the sunrise recorded on `astrologicalDay`.
  const refSunriseJd =
    chart.astrologicalDay.dayStartSunriseJd ??
    chart.sunRiseSet.sunriseJdUt ??
    (intervalStartJd !== null
      ? isDayBirth
        ? intervalStartJd
        : intervalStartJd - 0.5
      : chart.jdUt);
  const ahargana = Math.floor(refSunriseJd - KALI_YUGA_JD);
  const abdaIdx = (((Math.floor(ahargana / 360) * 3 + 5) % 7) + 7) % 7;
  const masaIdx = (((Math.floor(ahargana / 30) * 2 + 5) % 7) + 7) % 7;
  const abdaLord = VARA_CYCLE[abdaIdx]!;
  const masaLord = VARA_CYCLE[masaIdx]!;
  const varaLord = chart.astrologicalDay.varaLord;
  const horaInHalf = Math.min(11, Math.floor(intervalProgress * 12));
  const horaOffset = isDayBirth ? horaInHalf : 12 + horaInHalf;
  const varaHoraStart = HORA_CYCLE.indexOf(varaLord);
  const horaLord = HORA_CYCLE[(varaHoraStart + horaOffset) % 7]!;

  // Dig Bala zero-strength cusps from Sripati Bhava Madhya
  const cusps = chart.chalit.houses.map((h) => h.bhavaMadhya);
  const digZeroPoint: Readonly<Record<SevenGraha, number>> = {
    Jupiter: cusps[6]!, // 7th cusp (opposite East/1st)
    Mercury: cusps[6]!,
    Sun: cusps[3]!, // 4th cusp (opposite South/10th)
    Mars: cusps[3]!,
    Saturn: cusps[0]!, // 1st cusp (opposite West/7th)
    Moon: cusps[9]!, // 10th cusp (opposite North/4th)
    Venus: cusps[9]!,
  };

  // Precompute Sthana, Dig, Base Kala, Ayana (un-doubled), Paksha (un-doubled)
  const sthanaMap = {} as Record<SevenGraha, SthanaBalaBreakdown>;
  const digMap = {} as Record<SevenGraha, number>;
  const kalaDraft = {} as Record<SevenGraha, Omit<KalaBalaBreakdown, 'yuddha' | 'total'>>;
  const ayanaBaseMap = {} as Record<SevenGraha, number>;
  const pakshaBaseMap = {} as Record<SevenGraha, number>;

  for (const body of SEVEN_GRAHAS) {
    const g = chart.grahas[body];

    // 1.1 Uchcha Bala (0..60)
    const uchcha = angularDistance(g.longitude, DEBILITATION_DEG[body]) / 3;

    // 1.2 Saptavargaja Bala (D1, D2, D3, D7, D9, D12, D30)
    let saptavargaja = 0;
    for (const vid of SAPTAVARGAS) {
      const signInVarga = chart.vargas[vid].grahas[body].signIndex;
      const signLord = RASHIS[signInVarga]!.lord as SevenGraha;
      if (vid === 'D1' && getBaseDignity(body, g.longitude) === 'moolatrikona') {
        saptavargaja += 45;
      } else if (signLord === body) {
        saptavargaja += 30;
      } else {
        const rel = chart.panchadhaMaitri[body][signLord];
        saptavargaja += relationVirupas(rel);
      }
    }

    // 1.3 Ojayugma Rashi-Amsha Bala (D1 + D9)
    const wantsEven = body === 'Moon' || body === 'Venus';
    const d1Match = (g.signIndex % 2 === 1) === wantsEven ? 15 : 0;
    const d9Sign = chart.vargas.D9.grahas[body].signIndex;
    const d9Match = (d9Sign % 2 === 1) === wantsEven ? 15 : 0;
    const ojayugma = d1Match + d9Match;

    // 1.4 Kendradi Bala
    const h = g.wholeSignHouse;
    const kendradi =
      h === 1 || h === 4 || h === 7 || h === 10
        ? 60
        : h === 2 || h === 5 || h === 8 || h === 11
          ? 30
          : 15;

    // 1.5 Drekkana Bala
    const decan = Math.min(2, Math.floor(g.degreeInSign / 10));
    const drekkana =
      ((body === 'Sun' || body === 'Mars' || body === 'Jupiter') && decan === 0) ||
      ((body === 'Mercury' || body === 'Saturn') && decan === 1) ||
      ((body === 'Moon' || body === 'Venus') && decan === 2)
        ? 15
        : 0;

    sthanaMap[body] = {
      uchcha: round2(uchcha),
      saptavargaja: round2(saptavargaja),
      ojayugma,
      kendradi,
      drekkana,
      total: round2(uchcha + saptavargaja + ojayugma + kendradi + drekkana),
    };

    // 2. Dig Bala
    digMap[body] = round2(angularDistance(g.longitude, digZeroPoint[body]) / 3);

    // 3.1 Natonnata
    const natonnata =
      body === 'Mercury'
        ? 60
        : body === 'Sun' || body === 'Jupiter' || body === 'Venus'
          ? unnata
          : nata;

    // 3.2 Paksha (Moon doubled per BPHS 27.10)
    const pakshaRaw = isNaturalBenefic(body) ? moonSunArc / 3 : 60 - moonSunArc / 3;
    pakshaBaseMap[body] = moonSunArc / 3;
    const paksha = body === 'Moon' ? (moonSunArc / 3) * 2 : pakshaRaw;

    // 3.3 Tribhaga (Jupiter always 60)
    const tribhaga = body === 'Jupiter' || body === tribhagaLord ? 60 : 0;

    // 3.4 Abda / Masa / Vara / Hora
    const abda = body === abdaLord ? 15 : 0;
    const masa = body === masaLord ? 30 : 0;
    const vara = body === varaLord ? 45 : 0;
    const hora = body === horaLord ? 60 : 0;

    // 3.5 Ayana Bala via true tropical declination
    const tropLonRad = (normalizeLongitude(g.longitude + chart.ayanamshaDeg) * Math.PI) / 180;
    const latRad = ((g.latitude ?? 0) * Math.PI) / 180;
    const sinDecl =
      Math.sin(latRad) * Math.cos(OBLIQUITY_RAD) +
      Math.cos(latRad) * Math.sin(OBLIQUITY_RAD) * Math.sin(tropLonRad);
    const declRatio = Math.max(-1, Math.min(1, sinDecl / SIN_MAX_DECL));
    const ayanaBase =
      body === 'Mercury'
        ? 30 * (1 + Math.abs(declRatio))
        : body === 'Moon' || body === 'Saturn'
          ? 30 * (1 - declRatio)
          : 30 * (1 + declRatio);
    ayanaBaseMap[body] = ayanaBase;
    const ayana = body === 'Sun' ? ayanaBase * 2 : ayanaBase;

    kalaDraft[body] = {
      natonnata: round2(natonnata),
      paksha: round2(paksha),
      tribhaga,
      abda,
      masa,
      vara,
      hora,
      ayana: round2(ayana),
    };
  }

  // 3.6 Yuddha Bala adjustment for any active planetary war
  const yuddhaMap: Record<SevenGraha, number> = {
    Sun: 0,
    Moon: 0,
    Mars: 0,
    Mercury: 0,
    Jupiter: 0,
    Venus: 0,
    Saturn: 0,
  };
  for (const war of chart.planetaryWars) {
    const subtotal = (b: SevenGraha) => {
      const k = kalaDraft[b];
      return (
        sthanaMap[b].total +
        digMap[b] +
        k.natonnata +
        k.paksha +
        k.tribhaga +
        k.abda +
        k.masa +
        k.vara +
        k.hora +
        k.ayana
      );
    };
    const diffBala = Math.abs(subtotal(war.winner) - subtotal(war.loser));
    const discDiff = Math.max(
      1,
      Math.abs(PLANET_DISC_ARCSEC[war.winner] - PLANET_DISC_ARCSEC[war.loser]),
    );
    const transfer = Math.min(60, diffBala / discDiff);
    yuddhaMap[war.winner] += transfer;
    yuddhaMap[war.loser] -= transfer;
  }

  // 4. Cheshta Bala, 5. Naisargika Bala, 6. Drig Bala
  const meanSunSid = meanSiderealLongitude('Sun', chart.jdUt, chart.ayanamshaDeg);
  const grahasRecord = {} as Record<SevenGraha, GrahaShadbala>;
  const tempList: GrahaShadbala[] = [];

  for (const body of SEVEN_GRAHAS) {
    const g = chart.grahas[body];
    const k = kalaDraft[body];
    const yuddha = round2(yuddhaMap[body]);
    const kalaTotal = round2(
      k.natonnata + k.paksha + k.tribhaga + k.abda + k.masa + k.vara + k.hora + k.ayana + yuddha,
    );

    // 4. Cheshta Bala (0..60)
    let cheshta: number;
    if (body === 'Sun') {
      cheshta = ayanaBaseMap.Sun;
    } else if (body === 'Moon') {
      cheshta = pakshaBaseMap.Moon;
    } else {
      const meanSelf = meanSiderealLongitude(body, chart.jdUt, chart.ayanamshaDeg);
      const isInner = body === 'Mercury' || body === 'Venus';
      const sighra = isInner ? meanSelf : meanSunSid;
      const meanPlanet = isInner ? meanSunSid : meanSelf;
      const mid = circularMidpoint(g.longitude, meanPlanet);
      cheshta = angularDistance(sighra, mid) / 3;
    }

    // 5. Naisargika Bala
    const naisargika = NAISARGIKA_BALA[body];

    // 6. Drig Bala
    let drig = 0;
    for (const other of SEVEN_GRAHAS) {
      if (other === body) continue;
      const angle = normalizeLongitude(g.longitude - chart.grahas[other].longitude);
      drig += drigBalaContribution(other, angle, isNaturalBenefic(other));
    }

    const totalVirupas = round2(
      sthanaMap[body].total + digMap[body] + kalaTotal + cheshta + naisargika + drig,
    );
    const requiredVirupas = SHADBALA_REQUIRED_VIRUPAS[body];
    const uchchaClamped = Math.max(0, Math.min(60, sthanaMap[body].uchcha));
    const cheshtaClamped = Math.max(0, Math.min(60, cheshta));
    const ishtaPhala = round2(Math.sqrt(uchchaClamped * cheshtaClamped));
    const kashtaPhala = round2(Math.sqrt((60 - uchchaClamped) * (60 - cheshtaClamped)));

    const entry: GrahaShadbala = {
      body,
      sthana: sthanaMap[body],
      dig: digMap[body],
      kala: { ...k, yuddha, total: kalaTotal },
      cheshta: round2(cheshta),
      naisargika: round2(naisargika),
      drig: round2(drig),
      totalVirupas,
      totalRupas: round2(totalVirupas / 60),
      requiredVirupas,
      requiredRupas: round2(requiredVirupas / 60),
      strengthRatio: round2((totalVirupas / requiredVirupas) * 100) / 100,
      isStrong: totalVirupas >= requiredVirupas,
      rank: 1,
      ishtaPhala,
      kashtaPhala,
    };
    tempList.push(entry);
  }

  // Assign ranks 1..7 by strengthRatio descending
  const sortedByRatio = [...tempList].sort((a, b) => b.strengthRatio - a.strengthRatio);
  const rankByBody = new Map<SevenGraha, number>();
  sortedByRatio.forEach((item, idx) => {
    rankByBody.set(item.body, idx + 1);
  });

  const orderedGrahas: GrahaShadbala[] = sortedByRatio.map((item) => {
    const withRank: GrahaShadbala = { ...item, rank: rankByBody.get(item.body)! };
    grahasRecord[item.body] = withRank;
    return withRank;
  });

  // Bhavabala (BPHS 27.26–30): Bhavadhipati + Bhava Dig + Bhava Drishti
  const rawBhavas: BhavaBalaEntry[] = [];
  for (let house = 1; house <= 12; house++) {
    const cuspLon = cusps[house - 1]!;
    const signIndex = ((chart.lagna.signIndex + house - 1) % 12) as RashiIndex;
    const lord = RASHIS[signIndex]!.lord as SevenGraha;
    const bhavadhipati = grahasRecord[lord].totalVirupas;

    const zeroHouse = getBhavaDigZeroHouse(cuspLon);
    const dist = Math.min(Math.abs(house - zeroHouse), 12 - Math.abs(house - zeroHouse));
    const bhavaDig = dist * 10;

    let bhavaDrishti = 0;
    for (const body of SEVEN_GRAHAS) {
      const angle = normalizeLongitude(cuspLon - chart.grahas[body].longitude);
      const d = calculateDrishtiVirupas(body, angle);
      if (body === 'Jupiter' || body === 'Mercury') {
        // BPHS 27.29 / B.V. Raman: Jupiter & Mercury give full positive aspect to houses
        bhavaDrishti += isNaturalBenefic(body) ? d : -d * 0.25;
      } else {
        bhavaDrishti += isNaturalBenefic(body) ? d * 0.25 : -d * 0.25;
      }
    }

    const totalVirupas = round2(bhavadhipati + bhavaDig + bhavaDrishti);
    rawBhavas.push({
      house,
      signIndex,
      lord,
      bhavadhipati: round2(bhavadhipati),
      bhavaDig,
      bhavaDrishti: round2(bhavaDrishti),
      totalVirupas,
      totalRupas: round2(totalVirupas / 60),
      rank: 1,
    });
  }

  const bhavaOrder = [...rawBhavas].sort((a, b) => b.totalVirupas - a.totalVirupas);
  const bhavaRankMap = new Map<number, number>();
  bhavaOrder.forEach((b, idx) => {
    bhavaRankMap.set(b.house, idx + 1);
  });
  const bhavas = rawBhavas.map((b) => ({ ...b, rank: bhavaRankMap.get(b.house)! }));

  return {
    grahas: grahasRecord,
    orderedGrahas,
    bhavas,
  };
}
