import {
  ALL_GRAHAS,
  SEVEN_GRAHAS,
  getVargaSignDignity,
  type FullChartResult,
  type RashiIndex,
} from '@jyotish/core';
import { getKnowledgeEntry } from '@jyotish/knowledge';
import {
  getGrahaLabels,
  houseOffset,
  isParivartanaPair,
  rashiLabel as formatRashiLabel,
  uniqueHouses,
  type RulesTerminology,
} from '../aspects.ts';
import type { DetectedYoga } from '../types.ts';

/**
 * Особенности карты D-9 (Навамши) — строго астрологически корректные для дробной карты:
 * Варготтама (Лагна и грахи), усиление/падение в D-9 относительно D-1 и Паривартана в D-9.
 */
export function detectD9Features(
  chart: FullChartResult,
  terminology: RulesTerminology = 'localized',
): DetectedYoga[] {
  const GRAHA_LABELS = getGrahaLabels(terminology);
  const rashiLabel = (sign: RashiIndex, locale: 'ru' | 'en') =>
    formatRashiLabel(sign, locale, terminology);
  const out: DetectedYoga[] = [];
  const d9 = chart.vargas.D9;
  const vargKe = getKnowledgeEntry('yoga.d9_vargottama');
  const digKe = getKnowledgeEntry('yoga.d9_strength');
  const pariKe = getKnowledgeEntry('yoga.parivartana');

  // 1. Vargottama Lagna
  if (chart.lagna.isVargottama) {
    out.push({
      id: 'd9_vargottama_lagna',
      knowledgeId: 'yoga.d9_vargottama',
      lens: 'D9',
      category: 'varga_feature',
      tone: 'benefic',
      strength: 'full',
      reliability: 'classical_shloka',
      nameRu: 'Варготтама Лагна',
      nameEn: 'Vargottama Lagna',
      sanskritIast: 'Vargottama Lagna',
      grahas: [],
      signs: [d9.lagnaSign],
      houses: [1],
      links: [],
      modifiers: [],
      explanationRu: `Лагна сохраняет знак ${rashiLabel(d9.lagnaSign, 'ru')} и в D-1, и в D-9 — редкая цельность и устойчивость карты.`,
      explanationEn: `Lagna holds ${rashiLabel(d9.lagnaSign, 'en')} in both D-1 and D-9 — rare structural stability.`,
      summaryRu: vargKe?.shortDef.ru ?? '',
      summaryEn: vargKe?.shortDef.en ?? '',
      sources: vargKe?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 3, verses: '5-6' }],
    });
  }

  // 2. Vargottama Grahas
  for (const body of ALL_GRAHAS) {
    const g = chart.grahas[body];
    if (!g.isVargottama) continue;
    const sign = d9.grahas[body].signIndex;
    const h = d9.grahas[body].house;
    out.push({
      id: `d9_vargottama_${body}`,
      knowledgeId: 'yoga.d9_vargottama',
      lens: 'D9',
      category: 'varga_feature',
      tone: 'benefic',
      strength: 'full',
      reliability: 'classical_shloka',
      nameRu: `Варготтама: ${GRAHA_LABELS[body].ru}`,
      nameEn: `Vargottama: ${GRAHA_LABELS[body].en}`,
      sanskritIast: 'Vargottama',
      grahas: [body],
      signs: [sign],
      houses: [h],
      links: [],
      modifiers: [],
      explanationRu: `${GRAHA_LABELS[body].ru} занимает знак ${rashiLabel(sign, 'ru')} одновременно в D-1 и D-9 (${h}-й дом Навамши).`,
      explanationEn: `${GRAHA_LABELS[body].en} holds ${rashiLabel(sign, 'en')} in both D-1 and D-9 (Navamsha House ${h}).`,
      summaryRu: vargKe?.shortDef.ru ?? '',
      summaryEn: vargKe?.shortDef.en ?? '',
      sources: vargKe?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 3, verses: '5-6' }],
    });
  }

  // 3. Notable D-9 Dignity upgrades / drops vs D-1
  for (const body of SEVEN_GRAHAS) {
    const g = chart.grahas[body];
    if (g.isVargottama) continue;
    const d9Sign = d9.grahas[body].signIndex;
    const d9House = d9.grahas[body].house;
    const d9Dig = getVargaSignDignity(body, d9Sign);

    if (d9Dig === 'exalted' || (g.dignity === 'debilitated' && d9Dig === 'own')) {
      const recovered = g.dignity === 'debilitated';
      out.push({
        id: `d9_boost_${body}`,
        knowledgeId: 'yoga.d9_strength',
        lens: 'D9',
        category: 'varga_feature',
        tone: 'benefic',
        strength: 'full',
        reliability: 'school_commentary',
        nameRu: recovered
          ? `Усиление в D-9 (выход из падения): ${GRAHA_LABELS[body].ru}`
          : `Экзальтация в D-9: ${GRAHA_LABELS[body].ru}`,
        nameEn: recovered
          ? `D-9 Recovery from Debilitation: ${GRAHA_LABELS[body].en}`
          : `Exalted in D-9: ${GRAHA_LABELS[body].en}`,
        sanskritIast: d9Dig === 'exalted' ? 'Navāṁśa Ucca' : 'Navāṁśa Svakṣetra',
        grahas: [body],
        signs: [d9Sign],
        houses: [d9House],
        links: [],
        modifiers: [],
        explanationRu: `${GRAHA_LABELS[body].ru} в D-9 переходит в знак ${rashiLabel(d9Sign, 'ru')} (${d9Dig === 'exalted' ? 'экзальтация' : 'свой знак'}, ${d9House}-й дом D-9).`,
        explanationEn: `${GRAHA_LABELS[body].en} moves into ${rashiLabel(d9Sign, 'en')} in D-9 (${d9Dig === 'exalted' ? 'exalted' : 'own sign'}, D-9 House ${d9House}).`,
        summaryRu: digKe?.shortDef.ru ?? '',
        summaryEn: digKe?.shortDef.en ?? '',
        sources: digKe?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 3, verses: '4-7' }],
      });
    } else if (
      d9Dig === 'debilitated' &&
      (g.dignity === 'exalted' || g.dignity === 'own' || g.dignity === 'moolatrikona')
    ) {
      out.push({
        id: `d9_drop_${body}`,
        knowledgeId: 'yoga.d9_strength',
        lens: 'D9',
        category: 'varga_feature',
        tone: 'warn',
        strength: 'modified',
        reliability: 'school_commentary',
        nameRu: `Ослабление в D-9: ${GRAHA_LABELS[body].ru}`,
        nameEn: `D-9 Debilitation Contrast: ${GRAHA_LABELS[body].en}`,
        sanskritIast: 'Navāṁśa Nīca',
        grahas: [body],
        signs: [d9Sign],
        houses: [d9House],
        links: [],
        modifiers: [],
        explanationRu: `Сильная в D-1 планета ${GRAHA_LABELS[body].ru} попадает в падение в D-9 (${rashiLabel(d9Sign, 'ru')}, ${d9House}-й дом) — внешние результаты требуют бережной опоры.`,
        explanationEn: `Strong in D-1, ${GRAHA_LABELS[body].en} falls into debilitation in D-9 (${rashiLabel(d9Sign, 'en')}, House ${d9House}), calling for steady inner cultivation.`,
        summaryRu: digKe?.shortDef.ru ?? '',
        summaryEn: digKe?.shortDef.en ?? '',
        sources: digKe?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 3, verses: '4-7' }],
      });
    }
  }

  // 4. Parivartana (Sign Exchange) inside D-9
  for (let i = 0; i < SEVEN_GRAHAS.length; i++) {
    for (let j = i + 1; j < SEVEN_GRAHAS.length; j++) {
      const a = SEVEN_GRAHAS[i]!;
      const b = SEVEN_GRAHAS[j]!;
      const signA = d9.grahas[a].signIndex;
      const signB = d9.grahas[b].signIndex;
      if (!isParivartanaPair(a, signA, b, signB)) continue;
      const hA = houseOffset(d9.lagnaSign, signA);
      const hB = houseOffset(d9.lagnaSign, signB);
      out.push({
        id: `d9_parivartana_${a}_${b}`,
        knowledgeId: 'yoga.parivartana',
        lens: 'D9',
        category: 'parivartana',
        tone: 'accent',
        strength: 'full',
        reliability: 'school_commentary',
        nameRu: `Обмен знаками в D-9: ${GRAHA_LABELS[a].ru} ⇄ ${GRAHA_LABELS[b].ru}`,
        nameEn: `D-9 Sign Exchange: ${GRAHA_LABELS[a].en} ⇄ ${GRAHA_LABELS[b].en}`,
        sanskritIast: 'Navāṁśa Parivartana',
        grahas: [a, b],
        signs: [signA, signB],
        houses: uniqueHouses([hA, hB]),
        links: [{ kind: 'parivartana', fromSign: signA, toSign: signB, glyph: '⇄' }],
        modifiers: [],
        explanationRu: `В Навамше ${GRAHA_LABELS[a].ru} (${hA}д) и ${GRAHA_LABELS[b].ru} (${hB}д) стоят в знаках друг друга.`,
        explanationEn: `In Navamsha, ${GRAHA_LABELS[a].en} (H${hA}) and ${GRAHA_LABELS[b].en} (H${hB}) occupy each other’s signs.`,
        summaryRu: pariKe?.shortDef.ru ?? '',
        summaryEn: pariKe?.shortDef.en ?? '',
        sources: pariKe?.sources ?? [{ treatiseId: 'phaladeepika', chapter: 6, verses: '32-34' }],
      });
    }
  }

  return out;
}
