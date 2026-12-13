import {
  PRESET_CLASSIC_RU,
  PRESET_JHORA_SJC,
  type CalculationConfig,
  type VargaVariants,
} from '@jyotish/ephemeris-interface';

type Choices<T> = { [K in keyof T]-?: readonly T[K][] };
type Settings = Omit<CalculationConfig, 'vargaVariants' | 'ketuAspects'>;

const OPTIONS = {
  presetId: ['custom'],
  ayanamsha: [
    'lahiri_standard',
    'lahiri_true_chitrapaksha',
    'raman',
    'krishnamurti',
    'pushya_paksha',
    'fagan_bradley',
  ],
  nodeType: ['true', 'mean'],
  coordinateFrame: ['geocentric', 'topocentric'],
  sunriseMode: ['upper_limb_refraction', 'center_refraction', 'center_no_refraction'],
  polarFallback: ['lmt_6am', 'nearest_latitude', 'none'],
  houseSystem: ['whole_sign', 'sripati', 'equal_mid'],
  charaKarakaScheme: [7, 8],
  arudhaException: ['parashara_standard', 'no_exception'],
  dashaYearLength: ['tropical_365_2425', 'solar_360_deg', 'savana_360_days', 'sidereal_365_25636'],
  gulikaRule: ['parashara_end', 'middle_of_part', 'start_of_part'],
  mandiRule: ['bphs_ghati', 'middle_of_part', 'start_of_part', 'parashara_end'],
} satisfies Choices<Settings>;

const VARIANTS = {
  D2: ['parashara', 'kashinatha', 'somanatha', 'parivritti'],
  D3: ['parashara', 'jagannatha', 'somanatha'],
  D24: ['parashara_direct', 'even_reverse'],
  D30: ['parashara', 'parivritti'],
} satisfies Choices<VargaVariants>;

function readChoices<T extends object>(input: unknown, choices: Choices<T>): T | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const result = {} as T;
  // Only copy whitelisted primitives in canonical order, including for draft equality.
  for (const key of Object.keys(choices) as (keyof T)[]) {
    if (!Object.hasOwn(input, key)) return null;
    const value = (input as T)[key];
    if (!choices[key].includes(value)) return null;
    result[key] = value;
  }
  return result;
}

/** Custom settings are self-contained. Never silently substitute a different calculation. */
export function parseCustomConfig(input: unknown): CalculationConfig | null {
  const settings = readChoices<Settings>(input, OPTIONS);
  if (!settings) return null;
  const { vargaVariants, ketuAspects } = input as Partial<CalculationConfig>;
  const variants = readChoices<VargaVariants>(vargaVariants, VARIANTS);
  if (!variants || (ketuAspects !== undefined && typeof ketuAspects !== 'boolean')) return null;
  return { ...settings, vargaVariants: variants, ketuAspects: ketuAspects ?? true };
}

export function resolveChartConfig(presetId: string, custom?: unknown): CalculationConfig | null {
  if (presetId === 'custom') return parseCustomConfig(custom);
  if (presetId === 'classic_ru') return PRESET_CLASSIC_RU;
  if (presetId === 'jhora_sjc') return PRESET_JHORA_SJC;
  return null;
}
