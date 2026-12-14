import {
  SEVEN_GRAHAS,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
  type SevenGraha,
} from '@jyotish/core';
import { getKnowledgeEntry } from '@jyotish/knowledge';
import {
  getGrahaLabels,
  houseOffset,
  rashiLabel as formatRashiLabel,
  uniqueHouses,
  uniqueSigns,
  type RulesTerminology,
} from '../aspects.ts';
import type { DetectedYoga, YogaModifier } from '../types.ts';

const KENDRAS = new Set([1, 4, 7, 10]);
const DUSTHANAS = new Set([6, 8, 12]);
const CHANDRA_FLANK_GRAHAS: readonly SevenGraha[] = [
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];
const NATURAL_BENEFICS: readonly SevenGraha[] = ['Mercury', 'Jupiter', 'Venus'];

const MAHAPURUSHA_NAMES: Record<
  'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn',
  { readonly knowledgeId: string; readonly ru: string; readonly en: string; readonly iast: string }
> = {
  Mars: {
    knowledgeId: 'yoga.ruchaka',
    ru: 'Ручака от Луны ☾',
    en: 'Ruchaka from Moon ☾',
    iast: 'Candra Rucaka',
  },
  Mercury: {
    knowledgeId: 'yoga.bhadra',
    ru: 'Бхадра от Луны ☾',
    en: 'Bhadra from Moon ☾',
    iast: 'Candra Bhadra',
  },
  Jupiter: {
    knowledgeId: 'yoga.hamsa',
    ru: 'Хамса от Луны ☾',
    en: 'Hamsa from Moon ☾',
    iast: 'Candra Haṁsa',
  },
  Venus: {
    knowledgeId: 'yoga.malavya',
    ru: 'Малавья от Луны ☾',
    en: 'Malavya from Moon ☾',
    iast: 'Candra Mālavya',
  },
  Saturn: {
    knowledgeId: 'yoga.shasha',
    ru: 'Шаша от Луны ☾',
    en: 'Shasha from Moon ☾',
    iast: 'Candra Śaśa',
  },
};

export function detectChandraYogas(
  chart: FullChartResult,
  terminology: RulesTerminology = 'localized',
): DetectedYoga[] {
  const GRAHA_LABELS = getGrahaLabels(terminology);
  const rashiLabel = (sign: RashiIndex, locale: 'ru' | 'en') =>
    formatRashiLabel(sign, locale, terminology);
  const out: DetectedYoga[] = [];
  const moonSign = chart.grahas.Moon.signIndex;
  const gMoon = chart.grahas.Moon;
  const gJup = chart.grahas.Jupiter;

  // 1. Gajakesari Yoga (Jupiter in 1, 4, 7, 10 from Moon)
  const jupFromMoon = houseOffset(moonSign, gJup.signIndex);
  if (KENDRAS.has(jupFromMoon)) {
    const gkKe = getKnowledgeEntry('yoga.gajakesari');
    const mods: YogaModifier[] = [];
    if (gJup.isCombust) {
      mods.push({
        code: 'bhanga_combust',
        impact: 'weaken',
        labelRu: 'Ослаблено: Юпитер сожжён Солнцем',
        labelEn: 'Weakened: Jupiter is combust',
      });
    }
    if (gJup.dignity === 'debilitated') {
      mods.push({
        code: 'bhanga_jup_debil',
        impact: 'weaken',
        labelRu: 'Ослаблено: Юпитер в падении (Козерог)',
        labelEn: 'Weakened: Jupiter is debilitated (Capricorn)',
      });
    }
    if (gMoon.dignity === 'debilitated') {
      mods.push({
        code: 'bhanga_moon_debil',
        impact: 'weaken',
        labelRu: 'Ослаблено: Луна в падении (Скорпион)',
        labelEn: 'Weakened: Moon is debilitated (Scorpio)',
      });
    }
    if (DUSTHANAS.has(gJup.wholeSignHouse)) {
      mods.push({
        code: 'bhanga_dusthana',
        impact: 'weaken',
        labelRu: `Юпитер в ${gJup.wholeSignHouse}-м доме от D-1 Лагны`,
        labelEn: `Jupiter in House ${gJup.wholeSignHouse} from D-1 Lagna`,
      });
    }
    if (gJup.dignity === 'exalted' || gJup.dignity === 'own' || gJup.dignity === 'moolatrikona') {
      mods.push({
        code: 'boost_jup_dignity',
        impact: 'boost',
        labelRu: 'Усилено: сильный Юпитер по знаку',
        labelEn: 'Boosted: Jupiter is strong by sign dignity',
      });
    }

    const hasWeaken = mods.some((m) => m.impact === 'weaken');
    out.push({
      id: 'chandra_gajakesari',
      knowledgeId: 'yoga.gajakesari',
      lens: 'CHANDRA',
      category: 'chandra',
      tone: 'benefic',
      strength: hasWeaken ? 'modified' : 'full',
      reliability: 'classical_shloka',
      nameRu: 'Гаджакесари-йога',
      nameEn: 'Gajakesari Yoga',
      sanskritIast: 'Gajakesarī Yoga',
      grahas: ['Moon', 'Jupiter'],
      signs: uniqueSigns([moonSign, gJup.signIndex]),
      houses: uniqueHouses([1, jupFromMoon]),
      links:
        moonSign === gJup.signIndex
          ? [{ kind: 'conjunction', fromSign: moonSign, toSign: moonSign, glyph: '☌' }]
          : [{ kind: 'kendra_link', fromSign: moonSign, toSign: gJup.signIndex, glyph: '◇' }],
      modifiers: mods,
      explanationRu: `Юпитер в ${jupFromMoon}-м доме (кендра) от Луны (${rashiLabel(moonSign, 'ru')} → ${rashiLabel(gJup.signIndex, 'ru')}).`,
      explanationEn: `Jupiter sits in kendra House ${jupFromMoon} from Moon (${rashiLabel(moonSign, 'en')} → ${rashiLabel(gJup.signIndex, 'en')}).`,
      summaryRu: gkKe?.shortDef.ru ?? '',
      summaryEn: gkKe?.shortDef.en ?? '',
      sources: gkKe?.sources ?? [
        { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 36, verses: '3-4' },
      ],
    });
  }

  // 2. Sunapha / Anapha / Durudhara / Kemadruma (+ Kemadruma Bhanga!)
  const secondSign = ((moonSign + 1) % 12) as RashiIndex;
  const twelfthSign = ((moonSign + 11) % 12) as RashiIndex;
  const in2nd = CHANDRA_FLANK_GRAHAS.filter((b) => chart.grahas[b].signIndex === secondSign);
  const in12th = CHANDRA_FLANK_GRAHAS.filter((b) => chart.grahas[b].signIndex === twelfthSign);

  if (in2nd.length > 0 && in12th.length > 0) {
    const ke = getKnowledgeEntry('yoga.durudhara');
    const grahas: CelestialBody[] = ['Moon', ...in2nd, ...in12th];
    out.push({
      id: 'chandra_durudhara',
      knowledgeId: 'yoga.durudhara',
      lens: 'CHANDRA',
      category: 'chandra',
      tone: 'benefic',
      strength: 'full',
      reliability: 'classical_shloka',
      nameRu: 'Дурудхара-йога',
      nameEn: 'Durudhara Yoga',
      sanskritIast: 'Durudharā Yoga',
      grahas,
      signs: [moonSign, secondSign, twelfthSign],
      houses: [1, 2, 12],
      links: [],
      modifiers: [],
      explanationRu: `Луна окружена с обеих сторон: во 2-м — ${in2nd.map((b) => GRAHA_LABELS[b].ru).join(', ')}, в 12-м — ${in12th.map((b) => GRAHA_LABELS[b].ru).join(', ')}.`,
      explanationEn: `Moon is flanked on both sides: 2nd (${in2nd.map((b) => GRAHA_LABELS[b].en).join(', ')}) & 12th (${in12th.map((b) => GRAHA_LABELS[b].en).join(', ')}).`,
      summaryRu: ke?.shortDef.ru ?? '',
      summaryEn: ke?.shortDef.en ?? '',
      sources: ke?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 6, verses: '6-9' }],
    });
  } else if (in2nd.length > 0) {
    const ke = getKnowledgeEntry('yoga.sunapha');
    out.push({
      id: 'chandra_sunapha',
      knowledgeId: 'yoga.sunapha',
      lens: 'CHANDRA',
      category: 'chandra',
      tone: 'benefic',
      strength: 'full',
      reliability: 'classical_shloka',
      nameRu: 'Сунапха-йога',
      nameEn: 'Sunapha Yoga',
      sanskritIast: 'Sunaphā Yoga',
      grahas: ['Moon', ...in2nd],
      signs: [moonSign, secondSign],
      houses: [1, 2],
      links: [],
      modifiers: [],
      explanationRu: `Во 2-м доме от Луны (${rashiLabel(secondSign, 'ru')}) стоят: ${in2nd.map((b) => GRAHA_LABELS[b].ru).join(', ')}.`,
      explanationEn: `In the 2nd house from Moon (${rashiLabel(secondSign, 'en')}): ${in2nd.map((b) => GRAHA_LABELS[b].en).join(', ')}.`,
      summaryRu: ke?.shortDef.ru ?? '',
      summaryEn: ke?.shortDef.en ?? '',
      sources: ke?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 6, verses: '6-8' }],
    });
  } else if (in12th.length > 0) {
    const ke = getKnowledgeEntry('yoga.anapha');
    out.push({
      id: 'chandra_anapha',
      knowledgeId: 'yoga.anapha',
      lens: 'CHANDRA',
      category: 'chandra',
      tone: 'benefic',
      strength: 'full',
      reliability: 'classical_shloka',
      nameRu: 'Анапха-йога',
      nameEn: 'Anapha Yoga',
      sanskritIast: 'Anaphā Yoga',
      grahas: ['Moon', ...in12th],
      signs: [moonSign, twelfthSign],
      houses: [1, 12],
      links: [],
      modifiers: [],
      explanationRu: `В 12-м доме от Луны (${rashiLabel(twelfthSign, 'ru')}) стоят: ${in12th.map((b) => GRAHA_LABELS[b].ru).join(', ')}.`,
      explanationEn: `In the 12th house from Moon (${rashiLabel(twelfthSign, 'en')}): ${in12th.map((b) => GRAHA_LABELS[b].en).join(', ')}.`,
      summaryRu: ke?.shortDef.ru ?? '',
      summaryEn: ke?.shortDef.en ?? '',
      sources: ke?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 6, verses: '6-8' }],
    });
  } else {
    // Kemadruma — ALWAYS check classical Bhanga cancellations (Phaladeepika excludes Sun from lunar yogas)!
    const ke = getKnowledgeEntry('yoga.kemadruma');
    const lunarBodies = SEVEN_GRAHAS.filter((b) => b !== 'Moon' && b !== 'Sun');
    const conjunctMoon = lunarBodies.filter((b) => chart.grahas[b].signIndex === moonSign);
    const inKendraFromLagna = lunarBodies.filter((b) =>
      KENDRAS.has(chart.grahas[b].wholeSignHouse),
    );
    const inKendraFromMoon = lunarBodies.filter((b) => {
      const h = houseOffset(moonSign, chart.grahas[b].signIndex);
      return h !== 1 && KENDRAS.has(h);
    });

    const bhangaMods: YogaModifier[] = [];
    if (conjunctMoon.length > 0) {
      bhangaMods.push({
        code: 'bhanga_conj_moon',
        impact: 'cancel',
        labelRu: `Отмена (Бханга): с Луной соединены ${conjunctMoon.map((b) => GRAHA_LABELS[b].ru).join(', ')}`,
        labelEn: `Cancelled (Bhanga): Moon conjunct ${conjunctMoon.map((b) => GRAHA_LABELS[b].en).join(', ')}`,
      });
    }
    if (inKendraFromMoon.length > 0) {
      bhangaMods.push({
        code: 'bhanga_kendra_moon',
        impact: 'cancel',
        labelRu: `Отмена (Бханга): в кендрах от Луны стоят ${inKendraFromMoon.map((b) => GRAHA_LABELS[b].ru).join(', ')}`,
        labelEn: `Cancelled (Bhanga): planets in kendras from Moon (${inKendraFromMoon.map((b) => GRAHA_LABELS[b].en).join(', ')})`,
      });
    } else if (inKendraFromLagna.length > 0) {
      bhangaMods.push({
        code: 'bhanga_kendra_lagna',
        impact: 'cancel',
        labelRu: `Отмена (Бханга): в кендрах от Лагны стоят ${inKendraFromLagna.map((b) => GRAHA_LABELS[b].ru).join(', ')}`,
        labelEn: `Cancelled (Bhanga): planets in kendras from Lagna (${inKendraFromLagna.map((b) => GRAHA_LABELS[b].en).join(', ')})`,
      });
    }

    const cancelled = bhangaMods.length > 0;
    out.push({
      id: 'chandra_kemadruma',
      knowledgeId: 'yoga.kemadruma',
      lens: 'CHANDRA',
      category: cancelled ? 'bhanga' : 'dosha',
      tone: cancelled ? 'accent' : 'warn',
      strength: cancelled ? 'cancelled' : 'full',
      reliability: 'classical_shloka',
      nameRu: cancelled ? 'Кемадрума (отменена · Бханга)' : 'Кемадрума-йога',
      nameEn: cancelled ? 'Kemadruma (Cancelled · Bhanga)' : 'Kemadruma Yoga',
      sanskritIast: cancelled ? 'Kemadruma Bhaṅga' : 'Kemadruma Yoga',
      grahas: ['Moon'],
      signs: [moonSign],
      houses: [1],
      links: [],
      modifiers: bhangaMods,
      explanationRu: cancelled
        ? `2-й и 12-й от Луны свободны от планет (Марс–Сатурн), но Кемадрума отменена классической Бхангой.`
        : `2-й и 12-й дома от Луны (${rashiLabel(moonSign, 'ru')}) не заняты планетами (Марс–Сатурн) и кендры не дают прямой отмены.`,
      explanationEn: cancelled
        ? `2nd & 12th from Moon have no Mars–Saturn, yet Kemadruma is cancelled by classical Bhanga.`
        : `2nd & 12th from Moon (${rashiLabel(moonSign, 'en')}) contain no Mars–Saturn and lack direct kendra cancellation.`,
      summaryRu: ke?.shortDef.ru ?? '',
      summaryEn: ke?.shortDef.en ?? '',
      sources: ke?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 6, verses: '10-12' }],
    });
  }

  // 3. Chandra Adhi Yoga (Natural benefics in 6, 7, 8 from Moon)
  const adhiHouses = new Set([6, 7, 8]);
  const adhiBenefics = NATURAL_BENEFICS.filter((b) =>
    adhiHouses.has(houseOffset(moonSign, chart.grahas[b].signIndex)),
  );
  if (adhiBenefics.length >= 2) {
    const ke = getKnowledgeEntry('yoga.chandra_adhi');
    const isComplete = adhiBenefics.length === 3;
    const signs = uniqueSigns([moonSign, ...adhiBenefics.map((b) => chart.grahas[b].signIndex)]);
    const houses = uniqueHouses([
      1,
      ...adhiBenefics.map((b) => houseOffset(moonSign, chart.grahas[b].signIndex)),
    ]);
    out.push({
      id: 'chandra_adhi',
      knowledgeId: 'yoga.chandra_adhi',
      lens: 'CHANDRA',
      category: 'chandra',
      tone: 'benefic',
      strength: isComplete ? 'full' : 'modified',
      reliability: 'classical_shloka',
      nameRu: isComplete ? 'Полная Чандра-Адхи-йога' : 'Чандра-Адхи-йога (частичная)',
      nameEn: isComplete ? 'Full Chandra Adhi Yoga' : 'Chandra Adhi Yoga (Partial)',
      sanskritIast: 'Candra Adhi Yoga',
      grahas: ['Moon', ...adhiBenefics],
      signs,
      houses,
      links: [],
      modifiers: isComplete
        ? []
        : [
            {
              code: 'partial_adhi',
              impact: 'weaken',
              labelRu: 'Участвуют 2 из 3 естественных благодетелей',
              labelEn: '2 of 3 natural benefics participate',
            },
          ],
      explanationRu: `Благодетели в 6/7/8-м домах от Луны: ${adhiBenefics.map((b) => `${GRAHA_LABELS[b].ru} (${houseOffset(moonSign, chart.grahas[b].signIndex)}д)`).join(', ')}.`,
      explanationEn: `Benefics in 6/7/8th from Moon: ${adhiBenefics.map((b) => `${GRAHA_LABELS[b].en} (H${houseOffset(moonSign, chart.grahas[b].signIndex)})`).join(', ')}.`,
      summaryRu: ke?.shortDef.ru ?? '',
      summaryEn: ke?.shortDef.en ?? '',
      sources: ke?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 6, verses: '5' }],
    });
  }

  // 4. Pancha Mahapurusha from Chandra Lagna (especially those NOT in D-1 kendra!)
  for (const body of ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const) {
    const g = chart.grahas[body];
    const isStrong = g.dignity === 'exalted' || g.dignity === 'moolatrikona' || g.dignity === 'own';
    const hFromMoon = houseOffset(moonSign, g.signIndex);
    if (!isStrong || !KENDRAS.has(hFromMoon)) continue;

    const spec = MAHAPURUSHA_NAMES[body];
    const ke = getKnowledgeEntry(spec.knowledgeId);
    const alsoInD1 = KENDRAS.has(g.wholeSignHouse);
    const mods: YogaModifier[] = [];
    if (g.isCombust) {
      const combustRu = body === 'Venus' ? 'сожжена' : 'сожжён';
      mods.push({
        code: `combust_${body}`,
        impact: 'weaken',
        labelRu: `Ослаблено: ${GRAHA_LABELS[body].ru} ${combustRu} Солнцем`,
        labelEn: `Weakened: ${GRAHA_LABELS[body].en} is combust`,
      });
    }
    if (alsoInD1) {
      mods.push({
        code: 'confirmed_d1',
        impact: 'boost',
        labelRu: 'Подтверждено в D-1 (кендра и от Лагны, и от Луны)',
        labelEn: 'Confirmed in D-1 (kendra from both Lagna & Moon)',
      });
    }
    out.push({
      id: `chandra_mahapurusha_${body.toLowerCase()}`,
      knowledgeId: spec.knowledgeId,
      lens: 'CHANDRA',
      category: 'mahapurusha',
      tone: 'benefic',
      strength: g.isCombust ? 'modified' : 'full',
      reliability: 'school_commentary',
      nameRu: spec.ru,
      nameEn: spec.en,
      sanskritIast: spec.iast,
      grahas: [body],
      signs: [g.signIndex],
      houses: [hFromMoon],
      links: [],
      modifiers: mods,
      explanationRu: `${GRAHA_LABELS[body].ru} в ${hFromMoon}-м доме от Луны в знаке ${rashiLabel(g.signIndex, 'ru')} (${g.dignity === 'exalted' ? 'экзальтация' : g.dignity === 'moolatrikona' ? 'мулатрикона' : 'свой знак'}).`,
      explanationEn: `${GRAHA_LABELS[body].en} in House ${hFromMoon} from Moon in ${rashiLabel(g.signIndex, 'en')} (${g.dignity === 'exalted' ? 'exalted' : g.dignity === 'moolatrikona' ? 'moolatrikona' : 'own sign'}).`,
      summaryRu: ke?.shortDef.ru ?? '',
      summaryEn: ke?.shortDef.en ?? '',
      sources: ke?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 6, verses: '1-2' }],
    });
  }

  return out;
}
