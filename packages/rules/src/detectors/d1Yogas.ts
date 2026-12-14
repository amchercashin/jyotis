import {
  RASHIS,
  SEVEN_GRAHAS,
  angularDistance,
  getVargaSignDignity,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
  type SevenGraha,
} from '@jyotish/core';
import { getKnowledgeEntry } from '@jyotish/knowledge';
import {
  EXALTATION_SIGN,
  castsFullAspect,
  detectSambandha,
  getGrahaLabels,
  houseOffset,
  isMutualAspect,
  isParivartanaPair,
  rashiLabel as formatRashiLabel,
  uniqueHouses,
  uniqueSigns,
  type RulesTerminology,
  type SambandhaKind,
} from '../aspects.ts';
import type { DetectedYoga, YogaChartLink, YogaModifier } from '../types.ts';

const KENDRAS = new Set([1, 4, 7, 10]);
const TRIKONAS = new Set([1, 5, 9]);
const DUSTHANAS = new Set([6, 8, 12]);

const MAHAPURUSHA_SPEC: Record<
  'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn',
  {
    readonly knowledgeId: string;
    readonly nameRu: string;
    readonly nameEn: string;
    readonly iast: string;
  }
> = {
  Mars: {
    knowledgeId: 'yoga.ruchaka',
    nameRu: 'Ручака-йога',
    nameEn: 'Ruchaka Yoga',
    iast: 'Rucaka Yoga',
  },
  Mercury: {
    knowledgeId: 'yoga.bhadra',
    nameRu: 'Бхадра-йога',
    nameEn: 'Bhadra Yoga',
    iast: 'Bhadra Yoga',
  },
  Jupiter: {
    knowledgeId: 'yoga.hamsa',
    nameRu: 'Хамса-йога',
    nameEn: 'Hamsa Yoga',
    iast: 'Haṁsa Yoga',
  },
  Venus: {
    knowledgeId: 'yoga.malavya',
    nameRu: 'Малавья-йога',
    nameEn: 'Malavya Yoga',
    iast: 'Mālavya Yoga',
  },
  Saturn: {
    knowledgeId: 'yoga.shasha',
    nameRu: 'Шаша-йога',
    nameEn: 'Shasha Yoga',
    iast: 'Śaśa Yoga',
  },
};

function sambandhaWord(kind: SambandhaKind, locale: 'ru' | 'en'): string {
  if (kind === 'parivartana') return locale === 'ru' ? 'обмен знаками (⇄)' : 'sign exchange (⇄)';
  if (kind === 'conjunction') return locale === 'ru' ? 'соединение (☌)' : 'conjunction (☌)';
  return locale === 'ru' ? 'взаимный аспект (↔)' : 'mutual aspect (↔)';
}

function makeLink(kind: SambandhaKind, fromSign: RashiIndex, toSign: RashiIndex): YogaChartLink[] {
  if (kind === 'conjunction') {
    return [{ kind: 'conjunction', fromSign, toSign: fromSign, glyph: '☌' }];
  }
  if (kind === 'parivartana') {
    return [{ kind: 'parivartana', fromSign, toSign, glyph: '⇄' }];
  }
  return [{ kind: 'mutual_aspect', fromSign, toSign, glyph: '↔' }];
}

function combustWordRu(body: CelestialBody): string {
  return body === 'Moon' || body === 'Venus' ? 'сожжена' : 'сожжён';
}

function strongDignityRu(dignity: string): string {
  if (dignity === 'exalted') return 'экзальтация';
  if (dignity === 'moolatrikona') return 'мулатрикона';
  return 'свой знак';
}

function strongDignityEn(dignity: string): string {
  if (dignity === 'exalted') return 'exalted';
  if (dignity === 'moolatrikona') return 'moolatrikona';
  return 'own sign';
}

function collectGrahaModifiers(
  chart: FullChartResult,
  bodies: readonly CelestialBody[],
  checkDusthana = false,
  terminology: RulesTerminology = 'localized',
): YogaModifier[] {
  const labels = getGrahaLabels(terminology);
  const mods: YogaModifier[] = [];
  for (const body of bodies) {
    const g = chart.grahas[body];
    const gRu = labels[body].ru;
    const gEn = labels[body].en;
    if (g.isCombust) {
      mods.push({
        code: `combust_${body}`,
        impact: 'weaken',
        labelRu: `Ослаблено: ${gRu} ${combustWordRu(body)} Солнцем`,
        labelEn: `Weakened: ${gEn} is combust`,
      });
    }
    if (g.dignity === 'debilitated') {
      mods.push({
        code: `debil_${body}`,
        impact: 'weaken',
        labelRu: `Требует проверки Ничабханги: ${gRu} в падении`,
        labelEn: `Check Neecha Bhanga: ${gEn} is debilitated`,
      });
    }
    const d9Sign = chart.vargas.D9.grahas[body].signIndex;
    const d9Dig = getVargaSignDignity(body, d9Sign);
    if (g.isVargottama) {
      mods.push({
        code: `vargottama_${body}`,
        impact: 'boost',
        labelRu: `Усилено: ${gRu} Варготтама (D-1 = D-9)`,
        labelEn: `Boosted: ${gEn} is Vargottama (D-1 = D-9)`,
      });
    } else if (d9Dig === 'exalted') {
      mods.push({
        code: `d9_exalt_${body}`,
        impact: 'boost',
        labelRu: `Усилено: ${gRu} в экзальтации в D-9`,
        labelEn: `Boosted: ${gEn} is exalted in D-9`,
      });
    } else if (d9Dig === 'debilitated') {
      mods.push({
        code: `d9_debil_${body}`,
        impact: 'weaken',
        labelRu: `Ослаблено: ${gRu} в падении в D-9`,
        labelEn: `Weakened: ${gEn} is debilitated in D-9`,
      });
    }
    if (checkDusthana && DUSTHANAS.has(g.wholeSignHouse)) {
      mods.push({
        code: `dusthana_${body}`,
        impact: 'weaken',
        labelRu: `Сложнее раскрытие: ${gRu} в ${g.wholeSignHouse}-м доме (дустхана)`,
        labelEn: `Harder delivery: ${gEn} in dusthana House ${g.wholeSignHouse}`,
      });
    }
  }
  return mods;
}

function getHouseLord(lagnaSign: RashiIndex, house: number): SevenGraha {
  const sign = ((lagnaSign + house - 1) % 12) as RashiIndex;
  return RASHIS[sign]!.lord as SevenGraha;
}

export function detectD1Yogas(
  chart: FullChartResult,
  terminology: RulesTerminology = 'localized',
): DetectedYoga[] {
  const GRAHA_LABELS = getGrahaLabels(terminology);
  const rashiLabel = (sign: RashiIndex, locale: 'ru' | 'en') =>
    formatRashiLabel(sign, locale, terminology);
  const collectMods = (bodies: readonly CelestialBody[], checkDusthana = false) =>
    collectGrahaModifiers(chart, bodies, checkDusthana, terminology);
  const out: DetectedYoga[] = [];
  // Ketu's 5/7/9 full aspects are a school option (`ketuAspects`). It must gate
  // both the chart overlays and the rule engine (sambandha / Neecha-Bhanga
  // aspect checks), otherwise the SAV "Ketu aspects off" setting changes the
  // drawing but not the yoga report.
  const ketuAspects = chart.config.ketuAspects !== false;
  const lagnaSign = chart.lagna.signIndex;
  const moonSign = chart.grahas.Moon.signIndex;

  // 1. Pancha Mahapurusha Yogas (Mars, Mercury, Jupiter, Venus, Saturn)
  for (const body of ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const) {
    const g = chart.grahas[body];
    const isStrong = g.dignity === 'exalted' || g.dignity === 'moolatrikona' || g.dignity === 'own';
    if (!isStrong || !KENDRAS.has(g.wholeSignHouse)) continue;

    const spec = MAHAPURUSHA_SPEC[body];
    const ke = getKnowledgeEntry(spec.knowledgeId);
    const modifiers = collectMods([body]);
    const hasWeaken = modifiers.some((m) => m.impact === 'weaken');
    out.push({
      id: `d1_mahapurusha_${body.toLowerCase()}`,
      knowledgeId: spec.knowledgeId,
      lens: 'D1',
      category: 'mahapurusha',
      tone: 'benefic',
      strength: hasWeaken ? 'modified' : 'full',
      reliability: 'classical_shloka',
      nameRu: spec.nameRu,
      nameEn: spec.nameEn,
      sanskritIast: spec.iast,
      grahas: [body],
      signs: [g.signIndex],
      houses: [g.wholeSignHouse],
      links: [],
      modifiers,
      explanationRu: `${GRAHA_LABELS[body].ru} в ${g.wholeSignHouse}-м доме (кендра) в знаке ${rashiLabel(g.signIndex, 'ru')} (${strongDignityRu(g.dignity)}).`,
      explanationEn: `${GRAHA_LABELS[body].en} in kendra House ${g.wholeSignHouse} in ${rashiLabel(g.signIndex, 'en')} (${strongDignityEn(g.dignity)}).`,
      summaryRu: ke?.shortDef.ru ?? '',
      summaryEn: ke?.shortDef.en ?? '',
      sources: ke?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 6, verses: '1-2' }],
    });
  }

  // 2. Parivartana Yogas (Sign Exchanges)
  const parivartanaKe = getKnowledgeEntry('yoga.parivartana');
  for (let i = 0; i < SEVEN_GRAHAS.length; i++) {
    for (let j = i + 1; j < SEVEN_GRAHAS.length; j++) {
      const a = SEVEN_GRAHAS[i]!;
      const b = SEVEN_GRAHAS[j]!;
      const gA = chart.grahas[a];
      const gB = chart.grahas[b];
      if (!isParivartanaPair(a, gA.signIndex, b, gB.signIndex)) continue;

      const hA = gA.wholeSignHouse;
      const hB = gB.wholeSignHouse;
      const isDainya = DUSTHANAS.has(hA) || DUSTHANAS.has(hB);
      const isKhala = !isDainya && (hA === 3 || hB === 3);
      const subNameRu = isDainya
        ? 'Дайнья-Паривартана (обмен ⇄)'
        : isKhala
          ? 'Кхала-Паривартана (обмен ⇄)'
          : 'Маха-Паривартана (обмен ⇄)';
      const subNameEn = isDainya
        ? 'Dainya Parivartana (Exchange ⇄)'
        : isKhala
          ? 'Khala Parivartana (Exchange ⇄)'
          : 'Maha Parivartana (Exchange ⇄)';

      const mods = collectMods([a, b]);
      const weakened = mods.some((m) => m.impact === 'weaken');
      out.push({
        id: `d1_parivartana_${a}_${b}`,
        knowledgeId: 'yoga.parivartana',
        lens: 'D1',
        category: 'parivartana',
        tone: isDainya ? 'warn' : isKhala ? 'accent' : 'benefic',
        strength: weakened ? 'modified' : 'full',
        reliability: 'classical_shloka',
        nameRu: subNameRu,
        nameEn: subNameEn,
        sanskritIast: 'Parivartana Yoga',
        grahas: [a, b],
        signs: [gA.signIndex, gB.signIndex],
        houses: uniqueHouses([hA, hB]),
        links: [{ kind: 'parivartana', fromSign: gA.signIndex, toSign: gB.signIndex, glyph: '⇄' }],
        modifiers: mods,
        explanationRu: `${GRAHA_LABELS[a].ru} (${hA}-й дом, ${rashiLabel(gA.signIndex, 'ru')}) ⇄ ${GRAHA_LABELS[b].ru} (${hB}-й дом, ${rashiLabel(gB.signIndex, 'ru')}): взаимный обмен знаками.`,
        explanationEn: `${GRAHA_LABELS[a].en} (H${hA}, ${rashiLabel(gA.signIndex, 'en')}) ⇄ ${GRAHA_LABELS[b].en} (H${hB}, ${rashiLabel(gB.signIndex, 'en')}): mutual sign exchange.`,
        summaryRu: parivartanaKe?.shortDef.ru ?? '',
        summaryEn: parivartanaKe?.shortDef.en ?? '',
        sources: parivartanaKe?.sources ?? [
          { treatiseId: 'phaladeepika', chapter: 6, verses: '32-34' },
        ],
      });
    }
  }

  // 3. Raja Yogas (Kendra + Trikona Lord Sambandha, + Yogakaraka in Kendra/Trikona)
  const rajaKe = getKnowledgeEntry('yoga.raja');
  const rajaPairSeen = new Set<string>();
  const kendraLords = [1, 4, 7, 10].map((h) => ({ house: h, lord: getHouseLord(lagnaSign, h) }));
  const trikonaLords = [1, 5, 9].map((h) => ({ house: h, lord: getHouseLord(lagnaSign, h) }));

  // Single Yogakaraka placed in Kendra or Trikona
  for (const yk of chart.functionalNature.yogakarakas) {
    const g = chart.grahas[yk];
    if (KENDRAS.has(g.wholeSignHouse) || TRIKONAS.has(g.wholeSignHouse)) {
      const mods = collectMods([yk]);
      const weakened = mods.some((m) => m.impact === 'weaken');
      out.push({
        id: `d1_raja_yk_${yk}`,
        knowledgeId: 'yoga.raja',
        lens: 'D1',
        category: 'raja',
        tone: 'benefic',
        strength: weakened ? 'modified' : 'full',
        reliability: 'classical_shloka',
        nameRu: `Раджа-йога Йогакараки (${GRAHA_LABELS[yk].ru})`,
        nameEn: `Yogakaraka Raja Yoga (${GRAHA_LABELS[yk].en})`,
        sanskritIast: 'Yogakāraka Rāja Yoga',
        grahas: [yk],
        signs: [g.signIndex],
        houses: [g.wholeSignHouse],
        links: [],
        modifiers: mods,
        explanationRu: `${GRAHA_LABELS[yk].ru} управляет домами ${chart.functionalNature.ruledHouses[yk].join(' и ')} (кендра + трикона) и стоит в ${g.wholeSignHouse}-м доме.`,
        explanationEn: `${GRAHA_LABELS[yk].en} owns Houses ${chart.functionalNature.ruledHouses[yk].join(' & ')} (kendra + trikona) and sits in House ${g.wholeSignHouse}.`,
        summaryRu: rajaKe?.shortDef.ru ?? '',
        summaryEn: rajaKe?.shortDef.en ?? '',
        sources: rajaKe?.sources ?? [
          { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 34, verses: '11-12' },
          { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 41, verses: '28' },
        ],
      });
    }
  }

  // Pairwise Kendra + Trikona lord Sambandha
  for (const k of kendraLords) {
    for (const tr of trikonaLords) {
      if (k.lord === tr.lord) continue;
      if (k.house === 1 && tr.house === 1) continue;
      const pairKey = [k.lord, tr.lord].sort().join('_');
      if (rajaPairSeen.has(pairKey)) continue;

      const gK = chart.grahas[k.lord];
      const gT = chart.grahas[tr.lord];
      const linkKind = detectSambandha(k.lord, gK.signIndex, tr.lord, gT.signIndex, ketuAspects);
      if (!linkKind) continue;

      rajaPairSeen.add(pairKey);
      const [first, second] = k.house <= tr.house ? [k, tr] : [tr, k];
      const gFirst = chart.grahas[first.lord];
      const gSecond = chart.grahas[second.lord];
      const mods = collectMods([first.lord, second.lord], true);
      const weakened = mods.some((m) => m.impact === 'weaken');
      const housesLabelRu = `${first.house}-го и ${second.house}-го домов`;
      const housesLabelEn = `Houses ${first.house} & ${second.house}`;

      out.push({
        id: `d1_raja_${pairKey}`,
        knowledgeId: 'yoga.raja',
        lens: 'D1',
        category: 'raja',
        tone: 'benefic',
        strength: weakened ? 'modified' : 'full',
        reliability: 'classical_shloka',
        nameRu: `Раджа-йога (${first.house}–${second.house})`,
        nameEn: `Raja Yoga (${first.house}–${second.house})`,
        sanskritIast: 'Rāja Yoga',
        grahas: [first.lord, second.lord],
        signs: uniqueSigns([gFirst.signIndex, gSecond.signIndex]),
        houses: uniqueHouses([gFirst.wholeSignHouse, gSecond.wholeSignHouse]),
        links: makeLink(linkKind, gFirst.signIndex, gSecond.signIndex),
        modifiers: mods,
        explanationRu: `Управители ${housesLabelRu} — ${GRAHA_LABELS[first.lord].ru} (${gFirst.wholeSignHouse}д) и ${GRAHA_LABELS[second.lord].ru} (${gSecond.wholeSignHouse}д) — образуют ${sambandhaWord(linkKind, 'ru')}.`,
        explanationEn: `Lords of ${housesLabelEn} — ${GRAHA_LABELS[first.lord].en} (H${gFirst.wholeSignHouse}) & ${GRAHA_LABELS[second.lord].en} (H${gSecond.wholeSignHouse}) — form a ${sambandhaWord(linkKind, 'en')}.`,
        summaryRu: rajaKe?.shortDef.ru ?? '',
        summaryEn: rajaKe?.shortDef.en ?? '',
        sources: rajaKe?.sources ?? [
          { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 34, verses: '11-12' },
          { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 41, verses: '28' },
        ],
      });
    }
  }

  // 4. Dhana Yogas (Wealth: 2, 11 linked with each other or with 1, 5, 9)
  const dhanaKe = getKnowledgeEntry('yoga.dhana');
  const dhanaPairSeen = new Set<string>();
  const wealthPrimary = [2, 11].map((h) => ({ house: h, lord: getHouseLord(lagnaSign, h) }));
  const wealthPartners = [1, 2, 5, 9, 11].map((h) => ({
    house: h,
    lord: getHouseLord(lagnaSign, h),
  }));

  for (const w1 of wealthPrimary) {
    for (const w2 of wealthPartners) {
      if (w1.house === w2.house || w1.lord === w2.lord) continue;
      const pairKey = [w1.lord, w2.lord].sort().join('_');
      if (dhanaPairSeen.has(pairKey)) continue;

      const g1 = chart.grahas[w1.lord];
      const g2 = chart.grahas[w2.lord];
      const linkKind = detectSambandha(w1.lord, g1.signIndex, w2.lord, g2.signIndex, ketuAspects);
      if (!linkKind) continue;

      dhanaPairSeen.add(pairKey);
      const [first, second] = w1.house <= w2.house ? [w1, w2] : [w2, w1];
      const gFirst = chart.grahas[first.lord];
      const gSecond = chart.grahas[second.lord];
      const mods = collectMods([first.lord, second.lord], true);
      const weakened = mods.some((m) => m.impact === 'weaken');

      out.push({
        id: `d1_dhana_${pairKey}`,
        knowledgeId: 'yoga.dhana',
        lens: 'D1',
        category: 'dhana',
        tone: 'benefic',
        strength: weakened ? 'modified' : 'full',
        reliability: 'classical_shloka',
        nameRu: `Дхана-йога богатства (${first.house}–${second.house})`,
        nameEn: `Dhana Wealth Yoga (${first.house}–${second.house})`,
        sanskritIast: 'Dhana Yoga',
        grahas: [first.lord, second.lord],
        signs: uniqueSigns([gFirst.signIndex, gSecond.signIndex]),
        houses: uniqueHouses([gFirst.wholeSignHouse, gSecond.wholeSignHouse]),
        links: makeLink(linkKind, gFirst.signIndex, gSecond.signIndex),
        modifiers: mods,
        explanationRu: `Управители ${first.house}-го и ${second.house}-го домов — ${GRAHA_LABELS[first.lord].ru} (${gFirst.wholeSignHouse}д) и ${GRAHA_LABELS[second.lord].ru} (${gSecond.wholeSignHouse}д) — связаны через ${sambandhaWord(linkKind, 'ru')}.`,
        explanationEn: `Lords of Houses ${first.house} & ${second.house} — ${GRAHA_LABELS[first.lord].en} (H${gFirst.wholeSignHouse}) & ${GRAHA_LABELS[second.lord].en} (H${gSecond.wholeSignHouse}) — linked via ${sambandhaWord(linkKind, 'en')}.`,
        summaryRu: dhanaKe?.shortDef.ru ?? '',
        summaryEn: dhanaKe?.shortDef.en ?? '',
        sources: dhanaKe?.sources ?? [
          { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 41, verses: '1,16' },
        ],
      });
    }
  }

  // Also detect classic 2nd lord placed in 11th OR 11th lord placed in 2nd (if not already a 2-11 exchange)
  const lord2 = getHouseLord(lagnaSign, 2);
  const lord11 = getHouseLord(lagnaSign, 11);
  if (lord2 !== lord11 && !dhanaPairSeen.has([lord2, lord11].sort().join('_'))) {
    const g2 = chart.grahas[lord2];
    const g11 = chart.grahas[lord11];
    if (g2.wholeSignHouse === 11) {
      const mods = collectMods([lord2]);
      out.push({
        id: `d1_dhana_l2_in_11`,
        knowledgeId: 'yoga.dhana',
        lens: 'D1',
        category: 'dhana',
        tone: 'benefic',
        strength: mods.some((m) => m.impact === 'weaken') ? 'modified' : 'full',
        reliability: 'classical_shloka',
        nameRu: 'Дхана-йога (2-й в 11-м)',
        nameEn: 'Dhana Yoga (2nd Lord in 11th)',
        sanskritIast: 'Dhana Yoga',
        grahas: [lord2],
        signs: [g2.signIndex],
        houses: [11],
        links: [],
        modifiers: mods,
        explanationRu: `Управитель 2-го дома накоплений (${GRAHA_LABELS[lord2].ru}) стоит в 11-м доме доходов (${rashiLabel(g2.signIndex, 'ru')}).`,
        explanationEn: `Lord of the 2nd house of reserves (${GRAHA_LABELS[lord2].en}) sits in the 11th house of gains (${rashiLabel(g2.signIndex, 'en')}).`,
        summaryRu: dhanaKe?.shortDef.ru ?? '',
        summaryEn: dhanaKe?.shortDef.en ?? '',
        sources: dhanaKe?.sources ?? [
          { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 41, verses: '1,16' },
        ],
      });
    } else if (g11.wholeSignHouse === 2) {
      const mods = collectMods([lord11]);
      out.push({
        id: `d1_dhana_l11_in_2`,
        knowledgeId: 'yoga.dhana',
        lens: 'D1',
        category: 'dhana',
        tone: 'benefic',
        strength: mods.some((m) => m.impact === 'weaken') ? 'modified' : 'full',
        reliability: 'classical_shloka',
        nameRu: 'Дхана-йога (11-й во 2-м)',
        nameEn: 'Dhana Yoga (11th Lord in 2nd)',
        sanskritIast: 'Dhana Yoga',
        grahas: [lord11],
        signs: [g11.signIndex],
        houses: [2],
        links: [],
        modifiers: mods,
        explanationRu: `Управитель 11-го дома доходов (${GRAHA_LABELS[lord11].ru}) стоит во 2-м доме накоплений (${rashiLabel(g11.signIndex, 'ru')}).`,
        explanationEn: `Lord of the 11th house of gains (${GRAHA_LABELS[lord11].en}) sits in the 2nd house of accumulated wealth (${rashiLabel(g11.signIndex, 'en')}).`,
        summaryRu: dhanaKe?.shortDef.ru ?? '',
        summaryEn: dhanaKe?.shortDef.en ?? '',
        sources: dhanaKe?.sources ?? [
          { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 41, verses: '1,16' },
        ],
      });
    }
  }

  // 5. Viparita Raja Yoga (6th/8th/12th lord in 6/8/12)
  const viparitaKe = getKnowledgeEntry('yoga.viparita_raja');
  const viparitaSpec = [
    {
      house: 6,
      nameRu: 'Харша (Випарита Раджа)',
      nameEn: 'Harsha (Viparita Raja)',
      iast: 'Harṣa Yoga',
    },
    {
      house: 8,
      nameRu: 'Сарала (Випарита Раджа)',
      nameEn: 'Sarala (Viparita Raja)',
      iast: 'Sarala Yoga',
    },
    {
      house: 12,
      nameRu: 'Вимала (Випарита Раджа)',
      nameEn: 'Vimala (Viparita Raja)',
      iast: 'Vimala Yoga',
    },
  ] as const;
  for (const spec of viparitaSpec) {
    const lord = getHouseLord(lagnaSign, spec.house);
    const g = chart.grahas[lord];
    if (!DUSTHANAS.has(g.wholeSignHouse)) continue;
    const mods = collectMods([lord]);
    out.push({
      id: `d1_viparita_${spec.house}`,
      knowledgeId: 'yoga.viparita_raja',
      lens: 'D1',
      category: 'raja',
      tone: 'accent',
      strength: mods.some((m) => m.impact === 'weaken') ? 'modified' : 'full',
      reliability: 'classical_shloka',
      nameRu: spec.nameRu,
      nameEn: spec.nameEn,
      sanskritIast: spec.iast,
      grahas: [lord],
      signs: [g.signIndex],
      houses: [g.wholeSignHouse],
      links: [],
      modifiers: mods,
      explanationRu: `Управитель ${spec.house}-го дома (${GRAHA_LABELS[lord].ru}) стоит в ${g.wholeSignHouse}-м доме (${rashiLabel(g.signIndex, 'ru')}).`,
      explanationEn: `Lord of House ${spec.house} (${GRAHA_LABELS[lord].en}) sits in House ${g.wholeSignHouse} (${rashiLabel(g.signIndex, 'en')}).`,
      summaryRu: viparitaKe?.shortDef.ru ?? '',
      summaryEn: viparitaKe?.shortDef.en ?? '',
      sources: viparitaKe?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 6, verses: '63-69' }],
    });
  }

  // 6. Neecha Bhanga (Cancellation of Debilitation)
  const nbKe = getKnowledgeEntry('yoga.neecha_bhanga');
  for (const body of SEVEN_GRAHAS) {
    const g = chart.grahas[body];
    if (g.dignity !== 'debilitated') continue;
    const disp = RASHIS[g.signIndex]!.lord as SevenGraha;
    const dispG = chart.grahas[disp];
    const signExaltGraha = SEVEN_GRAHAS.find((gr) => EXALTATION_SIGN[gr] === g.signIndex);
    const reasonsRu: string[] = [];
    const reasonsEn: string[] = [];
    const supportGrahas: CelestialBody[] = [body];
    const supportSigns: RashiIndex[] = [g.signIndex];

    const dispFromLagna = dispG.wholeSignHouse;
    const dispFromMoon = houseOffset(moonSign, dispG.signIndex);
    if (KENDRAS.has(dispFromLagna) || KENDRAS.has(dispFromMoon)) {
      reasonsRu.push(`диспозитор ${GRAHA_LABELS[disp].ru} в кендре`);
      reasonsEn.push(`dispositor ${GRAHA_LABELS[disp].en} in a kendra`);
      supportGrahas.push(disp);
      supportSigns.push(dispG.signIndex);
    }

    if (signExaltGraha && signExaltGraha !== body) {
      const exG = chart.grahas[signExaltGraha];
      if (KENDRAS.has(exG.wholeSignHouse) || KENDRAS.has(houseOffset(moonSign, exG.signIndex))) {
        reasonsRu.push(`${GRAHA_LABELS[signExaltGraha].ru} (экзальтирует в этом знаке) в кендре`);
        reasonsEn.push(`${GRAHA_LABELS[signExaltGraha].en} (exalted in this sign) in a kendra`);
        if (!supportGrahas.includes(signExaltGraha)) supportGrahas.push(signExaltGraha);
        supportSigns.push(exG.signIndex);
      }
    }

    const ownExaltSign = EXALTATION_SIGN[body];
    const ownExaltLord =
      ownExaltSign !== undefined ? (RASHIS[ownExaltSign]!.lord as SevenGraha) : undefined;
    if (ownExaltLord && ownExaltLord !== body && ownExaltLord !== disp) {
      const oelG = chart.grahas[ownExaltLord];
      if (KENDRAS.has(oelG.wholeSignHouse) || KENDRAS.has(houseOffset(moonSign, oelG.signIndex))) {
        reasonsRu.push(`управитель знака экзальтации ${GRAHA_LABELS[ownExaltLord].ru} в кендре`);
        reasonsEn.push(`exaltation-sign lord ${GRAHA_LABELS[ownExaltLord].en} in a kendra`);
        if (!supportGrahas.includes(ownExaltLord)) supportGrahas.push(ownExaltLord);
        supportSigns.push(oelG.signIndex);
      }
    }

    if (disp !== body && dispG.signIndex === g.signIndex) {
      reasonsRu.push(`соединение с диспозитором ${GRAHA_LABELS[disp].ru}`);
      reasonsEn.push(`conjunct dispositor ${GRAHA_LABELS[disp].en}`);
      if (!supportGrahas.includes(disp)) supportGrahas.push(disp);
      supportSigns.push(dispG.signIndex);
    } else if (disp !== body && castsFullAspect(disp, dispG.signIndex, g.signIndex, ketuAspects)) {
      reasonsRu.push(`диспозитор ${GRAHA_LABELS[disp].ru} аспектирует планету`);
      reasonsEn.push(`dispositor ${GRAHA_LABELS[disp].en} aspects the planet`);
      if (!supportGrahas.includes(disp)) supportGrahas.push(disp);
      supportSigns.push(dispG.signIndex);
    }

    if (disp !== body && isParivartanaPair(body, g.signIndex, disp, dispG.signIndex)) {
      reasonsRu.push(`обмен знаками с диспозитором ${GRAHA_LABELS[disp].ru}`);
      reasonsEn.push(`sign exchange with dispositor ${GRAHA_LABELS[disp].en}`);
      if (!supportGrahas.includes(disp)) supportGrahas.push(disp);
      supportSigns.push(dispG.signIndex);
    }

    if (getVargaSignDignity(body, chart.vargas.D9.grahas[body].signIndex) === 'exalted') {
      reasonsRu.push('экзальтация в D-9 (Навамше)');
      reasonsEn.push('exalted in D-9 (Navamsha)');
    }

    if (reasonsRu.length > 0) {
      const isNbry =
        reasonsRu.length >= 2 || KENDRAS.has(g.wholeSignHouse) || TRIKONAS.has(g.wholeSignHouse);
      out.push({
        id: `d1_neecha_bhanga_${body}`,
        knowledgeId: 'yoga.neecha_bhanga',
        lens: 'D1',
        category: 'bhanga',
        tone: 'benefic',
        strength: 'full',
        reliability: 'classical_shloka',
        nameRu: isNbry
          ? `Ничабханга Раджа-йога (${GRAHA_LABELS[body].ru})`
          : `Ничабханга — отмена падения (${GRAHA_LABELS[body].ru})`,
        nameEn: isNbry
          ? `Neecha Bhanga Raja Yoga (${GRAHA_LABELS[body].en})`
          : `Neecha Bhanga (${GRAHA_LABELS[body].en})`,
        sanskritIast: isNbry ? 'Nīcabhaṅga Rāja Yoga' : 'Nīcabhaṅga',
        grahas: supportGrahas,
        signs: uniqueSigns(supportSigns),
        houses: uniqueHouses(supportGrahas.map((gr) => chart.grahas[gr].wholeSignHouse)),
        links: [],
        modifiers: reasonsRu.map((r, idx) => ({
          code: `nb_${idx}`,
          impact: 'boost' as const,
          labelRu: `Условие отмены: ${r}`,
          labelEn: `Cancellation factor: ${reasonsEn[idx]!}`,
        })),
        explanationRu: `Падение ${GRAHA_LABELS[body].ru} в знаке ${rashiLabel(g.signIndex, 'ru')} (${g.wholeSignHouse}д) компенсировано: ${reasonsRu.join('; ')}.`,
        explanationEn: `Debilitation of ${GRAHA_LABELS[body].en} in ${rashiLabel(g.signIndex, 'en')} (H${g.wholeSignHouse}) is cancelled: ${reasonsEn.join('; ')}.`,
        summaryRu: nbKe?.shortDef.ru ?? '',
        summaryEn: nbKe?.shortDef.en ?? '',
        sources: nbKe?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 7, verses: '26-30' }],
      });
    }
  }

  // 7. Budhaditya Yoga (Sun + Mercury conjunction)
  const gSun = chart.grahas.Sun;
  const gMer = chart.grahas.Mercury;
  if (gSun.signIndex === gMer.signIndex) {
    const budhaKe = getKnowledgeEntry('yoga.budhaditya');
    const sep = angularDistance(gSun.longitude, gMer.longitude);
    const mods: YogaModifier[] = [];
    if (sep < 3) {
      mods.push({
        code: 'deep_combust',
        impact: 'weaken',
        labelRu: `Глубокое сожжение Меркурия (Δ${sep.toFixed(1)}° < 3°)`,
        labelEn: `Mercury deeply combust (Δ${sep.toFixed(1)}° < 3°)`,
      });
    } else if (gMer.isCombust) {
      mods.push({
        code: 'mild_combust',
        impact: 'weaken',
        labelRu: `Меркурий в орбисе сожжения (Δ${sep.toFixed(1)}°)`,
        labelEn: `Mercury within combustion orb (Δ${sep.toFixed(1)}°)`,
      });
    }
    if (DUSTHANAS.has(gSun.wholeSignHouse)) {
      mods.push({
        code: 'dusthana_budhaditya',
        impact: 'weaken',
        labelRu: `Стоит в ${gSun.wholeSignHouse}-м доме (дустхана)`,
        labelEn: `Placed in dusthana House ${gSun.wholeSignHouse}`,
      });
    }
    out.push({
      id: 'd1_budhaditya',
      knowledgeId: 'yoga.budhaditya',
      lens: 'D1',
      category: 'sambandha',
      tone: 'accent',
      strength: mods.length > 0 ? 'modified' : 'full',
      reliability: 'classical_shloka',
      nameRu: 'Будхадитья-йога',
      nameEn: 'Budhaditya Yoga',
      sanskritIast: 'Budhāditya Yoga',
      grahas: ['Sun', 'Mercury'],
      signs: [gSun.signIndex],
      houses: [gSun.wholeSignHouse],
      links: [
        { kind: 'conjunction', fromSign: gSun.signIndex, toSign: gSun.signIndex, glyph: '☌' },
      ],
      modifiers: mods,
      explanationRu: `Соединение Солнца и Меркурия в ${gSun.wholeSignHouse}-м доме (${rashiLabel(gSun.signIndex, 'ru')}, дистанция ${sep.toFixed(1)}°).`,
      explanationEn: `Sun & Mercury conjunct in House ${gSun.wholeSignHouse} (${rashiLabel(gSun.signIndex, 'en')}, separation ${sep.toFixed(1)}°).`,
      summaryRu: budhaKe?.shortDef.ru ?? '',
      summaryEn: budhaKe?.shortDef.en ?? '',
      sources: budhaKe?.sources ?? [{ treatiseId: 'saravali', chapter: 15, verses: '11' }],
    });
  }

  // 8. Chandra-Mangala Yoga (Moon + Mars conjunction or mutual aspect)
  const gMoon = chart.grahas.Moon;
  const gMars = chart.grahas.Mars;
  const cmLink =
    gMoon.signIndex === gMars.signIndex
      ? 'conjunction'
      : isMutualAspect('Moon', gMoon.signIndex, 'Mars', gMars.signIndex, ketuAspects)
        ? 'mutual_aspect'
        : null;
  if (cmLink) {
    const cmKe = getKnowledgeEntry('yoga.chandra_mangala');
    const mods = collectMods(['Moon', 'Mars']);
    out.push({
      id: 'd1_chandra_mangala',
      knowledgeId: 'yoga.chandra_mangala',
      lens: 'D1',
      category: 'dhana',
      tone: 'benefic',
      strength: mods.some((m) => m.impact === 'weaken') ? 'modified' : 'full',
      reliability: 'classical_shloka',
      nameRu: 'Чандра-Мангала-йога',
      nameEn: 'Chandra-Mangala Yoga',
      sanskritIast: 'Candra-Maṅgala Yoga',
      grahas: ['Moon', 'Mars'],
      signs: uniqueSigns([gMoon.signIndex, gMars.signIndex]),
      houses: uniqueHouses([gMoon.wholeSignHouse, gMars.wholeSignHouse]),
      links: makeLink(cmLink, gMoon.signIndex, gMars.signIndex),
      modifiers: mods,
      explanationRu: `Луна (${gMoon.wholeSignHouse}д) и Марс (${gMars.wholeSignHouse}д) образуют ${sambandhaWord(cmLink, 'ru')}.`,
      explanationEn: `Moon (H${gMoon.wholeSignHouse}) & Mars (H${gMars.wholeSignHouse}) form a ${sambandhaWord(cmLink, 'en')}.`,
      summaryRu: cmKe?.shortDef.ru ?? '',
      summaryEn: cmKe?.shortDef.en ?? '',
      sources: cmKe?.sources ?? [{ treatiseId: 'brihat_jataka', chapter: 13, verses: '5' }],
    });
  }

  // 9. Guru-Chandala (Jupiter + Rahu or Ketu conjunction)
  const gJup = chart.grahas.Jupiter;
  for (const node of ['Rahu', 'Ketu'] as const) {
    const gNode = chart.grahas[node];
    if (gJup.signIndex === gNode.signIndex) {
      const gcKe = getKnowledgeEntry('yoga.guru_chandala');
      const gcMods = collectMods(['Jupiter']);
      const gcModified = gcMods.some((m) => m.impact === 'weaken' || m.impact === 'boost');
      out.push({
        id: `d1_guru_chandala_${node.toLowerCase()}`,
        knowledgeId: 'yoga.guru_chandala',
        lens: 'D1',
        category: 'dosha',
        tone: 'warn',
        strength: gcModified ? 'modified' : 'full',
        reliability: 'school_commentary',
        nameRu: `Гуру-Чандала (Юпитер + ${GRAHA_LABELS[node].ru})`,
        nameEn: `Guru-Chandala (Jupiter + ${GRAHA_LABELS[node].en})`,
        sanskritIast: 'Guru-Cāṇḍāla',
        grahas: ['Jupiter', node],
        signs: [gJup.signIndex],
        houses: [gJup.wholeSignHouse],
        links: [
          { kind: 'conjunction', fromSign: gJup.signIndex, toSign: gJup.signIndex, glyph: '☌' },
        ],
        modifiers: gcMods,
        explanationRu: `Юпитер и ${GRAHA_LABELS[node].ru} соединены в ${gJup.wholeSignHouse}-м доме (${rashiLabel(gJup.signIndex, 'ru')}).`,
        explanationEn: `Jupiter and ${GRAHA_LABELS[node].en} are conjunct in House ${gJup.wholeSignHouse} (${rashiLabel(gJup.signIndex, 'en')}).`,
        summaryRu: gcKe?.shortDef.ru ?? '',
        summaryEn: gcKe?.shortDef.en ?? '',
        sources: gcKe?.sources ?? [],
      });
    }
  }

  // 10. Graha Yuddha (Planetary War — elevate from core to visible D-1 feature!)
  const warKe = getKnowledgeEntry('status.graha_yuddha');
  for (const war of chart.planetaryWars) {
    const gW = chart.grahas[war.winner];
    out.push({
      id: `d1_war_${war.winner}_${war.loser}`,
      knowledgeId: 'status.graha_yuddha',
      lens: 'D1',
      category: 'dosha',
      tone: 'malefic',
      strength: 'full',
      reliability: 'classical_shloka',
      nameRu: `Граха-юддха: ${GRAHA_LABELS[war.winner].ru} vs ${GRAHA_LABELS[war.loser].ru}`,
      nameEn: `Graha Yuddha: ${GRAHA_LABELS[war.winner].en} vs ${GRAHA_LABELS[war.loser].en}`,
      sanskritIast: 'Graha Yuddha',
      grahas: [war.winner, war.loser],
      signs: [gW.signIndex],
      houses: [gW.wholeSignHouse],
      links: [{ kind: 'conjunction', fromSign: gW.signIndex, toSign: gW.signIndex, glyph: '☌' }],
      modifiers: [],
      explanationRu: `Планетная война в ${gW.wholeSignHouse}-м доме (${rashiLabel(gW.signIndex, 'ru')}): ${GRAHA_LABELS[war.winner].ru} побеждает ${GRAHA_LABELS[war.loser].ru} (Δ${war.separationDeg.toFixed(2)}°).`,
      explanationEn: `Planetary war in House ${gW.wholeSignHouse} (${rashiLabel(gW.signIndex, 'en')}): ${GRAHA_LABELS[war.winner].en} defeats ${GRAHA_LABELS[war.loser].en} (Δ${war.separationDeg.toFixed(2)}°).`,
      summaryRu: warKe?.shortDef.ru ?? '',
      summaryEn: warKe?.shortDef.en ?? '',
      sources: warKe?.sources ?? [{ treatiseId: 'surya_siddhanta', chapter: 7, verses: '18-23' }],
    });
  }

  // 11. Structural Sambandha links (Mutual Aspects & Tight Conjunctions < 5° not already covered)
  const coveredPairs = new Set<string>(
    out.filter((y) => y.grahas.length === 2).map((y) => [...y.grahas].sort().join('_')),
  );
  const mutKe = getKnowledgeEntry('yoga.sambandha_mutual_aspect');
  const conjKe = getKnowledgeEntry('yoga.sambandha_tight_conjunction');

  for (let i = 0; i < SEVEN_GRAHAS.length; i++) {
    for (let j = i + 1; j < SEVEN_GRAHAS.length; j++) {
      const a = SEVEN_GRAHAS[i]!;
      const b = SEVEN_GRAHAS[j]!;
      const key = [a, b].sort().join('_');
      if (coveredPairs.has(key)) continue;

      const gA = chart.grahas[a];
      const gB = chart.grahas[b];
      if (gA.signIndex === gB.signIndex) {
        const sep = angularDistance(gA.longitude, gB.longitude);
        if (sep <= 5) {
          coveredPairs.add(key);
          out.push({
            id: `d1_conj_${key}`,
            knowledgeId: 'yoga.sambandha_tight_conjunction',
            lens: 'D1',
            category: 'sambandha',
            tone: 'accent',
            strength: 'full',
            reliability: 'classical_shloka',
            nameRu: `Тесное соединение: ${GRAHA_LABELS[a].ru} + ${GRAHA_LABELS[b].ru}`,
            nameEn: `Tight Conjunction: ${GRAHA_LABELS[a].en} + ${GRAHA_LABELS[b].en}`,
            sanskritIast: 'Yuti',
            grahas: [a, b],
            signs: [gA.signIndex],
            houses: [gA.wholeSignHouse],
            links: [
              { kind: 'conjunction', fromSign: gA.signIndex, toSign: gA.signIndex, glyph: '☌' },
            ],
            modifiers: [],
            explanationRu: `${GRAHA_LABELS[a].ru} и ${GRAHA_LABELS[b].ru} соединены в ${gA.wholeSignHouse}-м доме (${rashiLabel(gA.signIndex, 'ru')}) в пределах ${sep.toFixed(1)}°.`,
            explanationEn: `${GRAHA_LABELS[a].en} and ${GRAHA_LABELS[b].en} are closely conjunct in House ${gA.wholeSignHouse} (${rashiLabel(gA.signIndex, 'en')}, Δ${sep.toFixed(1)}°).`,
            summaryRu: conjKe?.shortDef.ru ?? '',
            summaryEn: conjKe?.shortDef.en ?? '',
            sources: conjKe?.sources ?? [{ treatiseId: 'saravali', chapter: 15, verses: '1-3' }],
          });
        }
      } else if (isMutualAspect(a, gA.signIndex, b, gB.signIndex, ketuAspects)) {
        coveredPairs.add(key);
        out.push({
          id: `d1_mutual_${key}`,
          knowledgeId: 'yoga.sambandha_mutual_aspect',
          lens: 'D1',
          category: 'sambandha',
          tone: 'accent',
          strength: 'full',
          reliability: 'classical_shloka',
          nameRu: `Взаимный аспект: ${GRAHA_LABELS[a].ru} ↔ ${GRAHA_LABELS[b].ru}`,
          nameEn: `Mutual Aspect: ${GRAHA_LABELS[a].en} ↔ ${GRAHA_LABELS[b].en}`,
          sanskritIast: 'Paraspara Dṛṣṭi',
          grahas: [a, b],
          signs: [gA.signIndex, gB.signIndex],
          houses: uniqueHouses([gA.wholeSignHouse, gB.wholeSignHouse]),
          links: [
            { kind: 'mutual_aspect', fromSign: gA.signIndex, toSign: gB.signIndex, glyph: '↔' },
          ],
          modifiers: [],
          explanationRu: `${GRAHA_LABELS[a].ru} (${gA.wholeSignHouse}д) и ${GRAHA_LABELS[b].ru} (${gB.wholeSignHouse}д) видят друг друга полными аспектами.`,
          explanationEn: `${GRAHA_LABELS[a].en} (H${gA.wholeSignHouse}) and ${GRAHA_LABELS[b].en} (H${gB.wholeSignHouse}) cast mutual full aspects on each other.`,
          summaryRu: mutKe?.shortDef.ru ?? '',
          summaryEn: mutKe?.shortDef.en ?? '',
          sources: mutKe?.sources ?? [
            { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 26, verses: '2-5' },
          ],
        });
      }
    }
  }

  // 11b. Ketu's 5/7/9 full aspects (school option) can form a mutual-aspect
  // sambandha with any of the seven grahas. With `ketuAspects: false` Ketu
  // casts no aspect at all, so the chart and the yoga report stay consistent.
  if (ketuAspects) {
    const gKetu = chart.grahas.Ketu;
    for (const a of SEVEN_GRAHAS) {
      const gA = chart.grahas[a];
      if (gA.signIndex === gKetu.signIndex) continue;
      const key = [a, 'Ketu'].sort().join('_');
      if (coveredPairs.has(key)) continue;
      if (!isMutualAspect(a, gA.signIndex, 'Ketu', gKetu.signIndex, true)) continue;
      coveredPairs.add(key);
      out.push({
        id: `d1_mutual_${key}`,
        knowledgeId: 'yoga.sambandha_mutual_aspect',
        lens: 'D1',
        category: 'sambandha',
        tone: 'accent',
        strength: 'full',
        reliability: 'classical_shloka',
        nameRu: `Взаимный аспект: ${GRAHA_LABELS[a].ru} ↔ ${GRAHA_LABELS.Ketu.ru}`,
        nameEn: `Mutual Aspect: ${GRAHA_LABELS[a].en} ↔ ${GRAHA_LABELS.Ketu.en}`,
        sanskritIast: 'Paraspara Dṛṣṭi',
        grahas: [a, 'Ketu'],
        signs: [gA.signIndex, gKetu.signIndex],
        houses: uniqueHouses([gA.wholeSignHouse, gKetu.wholeSignHouse]),
        links: [
          { kind: 'mutual_aspect', fromSign: gA.signIndex, toSign: gKetu.signIndex, glyph: '↔' },
        ],
        modifiers: [],
        explanationRu: `${GRAHA_LABELS[a].ru} (${gA.wholeSignHouse}д) и ${GRAHA_LABELS.Ketu.ru} (${gKetu.wholeSignHouse}д) видят друг друга полными аспектами (Кету: 5/7/9 по настройке «аспекты Кету»).`,
        explanationEn: `${GRAHA_LABELS[a].en} (H${gA.wholeSignHouse}) and ${GRAHA_LABELS.Ketu.en} (H${gKetu.wholeSignHouse}) cast mutual full aspects on each other (Ketu 5/7/9 enabled by the “Ketu aspects” setting).`,
        summaryRu: mutKe?.shortDef.ru ?? '',
        summaryEn: mutKe?.shortDef.en ?? '',
        sources: mutKe?.sources ?? [
          { treatiseId: 'bphs', edition: 'sa-wikisource', chapter: 26, verses: '2-5' },
        ],
      });
    }
  }

  return out;
}
