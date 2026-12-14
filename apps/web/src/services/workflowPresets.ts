import type { ChartLayers } from '../components/VedicChartSvg.tsx';
import type { CenterTab, ChartSlotsTuple } from '../utils/chartHelpers.ts';
import type { TableView } from './uiPrefs.ts';

export type DashaSystemId = 'vimshottari' | 'yogini' | 'chara';

export type WorkflowPresetId =
  | 'simple'
  | 'reading'
  | 'strength'
  | 'forecast'
  | 'jaimini'
  | 'relationships'
  | 'career'
  | 'rectification';

export interface WorkflowPreset {
  readonly id: WorkflowPresetId;
  readonly labelRu: string;
  readonly labelEn: string;
  readonly shortRu: string;
  readonly shortEn: string;
  readonly descRu: string;
  readonly descEn: string;
  readonly experienceMode: 'simple' | 'astrologer';
  readonly slots?: ChartSlotsTuple;
  readonly layersPatch?: Partial<ChartLayers>;
  readonly centerTab?: CenterTab;
  readonly tableView?: TableView;
  readonly dashaSystem?: DashaSystemId;
  readonly focusHouse?: number;
}

export const WORKFLOW_PRESETS: readonly WorkflowPreset[] = [
  {
    id: 'simple',
    labelRu: 'Для себя (Простой режим)',
    labelEn: 'Personal (Simple mode)',
    shortRu: 'Простой',
    shortEn: 'Simple',
    descRu: 'Одна карта D-1, ключевые опоры, текущий период и день для вас без сложного жаргона',
    descEn: 'Single D-1 chart, core strengths, active period and personal day without jargon',
    experienceMode: 'simple',
  },
  {
    id: 'reading',
    labelRu: 'Базовый разбор карты',
    labelEn: 'Core Natal Reading',
    shortRu: 'Разбор',
    shortEn: 'Reading',
    descRu: 'D-1, D-9, Чандра и D-10 · чистые слои и таблица положений',
    descEn: 'D-1, D-9, Chandra & D-10 · clean layers and positions table',
    experienceMode: 'astrologer',
    slots: ['D1', 'D9', 'CHANDRA', 'D10'],
    layersPatch: {
      transits: false,
      charaKarakas: false,
      arudhas: false,
      rashiDrishti: false,
      ashtakavargaSav: false,
    },
    centerTab: 'table',
    tableView: 'positions',
  },
  {
    id: 'strength',
    labelRu: 'Сила карты (Шадбала и SAV)',
    labelEn: 'Chart Strength (Shadbala & SAV)',
    shortRu: 'Сила',
    shortEn: 'Strength',
    descRu: 'Баллы SAV на карте + 6 сил Шадбалы, Бхавабала домов и Ишта/Кашта',
    descEn: 'SAV scores on chart + 6-fold Shadbala, Bhavabala & Ishta/Kashta',
    experienceMode: 'astrologer',
    slots: ['D1', 'D9', 'CHANDRA', 'D10'],
    layersPatch: {
      ashtakavargaSav: true,
      transits: false,
      rashiDrishti: false,
    },
    centerTab: 'table',
    tableView: 'shadbala',
  },
  {
    id: 'forecast',
    labelRu: 'Прогноз: Даши, Саде-Сати, Гочара',
    labelEn: 'Forecast: Dashas, Sade Sati, Transits',
    shortRu: 'Прогноз',
    shortEn: 'Forecast',
    descRu: 'Транзиты и SAV поверх D-1 · Вимшоттари / Йогини / Какшья / Ведха',
    descEn: 'Transits & SAV on D-1 · Vimshottari / Yogini / Kakshya / Vedha',
    experienceMode: 'astrologer',
    slots: ['D1', 'D9', 'CHANDRA', 'D10'],
    layersPatch: {
      transits: true,
      ashtakavargaSav: true,
      rashiDrishti: false,
    },
    centerTab: 'dasha',
    dashaSystem: 'vimshottari',
  },
  {
    id: 'jaimini',
    labelRu: 'Джаймини: Арудхи, Караки, Чара-даша',
    labelEn: 'Jaimini: Arudhas, Karakas, Chara Dasha',
    shortRu: 'Джаймини',
    shortEn: 'Jaimini',
    descRu: 'Чара-караки, Арудхи AL/UL, знаковые аспекты Раши-дришти и Чара-даша К.Н. Рао',
    descEn: 'Chara Karakas, Arudhas AL/UL, Rashi Drishti & K.N. Rao Chara Dasha',
    experienceMode: 'astrologer',
    slots: ['D1', 'D9', 'CHANDRA', 'D10'],
    layersPatch: {
      charaKarakas: true,
      arudhas: true,
      rashiDrishti: true,
      transits: false,
    },
    centerTab: 'dasha',
    dashaSystem: 'chara',
  },
  {
    id: 'relationships',
    labelRu: 'Отношения и брак (D-9 · 7-й дом · UL)',
    labelEn: 'Relationships & Marriage (D-9 · 7th · UL)',
    shortRu: 'Брак',
    shortEn: 'Marriage',
    descRu: 'D-1 с Упападой (UL), Навамша D-9, Луна, D-7 · разбор 7-го дома',
    descEn: 'D-1 with Upapada (UL), Navamsha D-9, Moon, D-7 · 7th house focus',
    experienceMode: 'astrologer',
    slots: ['D1', 'D9', 'CHANDRA', 'D7'],
    layersPatch: {
      arudhas: true,
      charaKarakas: true,
      transits: false,
      rashiDrishti: false,
    },
    centerTab: 'table',
    tableView: 'houses',
    focusHouse: 7,
  },
  {
    id: 'career',
    labelRu: 'Карьера и финансы (D-10 · D-2 · 10-й дом)',
    labelEn: 'Career & Wealth (D-10 · D-2 · 10th house)',
    shortRu: 'Карьера',
    shortEn: 'Career',
    descRu: 'D-1, Дашамша D-10, Хора D-2 и Навамша D-9 · разбор 10-го дома',
    descEn: 'D-1, Dashamsha D-10, Hora D-2 & Navamsha D-9 · 10th house focus',
    experienceMode: 'astrologer',
    slots: ['D1', 'D10', 'D2', 'D9'],
    layersPatch: {
      arudhas: true,
      transits: false,
      rashiDrishti: false,
    },
    centerTab: 'table',
    tableView: 'houses',
    focusHouse: 10,
  },
  {
    id: 'rectification',
    labelRu: 'Проверка времени (Ректификация)',
    labelEn: 'Birth-Time Check (Rectification)',
    shortRu: 'Время',
    shortEn: 'Rectify',
    descRu: 'Чувствительные варги D-1, D-9, D-10, D-60 + матрица границ и сдвиг времени',
    descEn: 'Time-sensitive D-1, D-9, D-10, D-60 + boundary matrix & time shift',
    experienceMode: 'astrologer',
    slots: ['D1', 'D9', 'D10', 'D60'],
    layersPatch: {
      transits: false,
      rashiDrishti: false,
    },
    centerTab: 'table',
    tableView: 'vargas',
  },
];
