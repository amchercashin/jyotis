import type { CelestialBody } from '@jyotish/ephemeris-interface';

export type RashiIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export interface RashiInfo {
  readonly index: RashiIndex;
  readonly number: number; // 1..12
  readonly en: string;
  readonly ru: string;
  /** Cyrillic Sanskrit transliteration (alias of sanskritRu for backward compatibility) */
  readonly sanskrit: string;
  readonly sanskritRu: string;
  readonly sanskritEn: string;
  readonly iast: string;
  readonly devanagari: string;
  readonly lord: CelestialBody;
  readonly element: 'fire' | 'earth' | 'air' | 'water';
  readonly modality: 'movable' | 'fixed' | 'dual';
}

export const RASHIS: readonly RashiInfo[] = [
  {
    index: 0,
    number: 1,
    en: 'Aries',
    ru: 'Овен',
    sanskrit: 'Меша',
    sanskritRu: 'Меша',
    sanskritEn: 'Mesha',
    iast: 'Meṣa',
    devanagari: 'मेष',
    lord: 'Mars',
    element: 'fire',
    modality: 'movable',
  },
  {
    index: 1,
    number: 2,
    en: 'Taurus',
    ru: 'Телец',
    sanskrit: 'Вришабха',
    sanskritRu: 'Вришабха',
    sanskritEn: 'Vrishabha',
    iast: 'Vṛṣabha',
    devanagari: 'वृषभ',
    lord: 'Venus',
    element: 'earth',
    modality: 'fixed',
  },
  {
    index: 2,
    number: 3,
    en: 'Gemini',
    ru: 'Близнецы',
    sanskrit: 'Митхуна',
    sanskritRu: 'Митхуна',
    sanskritEn: 'Mithuna',
    iast: 'Mithuna',
    devanagari: 'मिथुन',
    lord: 'Mercury',
    element: 'air',
    modality: 'dual',
  },
  {
    index: 3,
    number: 4,
    en: 'Cancer',
    ru: 'Рак',
    sanskrit: 'Карка',
    sanskritRu: 'Карка',
    sanskritEn: 'Karka',
    iast: 'Karka',
    devanagari: 'कर्क',
    lord: 'Moon',
    element: 'water',
    modality: 'movable',
  },
  {
    index: 4,
    number: 5,
    en: 'Leo',
    ru: 'Лев',
    sanskrit: 'Симха',
    sanskritRu: 'Симха',
    sanskritEn: 'Simha',
    iast: 'Siṁha',
    devanagari: 'सिंह',
    lord: 'Sun',
    element: 'fire',
    modality: 'fixed',
  },
  {
    index: 5,
    number: 6,
    en: 'Virgo',
    ru: 'Дева',
    sanskrit: 'Канья',
    sanskritRu: 'Канья',
    sanskritEn: 'Kanya',
    iast: 'Kanyā',
    devanagari: 'कन्या',
    lord: 'Mercury',
    element: 'earth',
    modality: 'dual',
  },
  {
    index: 6,
    number: 7,
    en: 'Libra',
    ru: 'Весы',
    sanskrit: 'Тула',
    sanskritRu: 'Тула',
    sanskritEn: 'Tula',
    iast: 'Tulā',
    devanagari: 'तुला',
    lord: 'Venus',
    element: 'air',
    modality: 'movable',
  },
  {
    index: 7,
    number: 8,
    en: 'Scorpio',
    ru: 'Скорпион',
    sanskrit: 'Вришчика',
    sanskritRu: 'Вришчика',
    sanskritEn: 'Vrishchika',
    iast: 'Vṛścika',
    devanagari: 'वृश्चिक',
    lord: 'Mars',
    element: 'water',
    modality: 'fixed',
  },
  {
    index: 8,
    number: 9,
    en: 'Sagittarius',
    ru: 'Стрелец',
    sanskrit: 'Дхану',
    sanskritRu: 'Дхану',
    sanskritEn: 'Dhanu',
    iast: 'Dhanu',
    devanagari: 'धनु',
    lord: 'Jupiter',
    element: 'fire',
    modality: 'dual',
  },
  {
    index: 9,
    number: 10,
    en: 'Capricorn',
    ru: 'Козерог',
    sanskrit: 'Макара',
    sanskritRu: 'Макара',
    sanskritEn: 'Makara',
    iast: 'Makara',
    devanagari: 'मकर',
    lord: 'Saturn',
    element: 'earth',
    modality: 'movable',
  },
  {
    index: 10,
    number: 11,
    en: 'Aquarius',
    ru: 'Водолей',
    sanskrit: 'Кумбха',
    sanskritRu: 'Кумбха',
    sanskritEn: 'Kumbha',
    iast: 'Kumbha',
    devanagari: 'कुम्भ',
    lord: 'Saturn',
    element: 'air',
    modality: 'fixed',
  },
  {
    index: 11,
    number: 12,
    en: 'Pisces',
    ru: 'Рыбы',
    sanskrit: 'Мина',
    sanskritRu: 'Мина',
    sanskritEn: 'Meena',
    iast: 'Mīna',
    devanagari: 'मीन',
    lord: 'Jupiter',
    element: 'water',
    modality: 'dual',
  },
] as const;

export interface NakshatraInfo {
  readonly index: number; // 0..26
  readonly number: number; // 1..27
  readonly en: string;
  readonly ru: string;
  readonly iast: string;
  readonly devanagari: string;
  readonly lord: CelestialBody;
}

const VIMSHOTTARI_CYCLE: readonly CelestialBody[] = [
  'Ketu',
  'Venus',
  'Sun',
  'Moon',
  'Mars',
  'Rahu',
  'Jupiter',
  'Saturn',
  'Mercury',
];

const NAKSHATRA_NAMES: readonly [string, string, string, string][] = [
  ['Ashwini', 'Ашвини', 'Aśvinī', 'अश्विनी'],
  ['Bharani', 'Бхарани', 'Bharaṇī', 'भरणी'],
  ['Krittika', 'Криттика', 'Kṛttikā', 'कृत्तिका'],
  ['Rohini', 'Рохини', 'Rohiṇī', 'रोहिणी'],
  ['Mrigashira', 'Мригашира', 'Mṛgaśirā', 'मृगशिरा'],
  ['Ardra', 'Ардра', 'Ārdrā', 'आर्द्रा'],
  ['Punarvasu', 'Пунарвасу', 'Punarvasu', 'पुनर्वसु'],
  ['Pushya', 'Пушья', 'Puṣya', 'पुष्य'],
  ['Ashlesha', 'Ашлеша', 'Āśleṣā', 'आश्लेषा'],
  ['Magha', 'Магха', 'Maghā', 'मघा'],
  ['Purva Phalguni', 'Пурва Пхалгуни', 'Pūrva Phalgunī', 'पूर्व फाल्गुनी'],
  ['Uttara Phalguni', 'Уттара Пхалгуни', 'Uttara Phalgunī', 'उत्तर फाल्गुनी'],
  ['Hasta', 'Хаста', 'Hasta', 'हस्त'],
  ['Chitra', 'Читра', 'Citrā', 'चित्रा'],
  ['Swati', 'Свати', 'Svātī', 'स्वाती'],
  ['Vishakha', 'Вишакха', 'Viśākhā', 'विशाखा'],
  ['Anuradha', 'Анурадха', 'Anurādhā', 'अनुराधा'],
  ['Jyeshtha', 'Джйештха', 'Jyeṣṭhā', 'ज्येष्ठा'],
  ['Mula', 'Мула', 'Mūla', 'मूल'],
  ['Purva Ashadha', 'Пурва Ашадха', 'Pūrvāṣāḍhā', 'पूर्वाषाढा'],
  ['Uttara Ashadha', 'Уттара Ашадха', 'Uttarāṣāḍhā', 'उत्तराषाढा'],
  ['Shravana', 'Шравана', 'Śravaṇa', 'श्रवण'],
  ['Dhanishta', 'Дхаништха', 'Dhaniṣṭhā', 'धनिष्ठा'],
  ['Shatabhisha', 'Шатабхиша', 'Śatabhiṣā', 'शतभिषा'],
  ['Purva Bhadrapada', 'Пурва Бхадрапада', 'Pūrva Bhādrapadā', 'पूर्व भाद्रपदा'],
  ['Uttara Bhadrapada', 'Уттара Бхадрапада', 'Uttara Bhādrapadā', 'उत्तर भाद्रपदा'],
  ['Revati', 'Ревати', 'Revatī', 'रेवती'],
];

export const NAKSHATRAS: readonly NakshatraInfo[] = NAKSHATRA_NAMES.map(
  ([en, ru, iast, devanagari], index) => ({
    index,
    number: index + 1,
    en,
    ru,
    iast,
    devanagari,
    lord: VIMSHOTTARI_CYCLE[index % 9]!,
  }),
);

export function normalizeLongitude(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function angularDistance(lonA: number, lonB: number): number {
  const diff = Math.abs(normalizeLongitude(lonA) - normalizeLongitude(lonB));
  return diff > 180 ? 360 - diff : diff;
}

export function getRashiIndex(longitude: number): RashiIndex {
  return (Math.floor(normalizeLongitude(longitude) / 30) % 12) as RashiIndex;
}

export function getDegreeInSign(longitude: number): number {
  return normalizeLongitude(longitude) % 30;
}

export function getNakshatraPosition(longitude: number): {
  nakshatra: NakshatraInfo;
  pada: 1 | 2 | 3 | 4;
  progressInNakshatra: number;
} {
  const quarters = nakshatraQuarters(longitude);
  const index = Math.floor(quarters / 4);
  const progress = quarters / 4 - index;
  const pada = ((Math.floor(quarters) % 4) + 1) as 1 | 2 | 3 | 4;
  return {
    nakshatra: NAKSHATRAS[index]!,
    pada,
    progressInNakshatra: progress,
  };
}

/**
 * Проверка Ганданты: стыки Вода→Огонь (последние/первые 3°20' вокруг 0°, 120°, 240°).
 */
export function isGandanta(longitude: number): boolean {
  const lon = normalizeLongitude(longitude);
  const threshold = 10 / 3; // 3°20'
  return (
    angularDistance(lon, 0) <= threshold ||
    angularDistance(lon, 120) <= threshold ||
    angularDistance(lon, 240) <= threshold
  );
}

/**
 * Классические орбисы сожжения (Аста) по Сурья-Сиддханте / БПХШ.
 */
export function isCombust(
  body: CelestialBody,
  bodyLongitude: number,
  sunLongitude: number,
  isRetrograde: boolean,
): boolean {
  if (body === 'Sun' || body === 'Rahu' || body === 'Ketu') return false;
  const dist = angularDistance(bodyLongitude, sunLongitude);
  switch (body) {
    case 'Moon':
      return dist <= 12;
    case 'Mars':
      return dist <= 17;
    case 'Mercury':
      return dist <= (isRetrograde ? 12 : 14);
    case 'Jupiter':
      return dist <= 11;
    case 'Venus':
      return dist <= (isRetrograde ? 8 : 10);
    case 'Saturn':
      return dist <= 15;
  }
}

export type BaseDignity = 'exalted' | 'moolatrikona' | 'own' | 'debilitated' | 'neutral';

export function getBaseDignity(body: CelestialBody, longitude: number): BaseDignity {
  const sign = getRashiIndex(longitude);
  const deg = getDegreeInSign(longitude);
  switch (body) {
    case 'Sun':
      if (sign === 0) return 'exalted';
      if (sign === 6) return 'debilitated';
      if (sign === 4) return deg < 20 ? 'moolatrikona' : 'own';
      return 'neutral';
    case 'Moon':
      if (sign === 1) return deg <= 3 ? 'exalted' : 'moolatrikona';
      if (sign === 7) return 'debilitated';
      if (sign === 3) return 'own';
      return 'neutral';
    case 'Mars':
      if (sign === 9) return 'exalted';
      if (sign === 3) return 'debilitated';
      if (sign === 0) return deg < 12 ? 'moolatrikona' : 'own';
      if (sign === 7) return 'own';
      return 'neutral';
    case 'Mercury':
      if (sign === 5) {
        if (deg < 15) return 'exalted';
        if (deg < 20) return 'moolatrikona';
        return 'own';
      }
      if (sign === 11) return 'debilitated';
      if (sign === 2) return 'own';
      return 'neutral';
    case 'Jupiter':
      if (sign === 3) return 'exalted';
      if (sign === 9) return 'debilitated';
      if (sign === 8) return deg < 10 ? 'moolatrikona' : 'own';
      if (sign === 11) return 'own';
      return 'neutral';
    case 'Venus':
      if (sign === 11) return 'exalted';
      if (sign === 5) return 'debilitated';
      if (sign === 6) return deg < 15 ? 'moolatrikona' : 'own';
      if (sign === 1) return 'own';
      return 'neutral';
    case 'Saturn':
      if (sign === 6) return 'exalted';
      if (sign === 0) return 'debilitated';
      if (sign === 10) return deg < 20 ? 'moolatrikona' : 'own';
      if (sign === 9) return 'own';
      return 'neutral';
    case 'Rahu':
    case 'Ketu':
      return 'neutral';
  }
}

/**
 * Достоинство грахи в дробной карте (D-2…D-60) исключительно по знаку самой варги
 * (без градусной Мулатриконы и без переноса достоинства из D-1).
 */
export function getVargaSignDignity(
  body: CelestialBody,
  sign: RashiIndex,
): 'exalted' | 'own' | 'debilitated' | 'neutral' {
  switch (body) {
    case 'Sun':
      if (sign === 0) return 'exalted';
      if (sign === 6) return 'debilitated';
      if (sign === 4) return 'own';
      return 'neutral';
    case 'Moon':
      if (sign === 1) return 'exalted';
      if (sign === 7) return 'debilitated';
      if (sign === 3) return 'own';
      return 'neutral';
    case 'Mars':
      if (sign === 9) return 'exalted';
      if (sign === 3) return 'debilitated';
      if (sign === 0 || sign === 7) return 'own';
      return 'neutral';
    case 'Mercury':
      if (sign === 5) return 'exalted';
      if (sign === 11) return 'debilitated';
      if (sign === 2) return 'own';
      return 'neutral';
    case 'Jupiter':
      if (sign === 3) return 'exalted';
      if (sign === 9) return 'debilitated';
      if (sign === 8 || sign === 11) return 'own';
      return 'neutral';
    case 'Venus':
      if (sign === 11) return 'exalted';
      if (sign === 5) return 'debilitated';
      if (sign === 1 || sign === 6) return 'own';
      return 'neutral';
    case 'Saturn':
      if (sign === 6) return 'exalted';
      if (sign === 0) return 'debilitated';
      if (sign === 9 || sign === 10) return 'own';
      return 'neutral';
    case 'Rahu':
    case 'Ketu':
      return 'neutral';
  }
}

export type SevenGraha = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn';

export const SEVEN_GRAHAS: readonly SevenGraha[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
] as const;

export type PanchadhaRelation = 'great_friend' | 'friend' | 'neutral' | 'enemy' | 'great_enemy';

const NATURAL_FRIENDS: Record<SevenGraha, readonly SevenGraha[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
};

const NATURAL_ENEMIES: Record<SevenGraha, readonly SevenGraha[]> = {
  Sun: ['Venus', 'Saturn'],
  Moon: [],
  Mars: ['Mercury'],
  Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'],
  Venus: ['Sun', 'Moon'],
  Saturn: ['Sun', 'Moon', 'Mars'],
};

export function getNaturalRelation(from: SevenGraha, to: SevenGraha): -1 | 0 | 1 {
  if (from === to) return 0;
  if (NATURAL_FRIENDS[from].includes(to)) return 1;
  if (NATURAL_ENEMIES[from].includes(to)) return -1;
  return 0;
}

/**
 * Панчадха-майтри (5-кратные отношения по БПХШ):
 * естественное (Найсаргика) + временное (Таткалика: дома 2,3,4,10,11,12 = друг).
 */
export function computePanchadhaMaitri(
  signs: Record<SevenGraha, RashiIndex>,
): Record<SevenGraha, Record<SevenGraha, PanchadhaRelation>> {
  const result = {} as Record<SevenGraha, Record<SevenGraha, PanchadhaRelation>>;
  const tempFriendHouses = new Set([2, 3, 4, 10, 11, 12]);

  for (const from of SEVEN_GRAHAS) {
    result[from] = {} as Record<SevenGraha, PanchadhaRelation>;
    for (const to of SEVEN_GRAHAS) {
      if (from === to) {
        result[from][to] = 'neutral';
        continue;
      }
      const nat = getNaturalRelation(from, to);
      const houseDiff = ((signs[to] - signs[from] + 12) % 12) + 1;
      const temp: -1 | 1 = tempFriendHouses.has(houseDiff) ? 1 : -1;
      const score = nat + temp;
      result[from][to] =
        score >= 2
          ? 'great_friend'
          : score === 1
            ? 'friend'
            : score === 0
              ? 'neutral'
              : score === -1
                ? 'enemy'
                : 'great_enemy';
    }
  }
  return result;
}

export interface FunctionalNature {
  readonly lagnaSign: RashiIndex;
  readonly yogakarakas: readonly SevenGraha[];
  readonly marakas: readonly SevenGraha[];
  readonly badhakaHouse: 7 | 9 | 11;
  readonly badhakesha: SevenGraha;
  readonly ruledHouses: Record<SevenGraha, readonly number[]>;
}

/**
 * Функциональная природа грах для данной Лагны (Йогакарака, Марака, Бадхакеша).
 */
export function computeFunctionalNature(lagnaSign: RashiIndex): FunctionalNature {
  const ruledHouses: Record<SevenGraha, number[]> = {
    Sun: [],
    Moon: [],
    Mars: [],
    Mercury: [],
    Jupiter: [],
    Venus: [],
    Saturn: [],
  };

  for (let house = 1; house <= 12; house++) {
    const signIndex = ((lagnaSign + house - 1) % 12) as RashiIndex;
    const lord = RASHIS[signIndex]!.lord as SevenGraha;
    ruledHouses[lord].push(house);
  }

  const kendras = new Set([4, 7, 10]);
  const trikonas = new Set([5, 9]);
  const yogakarakas: SevenGraha[] = [];
  for (const graha of SEVEN_GRAHAS) {
    const houses = ruledHouses[graha];
    const hasKendra = houses.some((h) => kendras.has(h));
    const hasTrikona = houses.some((h) => trikonas.has(h));
    if (hasKendra && hasTrikona) {
      yogakarakas.push(graha);
    }
  }

  const marakaSet = new Set<SevenGraha>([
    RASHIS[((lagnaSign + 1) % 12) as RashiIndex]!.lord as SevenGraha, // 2nd lord
    RASHIS[((lagnaSign + 6) % 12) as RashiIndex]!.lord as SevenGraha, // 7th lord
  ]);

  const modality = RASHIS[lagnaSign]!.modality;
  const badhakaHouse: 7 | 9 | 11 = modality === 'movable' ? 11 : modality === 'fixed' ? 9 : 7;
  const badhakesha = RASHIS[((lagnaSign + badhakaHouse - 1) % 12) as RashiIndex]!
    .lord as SevenGraha;

  return {
    lagnaSign,
    yogakarakas,
    marakas: Array.from(marakaSet),
    badhakaHouse,
    badhakesha,
    ruledHouses,
  };
}

export interface GrahaYuddha {
  readonly winner: SevenGraha;
  readonly loser: SevenGraha;
  readonly separationDeg: number;
  readonly latitudeDiffDeg: number;
}

const WAR_ELIGIBLE: readonly SevenGraha[] = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

/**
 * Планетная война (Граха-юддха): 5 тара-грах в пределах < 1° по долготе.
 * Победитель определяется по большей северной эклиптической широте.
 */
export function detectGrahaYuddha(
  positions: readonly { body: CelestialBody; longitude: number; latitude: number }[],
): GrahaYuddha[] {
  const candidates = positions.filter(
    (p): p is { body: SevenGraha; longitude: number; latitude: number } =>
      (WAR_ELIGIBLE as readonly string[]).includes(p.body),
  );
  const wars: GrahaYuddha[] = [];

  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i]!;
      const b = candidates[j]!;
      const sep = angularDistance(a.longitude, b.longitude);
      if (sep < 1.0) {
        const aWins = a.latitude >= b.latitude;
        wars.push({
          winner: aWins ? a.body : b.body,
          loser: aWins ? b.body : a.body,
          separationDeg: sep,
          latitudeDiffDeg: Math.abs(a.latitude - b.latitude),
        });
      }
    }
  }
  return wars;
}

// A pada and a navamsha span the same 3°20′. Snap floating-point noise
// at exact boundaries, before partitioning the ecliptic in either system.
export function nakshatraQuarters(longitude: number): number {
  const q = (normalizeLongitude(longitude) * 3) / 10;
  const nearest = Math.round(q);
  return nearest < 108 && Math.abs(nearest - q) < 1e-12 ? nearest : Math.min(q, 108 - 1e-13);
}

export const CHARA_KARAKAS = ['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK'] as const;
export const CHARA_KARAKAS_8 = ['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK'] as const;
export type CharaKaraka = (typeof CHARA_KARAKAS_8)[number];

type CharaPositions = Record<SevenGraha, { readonly degreeInSign: number }>;
type CharaRoles = Partial<Record<CelestialBody, CharaKaraka>>;

export function charaKarakas(grahas: CharaPositions, scheme?: 7): CharaRoles;
export function charaKarakas(
  grahas: CharaPositions & { readonly Rahu: { readonly degreeInSign: number } },
  scheme: 7 | 8,
): CharaRoles;
/**
 * BPHS 32.1–6,13–15. In the eight-karaka system measure Rahu from the
 * end of the sign. Never resolve a perfect tie by arbitrary array order.
 */
export function charaKarakas(
  grahas: CharaPositions & { readonly Rahu?: { readonly degreeInSign: number } },
  scheme: 7 | 8 = 7,
): CharaRoles {
  const ranked: { body: CelestialBody; score: number }[] = SEVEN_GRAHAS.map((body) => ({
    body,
    score: grahas[body].degreeInSign,
  }));
  if (scheme === 8) {
    if (!grahas.Rahu) throw new Error('Rahu is required for the eight-karaka scheme');
    ranked.push({ body: 'Rahu', score: 30 - grahas.Rahu.degreeInSign });
  }
  ranked.sort((a, b) => b.score - a.score);
  const roles = scheme === 8 ? CHARA_KARAKAS_8 : CHARA_KARAKAS;
  const result: CharaRoles = {};
  ranked.forEach(({ body, score }, i) => {
    // Subtraction for Rahu can introduce round-off even when the scores are equal.
    if (!ranked.some((other) => other.body !== body && Math.abs(other.score - score) < 1e-12)) {
      result[body] = roles[i]!;
    }
  });
  return result;
}
