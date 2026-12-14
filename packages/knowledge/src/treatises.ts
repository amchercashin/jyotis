import { BUNDLED_CHAPTERS } from './routing.ts';
import type { KnowledgeLocale, SourceRef, TreatiseId, TreatiseMeta } from './types.ts';

export const TREATISES: Record<TreatiseId, TreatiseMeta> = {
  bphs: {
    id: 'bphs',
    shortName: { ru: 'БПХШ', en: 'BPHS' },
    fullName: {
      ru: 'Брихат Парашара Хора Шастра',
      en: 'Brihat Parashara Hora Shastra',
    },
    sanskrit: {
      ru: 'Брихат Парашара Хора Шастра',
      en: 'Brihat Parashara Hora Shastra',
      iast: 'Bṛhat Parāśara Horā Śāstra',
      devanagari: 'बृहत् पाराशर होरा शास्त्र',
    },
    author: { ru: 'Махариши Парашара', en: 'Maharishi Parashara' },
    era: { ru: 'Классический канон джйотиш', en: 'Foundational Jyotish Canon' },
    edition: 'R. Santhanam (1984)',
    description: {
      ru: 'Главный энциклопедический трактат парашари-джйотиш: природа грах и знаков, 16 варг, достоинства, Панчадха-майтри, Вимшоттари-даша, классические йоги и силы.',
      en: 'The primary encyclopedic treatise of Parashari Jyotish covering grahas, rashis, 16 vargas, dignities, Panchadha Maitri, Vimshottari Dasha, classical yogas, and strengths.',
    },
  },
  phaladeepika: {
    id: 'phaladeepika',
    shortName: { ru: 'Пхаладипика', en: 'Phaladeepika' },
    fullName: { ru: 'Пхаладипика', en: 'Phaladeepika' },
    sanskrit: {
      ru: 'Пхаладипика',
      en: 'Phaladeepika',
      iast: 'Phaladīpikā',
      devanagari: 'फलदीपिका',
    },
    author: { ru: 'Мантрешвара', en: 'Mantreshwara' },
    era: { ru: 'XIII–XVI вв.', en: '13th–16th century CE' },
    edition: 'G.S. Kapoor / Gopesh Kumar Ojha',
    description: {
      ru: 'Один из самых ясных практических учебников классического джйотиш: подробные критерии Махапуруша-, Чандра- и Ничабханга-йог, Варготтама, ретроградность и трактовка домов.',
      en: 'One of the clearest practical classical textbooks of Jyotish, detailing Mahapurusha, Chandra, and Neecha Bhanga yogas, Vargottama, retrogradation, and house results.',
    },
  },
  saravali: {
    id: 'saravali',
    shortName: { ru: 'Саравали', en: 'Saravali' },
    fullName: { ru: 'Саравали', en: 'Saravali' },
    sanskrit: {
      ru: 'Саравали',
      en: 'Saravali',
      iast: 'Sārāvalī',
      devanagari: 'सारावली',
    },
    author: { ru: 'Кальяна Варма', en: 'Kalyana Varma' },
    era: { ru: 'IX–X вв.', en: '9th–10th century CE' },
    edition: 'R. Santhanam (1983)',
    description: {
      ru: 'Классический свод правил по соединениям планет (юти), Чандра-йогам, силе грах и тонкостям трактовки натальной карты.',
      en: 'Classical compendium on planetary conjunctions (yuti), lunar yogas, planetary strengths, and natal interpretation.',
    },
  },
  brihat_jataka: {
    id: 'brihat_jataka',
    shortName: { ru: 'Брихат Джатака', en: 'Brihat Jataka' },
    fullName: { ru: 'Брихат Джатака', en: 'Brihat Jataka' },
    sanskrit: {
      ru: 'Брихат Джатака',
      en: 'Brihat Jataka',
      iast: 'Bṛhat Jātaka',
      devanagari: 'बृहत् जातक',
    },
    author: { ru: 'Варахамихира', en: 'Varahamihira' },
    era: { ru: 'VI в.', en: '6th century CE' },
    edition: 'P.S. Sastri / V. Subrahmanya Sastri',
    description: {
      ru: 'Лаконичный авторитетный трактат по натальной астрологии, задавший стандарты описания знаков, достоинств, дреккан и набхаша-/чандра-йог.',
      en: 'Concise authoritative treatise on natal horoscopy establishing standards for rashis, dignities, drekkanas, and classical yogas.',
    },
  },
  surya_siddhanta: {
    id: 'surya_siddhanta',
    shortName: { ru: 'Сурья-Сиддханта', en: 'Surya Siddhanta' },
    fullName: { ru: 'Сурья-Сиддханта', en: 'Surya Siddhanta' },
    sanskrit: {
      ru: 'Сурья-Сиддханта',
      en: 'Surya Siddhanta',
      iast: 'Sūrya Siddhānta',
      devanagari: 'सूर्य सिद्धान्त',
    },
    author: { ru: 'Астрономический канон', en: 'Classical Astronomical Canon' },
    era: { ru: 'IV–V вв. (ред.)', en: '4th–5th century CE (redaction)' },
    edition: 'E. Burgess / P. Gangooly',
    description: {
      ru: 'Базовый трактат ведической астрономии: орбисы сожжения (Аста), правила планетной войны (Граха-юддха), вычисление восходов и Панчанги.',
      en: 'Foundational treatise of Vedic astronomy defining combustion orbs (Asta), planetary war (Graha Yuddha), sunrise geometry, and Panchanga elements.',
    },
  },
  jaimini_sutras: {
    id: 'jaimini_sutras',
    shortName: { ru: 'Джаймини-сутры', en: 'Jaimini Sutras' },
    fullName: { ru: 'Упадеша-сутры Джаймини', en: 'Upadesha Sutras of Jaimini' },
    sanskrit: {
      ru: 'Джаймини-сутры',
      en: 'Jaimini Sutras',
      iast: 'Jaimini Upadeśa Sūtra',
      devanagari: 'जैमिनि उपदेश सूत्र',
    },
    author: { ru: 'Махариши Джаймини', en: 'Maharishi Jaimini' },
    era: { ru: 'Классический канон', en: 'Classical Canon' },
    edition: 'Sanjay Rath / P.S. Sastri',
    description: {
      ru: 'Система знаковых аспектов (Раши-дришти), Чара-карак, Арудха-пад, Каракамши и знаковых даш (Чара-даша).',
      en: 'System of sign aspects (Rashi Drishti), Chara Karakas, Arudha Padas, Karakamsa, and sign-based dashas.',
    },
  },
  muhurta_chintamani: {
    id: 'muhurta_chintamani',
    shortName: { ru: 'Мухурта Чинтамани', en: 'Muhurta Chintamani' },
    fullName: { ru: 'Мухурта Чинтамани', en: 'Muhurta Chintamani' },
    sanskrit: {
      ru: 'Мухурта Чинтамани',
      en: 'Muhurta Chintamani',
      iast: 'Muhūrta Cintāmaṇi',
      devanagari: 'मुहूर्त चिन्तामणि',
    },
    author: { ru: 'Рама Дайвагья', en: 'Rama Daivajna' },
    era: { ru: 'XVII в.', en: '17th century CE' },
    edition: 'G.C. Sharma',
    description: {
      ru: 'Классический свод правил элективной астрологии, Панчанги (Титхи, Вара, Накшатра, Йога, Карана) и календарного ритма.',
      en: 'Classical reference on electional astrology, Panchanga (Tithi, Vara, Nakshatra, Yoga, Karana), and auspicious timing.',
    },
  },
};

export const TREATISE_LIST: readonly TreatiseMeta[] = Object.values(TREATISES);

export function formatSourceRef(ref: SourceRef, locale: KnowledgeLocale): string {
  const tr = TREATISES[ref.treatiseId];
  const parts: string[] = [tr.shortName[locale]];
  if (ref.chapter !== undefined) {
    parts.push(locale === 'ru' ? `гл. ${ref.chapter}` : `Ch. ${ref.chapter}`);
  }
  if (ref.verses) {
    parts.push(locale === 'ru' ? `шл. ${ref.verses}` : `v. ${ref.verses}`);
  }
  if (!ref.edition) {
    if (BUNDLED_CHAPTERS[ref.treatiseId]) {
      parts.push(locale === 'ru' ? 'не сверено' : 'unverified');
    }
  } else if (ref.contextOnly) {
    parts.push(locale === 'ru' ? 'контекст' : 'context');
  }
  return parts.join(', ');
}

export const RASHTRIYA_PANCHANG = {
  url: 'https://packolkata.imd.gov.in/panchang/en/explanation',
  title: {
    ru: 'Национальный календарь Индии · расчёт пяти элементов панчанги',
    en: 'Rashtriya Panchang · how the five elements are calculated',
  },
} as const;
