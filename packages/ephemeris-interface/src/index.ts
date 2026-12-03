export type CelestialBody =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu';

export const ALL_GRAHAS: readonly CelestialBody[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
] as const;

export type AyanamshaId =
  | 'lahiri_standard'
  | 'lahiri_true_chitrapaksha'
  | 'raman'
  | 'krishnamurti'
  | 'pushya_paksha'
  | 'fagan_bradley';

export type NodeType = 'true' | 'mean';
export type CoordinateFrame = 'geocentric' | 'topocentric';
export type SunriseMode =
  | 'upper_limb_refraction'
  | 'center_refraction'
  | 'center_no_refraction';
export type PolarFallback = 'lmt_6am' | 'nearest_latitude' | 'none';
export type HouseSystem = 'whole_sign' | 'sripati' | 'equal_mid';
export type DashaYearLength =
  | 'tropical_365_2425'
  | 'solar_360_deg'
  | 'savana_360_days'
  | 'sidereal_365_25636';
export type CalendarSystem = 'auto' | 'gregorian' | 'julian';

export interface VargaVariants {
  D2: 'parashara' | 'kashinatha' | 'somanatha';
  D3: 'parashara' | 'jagannatha' | 'somanatha';
  D24: 'parashara_direct' | 'even_reverse';
  D30: 'parashara' | 'parivritti';
}

export type GulikaMandiRule = 'parashara_end' | 'middle_of_part' | 'start_of_part';

export interface CalculationConfig {
  /** 'classic_ru' (совпадает с Astro.Expert / Vedic-Horo) | 'jhora_sjc' | 'custom' */
  presetId: string;
  ayanamsha: AyanamshaId;
  nodeType: NodeType;
  coordinateFrame: CoordinateFrame;
  sunriseMode: SunriseMode;
  polarFallback: PolarFallback;
  houseSystem: HouseSystem;
  charaKarakaScheme: 7 | 8;
  arudhaException: 'parashara_standard' | 'no_exception';
  dashaYearLength: DashaYearLength;
  vargaVariants: VargaVariants;
  gulikaMandiRule: GulikaMandiRule;
}

/**
 * Золотой дефолт русскоязычной практики (1-в-1 совместим с Astro.Expert и Vedic-Horo.ru).
 */
export const PRESET_CLASSIC_RU: CalculationConfig = {
  presetId: 'classic_ru',
  ayanamsha: 'lahiri_standard',
  nodeType: 'true',
  coordinateFrame: 'geocentric',
  sunriseMode: 'upper_limb_refraction',
  polarFallback: 'lmt_6am',
  houseSystem: 'whole_sign',
  charaKarakaScheme: 7,
  arudhaException: 'parashara_standard',
  dashaYearLength: 'tropical_365_2425',
  vargaVariants: {
    D2: 'parashara',
    D3: 'parashara',
    D24: 'parashara_direct',
    D30: 'parashara',
  },
  gulikaMandiRule: 'parashara_end',
};

/**
 * Пресет совместимости с Jagannatha Hora / традицией SJC (П.В.Р. Нарасимха Рао / С. Ратх).
 */
export const PRESET_JHORA_SJC: CalculationConfig = {
  presetId: 'jhora_sjc',
  ayanamsha: 'lahiri_true_chitrapaksha',
  nodeType: 'true',
  coordinateFrame: 'geocentric',
  sunriseMode: 'center_no_refraction',
  polarFallback: 'lmt_6am',
  houseSystem: 'whole_sign',
  charaKarakaScheme: 8,
  arudhaException: 'parashara_standard',
  dashaYearLength: 'solar_360_deg',
  vargaVariants: {
    D2: 'parashara',
    D3: 'parashara',
    D24: 'parashara_direct',
    D30: 'parashara',
  },
  gulikaMandiRule: 'middle_of_part',
};

export interface UtDateTime {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hourDecimal: number; // 0..24 UT
  calendar?: CalendarSystem;
}

export interface GeoCoordinates {
  latitude: number; // -90..+90 (North positive)
  longitude: number; // -180..+180 (East positive)
  elevationMeters?: number;
}

export interface PlanetPosition {
  body: CelestialBody;
  /** Сидерическая долгота в градусах [0, 360) */
  longitude: number;
  /** Эклиптическая широта в градусах (критична для Граха-юддхи) */
  latitude: number;
  /** Геоцентрическое расстояние в а.е. */
  distanceAu: number;
  /** Суточная скорость по долготе (град/сутки) */
  speedLon: number;
  /** Суточная скорость по широте (град/сутки) */
  speedLat: number;
  isRetrograde: boolean;
  isStationary: boolean;
}

export interface HousesResult {
  /** Сидерическая долгота Лагны (Асцендента) [0, 360) */
  ascendant: number;
  /** Сидерическая долгота MC [0, 360) */
  mc: number;
  /** ARMC в градусах */
  armc: number;
  /** Сидерическая долгота Vertex [0, 360) */
  vertex: number;
  /** Сидерические куспиды 12 домов (индексы 0..11 соответствуют 1..12 дому) */
  cusps: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
}

export type PolarCondition = 'normal' | 'polar_day' | 'polar_night';

export interface SunRiseSet {
  sunriseJdUt: number | null;
  sunsetJdUt: number | null;
  polarCondition: PolarCondition;
  usedFallback: boolean;
}

/**
 * Изолированный контракт поставщика астрономических эфемерид.
 * Позволяет использовать Swiss Ephemeris WASM на старте и без изменений в core/UI
 * подменить его на коммерческую лицензию, серверный провайдер или NASA JPL DE440.
 */
export interface EphemerisProvider {
  readonly id: string;
  readonly version: string;
  readonly precisionArcsec: number;

  init(): Promise<void>;
  dateToJdUt(dt: UtDateTime): number;
  calcAyanamsha(jdUt: number, type: AyanamshaId): number;
  calcPlanet(
    jdUt: number,
    body: CelestialBody,
    config: CalculationConfig,
    observer?: GeoCoordinates,
  ): PlanetPosition;
  calcHouses(
    jdUt: number,
    observer: GeoCoordinates,
    config: CalculationConfig,
  ): HousesResult;
  calcSunRiseSet(
    jdUtSearchStart: number,
    observer: GeoCoordinates,
    config: CalculationConfig,
  ): SunRiseSet;
  dispose?(): void;
}

/**
 * Server-Ready граница проверки прав и будущих PRO-функций.
 */
export type FeatureKey =
  | 'core'
  | 'pro.auto_rectification'
  | 'pro.cloud_sync'
  | 'pro.pdf_reports'
  | 'pro.student_courses'
  | 'pro.ai_assistant';

export interface EntitlementProvider {
  getTier(): 'open' | 'pro';
  hasFeature(feature: FeatureKey): boolean;
  refresh(): Promise<void>;
}

export class LocalOpenEntitlementProvider implements EntitlementProvider {
  getTier(): 'open' | 'pro' {
    return 'open';
  }
  hasFeature(feature: FeatureKey): boolean {
    return feature === 'core';
  }
  async refresh(): Promise<void> {
    // No-op in local-first open mode (zero network requests).
  }
}
