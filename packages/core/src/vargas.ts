import { ALL_GRAHAS, type CelestialBody, type VargaVariants } from '@jyotish/ephemeris-interface';
import {
  nakshatraQuarters,
  getDegreeInSign,
  getRashiIndex,
  normalizeLongitude,
  type RashiIndex,
} from './zodiac.ts';

export type VargaId =
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'D7'
  | 'D9'
  | 'D10'
  | 'D12'
  | 'D16'
  | 'D20'
  | 'D24'
  | 'D27'
  | 'D30'
  | 'D40'
  | 'D45'
  | 'D60';

export interface VargaMeta {
  readonly id: VargaId;
  readonly division: number;
  readonly en: string;
  readonly ru: string;
  readonly sanskrit: string;
  readonly devanagari: string;
  readonly domainRu: string;
  readonly domainEn: string;
}

export const SHODASHAVARGAS: readonly VargaMeta[] = [
  {
    id: 'D1',
    division: 1,
    en: 'Rashi',
    ru: 'Раши (Натал)',
    sanskrit: 'Rāśi',
    devanagari: 'राशि',
    domainRu: 'Общая судьба, тело, личность',
    domainEn: 'Overall life, body, self',
  },
  {
    id: 'D2',
    division: 2,
    en: 'Hora',
    ru: 'Хора',
    sanskrit: 'Horā',
    devanagari: 'होरा',
    domainRu: 'Богатство и ресурсы',
    domainEn: 'Wealth & resources',
  },
  {
    id: 'D3',
    division: 3,
    en: 'Drekkana',
    ru: 'Дреккана',
    sanskrit: 'Drekkāṇa',
    devanagari: 'द्रेक्काण',
    domainRu: 'Братья/сёстры, смелость, усилия',
    domainEn: 'Siblings, courage, initiative',
  },
  {
    id: 'D4',
    division: 4,
    en: 'Chaturthamsha',
    ru: 'Чатуртхамша',
    sanskrit: 'Caturthāṁśa',
    devanagari: 'चतुर्थांश',
    domainRu: 'Недвижимость, дом, удача',
    domainEn: 'Property, home, fortune',
  },
  {
    id: 'D7',
    division: 7,
    en: 'Saptamsha',
    ru: 'Саптамша',
    sanskrit: 'Saptāṁśa',
    devanagari: 'सप्तांश',
    domainRu: 'Дети и творческое продолжение',
    domainEn: 'Children & progeny',
  },
  {
    id: 'D9',
    division: 9,
    en: 'Navamsha',
    ru: 'Навамша',
    sanskrit: 'Navāṁśa',
    devanagari: 'नवांश',
    domainRu: 'Брак, дхарма, внутренняя сила',
    domainEn: 'Marriage, dharma, inner strength',
  },
  {
    id: 'D10',
    division: 10,
    en: 'Dashamsha',
    ru: 'Дашамша',
    sanskrit: 'Daśāṁśa',
    devanagari: 'दशांश',
    domainRu: 'Карьера, статус, профессия',
    domainEn: 'Career, status, achievement',
  },
  {
    id: 'D12',
    division: 12,
    en: 'Dwadashamsha',
    ru: 'Двадашамша',
    sanskrit: 'Dvādaśāṁśa',
    devanagari: 'द्वादशांश',
    domainRu: 'Родители и родовая линия',
    domainEn: 'Parents & ancestry',
  },
  {
    id: 'D16',
    division: 16,
    en: 'Shodashamsha',
    ru: 'Шодашамша',
    sanskrit: 'Ṣoḍaśāṁśa',
    devanagari: 'षोडशांश',
    domainRu: 'Транспорт, комфорт, счастье',
    domainEn: 'Vehicles, comforts, happiness',
  },
  {
    id: 'D20',
    division: 20,
    en: 'Vimshamsha',
    ru: 'Вимшамша',
    sanskrit: 'Viṁśāṁśa',
    devanagari: 'विंशांश',
    domainRu: 'Духовная практика и упасана',
    domainEn: 'Spiritual practice & devotion',
  },
  {
    id: 'D24',
    division: 24,
    en: 'Siddhamsha',
    ru: 'Сиддхамша',
    sanskrit: 'Caturviṁśāṁśa',
    devanagari: 'चतुर्विंशांश',
    domainRu: 'Образование, знания, учёность',
    domainEn: 'Education, learning, scholarship',
  },
  {
    id: 'D27',
    division: 27,
    en: 'Bhamsha',
    ru: 'Бхамша',
    sanskrit: 'Saptaviṁśāṁśa',
    devanagari: 'सप्तविंशांश',
    domainRu: 'Физическая сила и уязвимости',
    domainEn: 'Physical strength & vulnerabilities',
  },
  {
    id: 'D30',
    division: 30,
    en: 'Trimshamsha',
    ru: 'Тримшамша',
    sanskrit: 'Triṁśāṁśa',
    devanagari: 'त्रिंशांश',
    domainRu: 'Испытания и скрытые слабости',
    domainEn: 'Adversities & hidden challenges',
  },
  {
    id: 'D40',
    division: 40,
    en: 'Khavedamsha',
    ru: 'Кхаведамша',
    sanskrit: 'Khavedāṁśa',
    devanagari: 'खवेदांश',
    domainRu: 'Материнская линия, тонкая удача',
    domainEn: 'Maternal lineage, auspiciousness',
  },
  {
    id: 'D45',
    division: 45,
    en: 'Akshavedamsha',
    ru: 'Акшаведамша',
    sanskrit: 'Akṣavedāṁśa',
    devanagari: 'अक्षवेदांश',
    domainRu: 'Отцовская линия, характер',
    domainEn: 'Paternal lineage, character',
  },
  {
    id: 'D60',
    division: 60,
    en: 'Shashtiamsha',
    ru: 'Шаштиамша',
    sanskrit: 'Ṣaṣṭyāṁśa',
    devanagari: 'षष्ट्यंश',
    domainRu: 'Прошлая карма, ректификация',
    domainEn: 'Past karma, fine rectification',
  },
] as const;

const DEFAULT_VARGA_VARIANTS: VargaVariants = {
  D2: 'parashara',
  D3: 'parashara',
  D24: 'parashara_direct',
  D30: 'parashara',
};

function mod12(n: number): RashiIndex {
  return (((n % 12) + 12) % 12) as RashiIndex;
}

/**
 * Kashinatha Hora (P.V.R. Narasimha Rao / SJC): [dayStrongSign (divabali), nightStrongSign (ratribali)].
 * Day-strong signs: Leo(4), Virgo(5), Libra(6), Scorpio(7), Aquarius(10), Pisces(11).
 * Night-strong signs: Aries(0), Taurus(1), Gemini(2), Cancer(3), Sagittarius(8), Capricorn(9).
 */
const KASHINATHA_D2_BY_SIGN: readonly [RashiIndex, RashiIndex][] = [
  [7, 0], // Aries -> Scorpio (day) / Aries (night)
  [6, 1], // Taurus -> Libra (day) / Taurus (night)
  [5, 2], // Gemini -> Virgo (day) / Gemini (night)
  [4, 3], // Cancer -> Leo (day) / Cancer (night)
  [4, 3], // Leo -> Leo (day) / Cancer (night)
  [5, 2], // Virgo -> Virgo (day) / Gemini (night)
  [6, 1], // Libra -> Libra (day) / Taurus (night)
  [7, 0], // Scorpio -> Scorpio (day) / Aries (night)
  [11, 8], // Sagittarius -> Pisces (day) / Sagittarius (night)
  [10, 9], // Capricorn -> Aquarius (day) / Capricorn (night)
  [10, 9], // Aquarius -> Aquarius (day) / Capricorn (night)
  [11, 8], // Pisces -> Pisces (day) / Sagittarius (night)
];

export function calcVargaSign(
  longitude: number,
  varga: VargaId,
  variants: VargaVariants = DEFAULT_VARGA_VARIANTS,
): RashiIndex {
  const lon = normalizeLongitude(longitude);
  const sign = getRashiIndex(lon);
  const deg = getDegreeInSign(lon);
  // 1-based Aries (index 0) is ODD; Taurus (index 1) is EVEN
  const isOdd = sign % 2 === 0;

  switch (varga) {
    case 'D1':
      return sign;

    case 'D2': {
      const part = deg < 15 ? 0 : 1;
      if (variants.D2 === 'kashinatha') {
        const pair = KASHINATHA_D2_BY_SIGN[sign]!;
        return isOdd ? pair[part]! : pair[1 - part]!;
      }
      if (variants.D2 === 'somanatha') {
        // Somanatha Hora: odd signs forward from Aries (0,1; 2,3; ...), even signs backward from Pisces (11,10; 9,8; ...)
        const seq = Math.floor(sign / 2) * 2 + part;
        return isOdd ? mod12(seq) : mod12(11 - seq);
      }
      if (variants.D2 === 'parivritti') {
        return mod12(sign * 2 + part);
      }
      // Classic Parashara (BPHS): Leo (4) & Cancer (3)
      if (isOdd) return part === 0 ? 4 : 3;
      return part === 0 ? 3 : 4;
    }

    case 'D3': {
      const part = Math.min(2, Math.floor(deg / 10));
      if (variants.D3 === 'jagannatha') {
        const start = sign % 3 === 0 ? sign : sign % 3 === 1 ? mod12(sign + 8) : mod12(sign + 4);
        return mod12(start + part * 4);
      }
      if (variants.D3 === 'somanatha') {
        // Somanatha Drekkana: odd signs forward from Aries (0,1,2; 3,4,5; ...), even signs backward from Pisces (11,10,9; 8,7,6; ...)
        const seq = Math.floor(sign / 2) * 3 + part;
        return isOdd ? mod12(seq) : mod12(11 - seq);
      }
      // Classic Parashara: 1st / 5th / 9th from sign
      return mod12(sign + part * 4);
    }

    case 'D4': {
      const part = Math.min(3, Math.floor(deg / 7.5));
      return mod12(sign + part * 3);
    }

    case 'D7': {
      const part = Math.min(6, Math.floor((deg * 7) / 30));
      return isOdd ? mod12(sign + part) : mod12(sign + 6 + part);
    }

    case 'D9': {
      return mod12(Math.floor(nakshatraQuarters(lon)));
    }

    case 'D10': {
      const part = Math.min(9, Math.floor(deg / 3));
      return isOdd ? mod12(sign + part) : mod12(sign + 8 + part);
    }

    case 'D12': {
      const part = Math.min(11, Math.floor(deg / 2.5));
      return mod12(sign + part);
    }

    case 'D16': {
      const part = Math.min(15, Math.floor((deg * 16) / 30));
      const start = (sign % 3) * 4;
      return mod12(start + part);
    }

    case 'D20': {
      const part = Math.min(19, Math.floor(deg / 1.5));
      const starts = [0, 8, 4] as const;
      return mod12(starts[sign % 3]! + part);
    }

    case 'D24': {
      const part = Math.min(23, Math.floor(deg / 1.25));
      if (isOdd) return mod12(4 + part);
      if (variants.D24 === 'even_reverse') return mod12(3 - part);
      return mod12(3 + part);
    }

    case 'D27': {
      const part = Math.min(26, Math.floor((deg * 27) / 30));
      const start = (sign % 4) * 3;
      return mod12(start + part);
    }

    case 'D30': {
      if (variants.D30 === 'parivritti') {
        const part = Math.min(29, Math.floor(deg));
        return mod12(sign * 30 + part);
      }
      if (isOdd) {
        if (deg < 5) return 0;
        if (deg < 10) return 10;
        if (deg < 18) return 8;
        if (deg < 25) return 2;
        return 6;
      }
      if (deg < 5) return 1;
      if (deg < 12) return 5;
      if (deg < 20) return 11;
      if (deg < 25) return 9;
      return 7;
    }

    case 'D40': {
      const part = Math.min(39, Math.floor(deg / 0.75));
      return isOdd ? mod12(part) : mod12(6 + part);
    }

    case 'D45': {
      const part = Math.min(44, Math.floor((deg * 45) / 30));
      const start = (sign % 3) * 4;
      return mod12(start + part);
    }

    case 'D60': {
      const part = Math.min(59, Math.floor(deg * 2));
      return mod12(sign + part);
    }
  }
}

export interface VargaPlacement {
  readonly signIndex: RashiIndex;
  readonly house: number; // 1..12 from varga Lagna
}

export interface VargaChart {
  readonly id: VargaId;
  readonly lagnaSign: RashiIndex;
  readonly grahas: Record<CelestialBody, VargaPlacement>;
  readonly gulikaSign?: RashiIndex;
  readonly mandiSign?: RashiIndex;
}

export function buildVargaChart(
  varga: VargaId,
  lagnaLon: number,
  grahaLongitudes: Record<CelestialBody, number>,
  variants: VargaVariants = DEFAULT_VARGA_VARIANTS,
  upagrahas?: { gulikaLon?: number | null; mandiLon?: number | null },
): VargaChart {
  const lagnaSign = calcVargaSign(lagnaLon, varga, variants);
  const grahas = {} as Record<CelestialBody, VargaPlacement>;

  for (const body of ALL_GRAHAS) {
    const signIndex = calcVargaSign(grahaLongitudes[body], varga, variants);
    const house = ((signIndex - lagnaSign + 12) % 12) + 1;
    grahas[body] = { signIndex, house };
  }

  const gulikaSign =
    upagrahas?.gulikaLon !== undefined && upagrahas.gulikaLon !== null
      ? calcVargaSign(upagrahas.gulikaLon, varga, variants)
      : undefined;
  const mandiSign =
    upagrahas?.mandiLon !== undefined && upagrahas.mandiLon !== null
      ? calcVargaSign(upagrahas.mandiLon, varga, variants)
      : undefined;

  return {
    id: varga,
    lagnaSign,
    grahas,
    ...(gulikaSign !== undefined ? { gulikaSign } : {}),
    ...(mandiSign !== undefined ? { mandiSign } : {}),
  };
}

export function buildAllShodashavargas(
  lagnaLon: number,
  grahaLongitudes: Record<CelestialBody, number>,
  variants: VargaVariants = DEFAULT_VARGA_VARIANTS,
  upagrahas?: { gulikaLon?: number | null; mandiLon?: number | null },
): Record<VargaId, VargaChart> {
  const result = {} as Record<VargaId, VargaChart>;
  for (const meta of SHODASHAVARGAS) {
    result[meta.id] = buildVargaChart(meta.id, lagnaLon, grahaLongitudes, variants, upagrahas);
  }
  return result;
}
