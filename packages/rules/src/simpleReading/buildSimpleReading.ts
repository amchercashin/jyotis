import {
  ALL_GRAHAS,
  RASHIS,
  type CelestialBody,
  type DashaPeriod,
  type EnrichedGraha,
  type RashiIndex,
  type SevenGraha,
} from '@jyotish/core';
import { getSimpleNakshatraTheme } from './nakshatraThemes.ts';
import { castsFullAspect, getGrahaLabels, type RulesTerminology } from '../aspects.ts';
import { evaluateChartYogas } from '../evaluateChartYogas.ts';
import type { DetectedYoga } from '../types.ts';
import { GRAHA_PROFILES, HOUSE_PROFILES, RASHI_PROFILES, YOGA_PLAIN } from './dictionaries.ts';
import { GRAHA_IN_HOUSE } from './grahaInHouse.ts';
import { LORD_IN_HOUSE } from './lordInHouse.ts';
import {
  aspectsSourceRef,
  dedupeCitations,
  dignitySourceRef,
  gandantaSourceRef,
  grahaSourceRef,
  houseEvaluationSourceRef,
  houseLordInHouseSourceRef,
  houseSourceRef,
  makeCitation,
  nakshatraMuhurtaSourceRef,
  pickYogaCitations,
  rashiSourceRef,
  vimshottariSourceRef,
} from './sources.ts';
import type {
  SimpleCitation,
  SimpleDashaLevelReading,
  SimpleGrahaModifier,
  SimpleGrahaReading,
  SimpleHighlightChip,
  SimpleHighlightTag,
  SimpleHouseAspectNote,
  SimpleHouseOccupantNote,
  SimpleHouseReading,
  SimpleOverviewItem,
  SimpleReadingInput,
  SimpleReadingLocale,
  SimpleReadingResult,
  SimpleYogaCard,
} from './types.ts';

function angularDiffDeg(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function ordinalEn(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function formatHouseNum(house: number, locale: SimpleReadingLocale, prep = false): string {
  if (locale === 'ru') return prep ? `${house}-м доме` : `${house}-й дом`;
  return `${ordinalEn(house)} house`;
}

function formatSignLabel(
  signIndex: RashiIndex,
  locale: SimpleReadingLocale,
  terminology: RulesTerminology,
): string {
  const r = RASHIS[signIndex]!;
  if (terminology === 'sanskrit') return locale === 'ru' ? r.sanskritRu : r.sanskritEn;
  return locale === 'ru' ? r.ru : r.en;
}

function formatGraha(
  body: CelestialBody,
  locale: SimpleReadingLocale,
  terminology: RulesTerminology,
): string {
  return getGrahaLabels(terminology)[body][locale];
}

function joinList(items: readonly string[], locale: SimpleReadingLocale): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0]!;
  if (items.length === 2) return `${items[0]} ${locale === 'ru' ? 'и' : 'and'} ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} ${locale === 'ru' ? 'и' : 'and'} ${items[items.length - 1]}`;
}

function extractNeechaBhangaMap(
  d1Yogas: readonly DetectedYoga[],
): Map<CelestialBody, DetectedYoga> {
  const map = new Map<CelestialBody, DetectedYoga>();
  for (const y of d1Yogas) {
    if (y.knowledgeId !== 'yoga.neecha_bhanga' || y.strength === 'cancelled') continue;
    const target = y.grahas[0];
    if (target) map.set(target, y);
  }
  return map;
}

function extractParivartanaByHouse(
  d1Yogas: readonly DetectedYoga[],
): Map<number, { yoga: DetectedYoga; partnerHouse: number; grahas: readonly CelestialBody[] }> {
  const map = new Map<
    number,
    { yoga: DetectedYoga; partnerHouse: number; grahas: readonly CelestialBody[] }
  >();
  for (const y of d1Yogas) {
    if (y.knowledgeId !== 'yoga.parivartana' || y.houses.length < 2) continue;
    const hA = y.houses[0]!;
    const hB = y.houses[1]!;
    map.set(hA, { yoga: y, partnerHouse: hB, grahas: y.grahas });
    map.set(hB, { yoga: y, partnerHouse: hA, grahas: y.grahas });
  }
  return map;
}

function formatBhangaReasons(yoga: DetectedYoga, locale: SimpleReadingLocale): string {
  const raw = yoga.modifiers
    .map((m) => (locale === 'ru' ? m.labelRu : m.labelEn))
    .map((s) => s.replace(/^(Условие отмены|Cancellation condition):\s*/i, '').trim())
    .filter(Boolean);
  return joinList(raw.slice(0, 2), locale);
}

function buildYogaHeadline(
  yoga: DetectedYoga,
  locale: SimpleReadingLocale,
  terminology: RulesTerminology,
): string {
  const base = YOGA_PLAIN[yoga.knowledgeId]?.title[locale];
  const gName = (b: CelestialBody) => formatGraha(b, locale, terminology);
  if (yoga.knowledgeId === 'yoga.parivartana' && yoga.houses.length >= 2) {
    const hA = yoga.houses[0]!;
    const hB = yoga.houses[1]!;
    return locale === 'ru'
      ? `Обмен знаками между ${hA}-м и ${hB}-м домами (Паривартана)`
      : `Sign Exchange Between ${ordinalEn(hA)} & ${ordinalEn(hB)} Houses (Parivartana)`;
  }
  if (yoga.knowledgeId === 'yoga.neecha_bhanga' && yoga.grahas[0]) {
    const subject = gName(yoga.grahas[0]);
    return locale === 'ru'
      ? `Компенсация слабости · ${subject} (Ничабханга)`
      : `Compensated Debilitation · ${subject} (Neecha Bhanga)`;
  }
  if (yoga.knowledgeId === 'yoga.raja' && yoga.houses.length >= 2) {
    const housesLabel = yoga.houses.slice(0, 2).join('–');
    return locale === 'ru'
      ? `Сочетание роста и статуса · дома ${housesLabel} (Раджа-йога)`
      : `Elevation Link · Houses ${housesLabel} (Raja Yoga)`;
  }
  return base ?? (locale === 'ru' ? yoga.nameRu : yoga.nameEn);
}

function buildYogaPlainText(
  yoga: DetectedYoga,
  locale: SimpleReadingLocale,
  terminology: RulesTerminology,
): string {
  const ru = locale === 'ru';
  const gName = (b: CelestialBody) => formatGraha(b, locale, terminology);
  const template = YOGA_PLAIN[yoga.knowledgeId]?.plain[locale];

  if (
    yoga.knowledgeId === 'yoga.parivartana' &&
    yoga.grahas.length >= 2 &&
    yoga.houses.length >= 2
  ) {
    const [a, b] = yoga.grahas as [CelestialBody, CelestialBody];
    const [hA, hB] = yoga.houses as [number, number];
    const pA = HOUSE_PROFILES[hA]!;
    const pB = HOUSE_PROFILES[hB]!;
    const pairRu = `${gName(a)} и ${gName(b)} стоят в знаках друг друга, связывая темы ${hA}-го дома (${pA.title.ru}) и ${hB}-го дома (${pB.title.ru}). В классике это одна из самых крепких связок: обе сферы поддерживают и усиливают друг друга.`;
    const pairEn = `${gName(a)} and ${gName(b)} occupy each other’s signs, linking the ${ordinalEn(hA)} house (${pA.title.en}) and ${ordinalEn(hB)} house (${pB.title.en}). Classically this is one of the strongest chart connections, mutually reinforcing both areas.`;
    return ru ? pairRu : pairEn;
  }

  if (yoga.knowledgeId === 'yoga.neecha_bhanga' && yoga.grahas[0]) {
    const subject = gName(yoga.grahas[0]);
    const reasons = formatBhangaReasons(yoga, locale);
    if (ru) {
      return `${subject} стоит в непростом для себя знаке (падение), но в карте срабатывает классическая компенсация${reasons ? ` (${reasons})` : ''}. По традиции такие качества раскрываются не «на автомате», а через практику, опыт и зрелость.`;
    }
    return `${subject} sits in a challenging sign (debilitation), yet classical cancellation applies${reasons ? ` (${reasons})` : ''}. Traditionally, such qualities mature through experience and deliberate craft rather than effortless habit.`;
  }

  let text = template ?? (ru ? yoga.summaryRu : yoga.summaryEn);
  if (yoga.strength === 'modified') {
    const caveat = ru
      ? ' В этой карте сочетание действует с оговорками (часть участвующих планет ослаблена или близка к Солнцу), поэтому проявляется спокойнее и неравномернее.'
      : ' In this chart the combination carries caveats (an involved planet is weakened or close to the Sun), so its expression is more measured.';
    text += caveat;
  }
  return text;
}

function selectSimpleYogas(
  allYogas: readonly DetectedYoga[],
  d9Unstable: boolean,
  locale: SimpleReadingLocale,
  terminology: RulesTerminology,
): { readonly cards: readonly SimpleYogaCard[]; readonly hiddenD9Count: number } {
  const ru = locale === 'ru';
  let hiddenD9Count = 0;

  const eligible = allYogas.filter((y) => {
    if (y.strength === 'cancelled') return false;
    if (y.lens === 'D9') {
      if (d9Unstable) {
        hiddenD9Count += 1;
        return false;
      }
      // Even when D-9 is stable, keep Simple Mode free of technical D-9 clutter except Vargottama.
      if (y.knowledgeId !== 'yoga.d9_vargottama') return false;
    }
    if (
      y.knowledgeId === 'yoga.sambandha_mutual_aspect' ||
      y.knowledgeId === 'yoga.sambandha_tight_conjunction' ||
      y.knowledgeId === 'status.graha_yuddha'
    ) {
      return false;
    }
    return true;
  });

  const score = (y: DetectedYoga): number => {
    const base = YOGA_PLAIN[y.knowledgeId]?.priority ?? 45;
    const strengthBonus = y.strength === 'full' ? 20 : 0;
    const lensBonus = y.lens === 'D1' ? 6 : 0;
    return base + strengthBonus + lensBonus;
  };

  const sorted = [...eligible].sort((a, b) => score(b) - score(a));

  // Avoid repeating multiple Raja / Dhana / Neecha Bhanga cards of the exact same kind
  // (keep at most 1 per family, except Neecha Bhanga where 2 distinct planets can matter — cap total at 4).
  const picked: DetectedYoga[] = [];
  const seenFamilies = new Map<string, number>();
  for (const y of sorted) {
    if (picked.length >= 4) break;
    const family =
      y.knowledgeId === 'yoga.raja' ||
      y.knowledgeId === 'yoga.dhana' ||
      y.knowledgeId === 'yoga.viparita_raja'
        ? y.knowledgeId
        : y.id;
    const count = seenFamilies.get(family) ?? 0;
    if (count >= 1) continue;
    seenFamilies.set(family, count + 1);
    picked.push(y);
  }

  const cards: SimpleYogaCard[] = picked.map((yoga) => ({
    yoga,
    title: buildYogaHeadline(yoga, locale, terminology),
    badge:
      yoga.strength === 'full'
        ? ru
          ? 'выраженная'
          : 'clear'
        : ru
          ? 'с оговорками'
          : 'with caveats',
    plainText: buildYogaPlainText(yoga, locale, terminology),
    citations: pickYogaCitations(yoga.sources, locale, yoga.knowledgeId),
  }));

  return { cards, hiddenD9Count };
}

function buildGrahaModifiers(
  body: CelestialBody,
  g: EnrichedGraha,
  sunLon: number,
  bhanga: DetectedYoga | undefined,
  warPartner: CelestialBody | undefined,
  locale: SimpleReadingLocale,
  terminology: RulesTerminology,
): readonly SimpleGrahaModifier[] {
  const ru = locale === 'ru';
  const mods: SimpleGrahaModifier[] = [];
  const dignityCit = [makeCitation(dignitySourceRef(), locale, 'concept.dignity')];

  if (g.dignity === 'exalted') {
    mods.push({
      code: 'exalted',
      label: ru ? 'Сильное положение (экзальтация)' : 'Strong placement (exalted)',
      detail: ru
        ? 'Знак максимально раскрывает природные качества планеты: её тема обычно проявляется уверенно и заметно.'
        : 'This sign brings out the planet’s qualities at their strongest, supporting confident and clear expression.',
      tone: 'good',
      citations: dignityCit,
    });
  } else if (g.dignity === 'moolatrikona') {
    mods.push({
      code: 'moolatrikona',
      label: ru ? 'Опорный знак (мулатрикона)' : 'Core strength (moolatrikona)',
      detail: ru
        ? 'Планета занимает свой рабочий, конструктивный диапазон градусов и действует собранно и результативно.'
        : 'The planet occupies its constructive core range, acting with poise and dependable focus.',
      tone: 'good',
      citations: dignityCit,
    });
  } else if (g.dignity === 'own') {
    mods.push({
      code: 'own',
      label: ru ? 'В собственном знаке' : 'In its own sign',
      detail: ru
        ? 'Планета «у себя дома» и опирается на собственный ресурс — её сфера обычно держится стабильно.'
        : 'At home in its own sign, the planet relies on self-contained steadiness and natural coherence.',
      tone: 'good',
      citations: dignityCit,
    });
  } else if (g.dignity === 'debilitated') {
    if (bhanga) {
      const reasons = formatBhangaReasons(bhanga, locale);
      mods.push({
        code: 'debilitated_bhanga',
        label: ru
          ? 'Непростой знак с компенсацией (Ничабханга)'
          : 'Challenging sign, compensated (Neecha Bhanga)',
        detail: ru
          ? `Знак формально считается ослабленным (падение), но в карте есть классическая компенсация${reasons ? ` (${reasons})` : ''}. Тема не даётся на автомате, зато со временем крепнет через практику и нестандартный опыт.`
          : `Formally debilitated by sign, yet classical cancellation applies${reasons ? ` (${reasons})` : ''}. Its themes rarely run on autopilot, instead maturing steadily through hands-on experience.`,
        tone: 'neutral',
        citations: dedupeCitations([
          ...dignityCit,
          ...pickYogaCitations(bhanga.sources, locale, bhanga.knowledgeId),
        ]),
      });
    } else {
      mods.push({
        code: 'debilitated',
        label: ru ? 'Непростой знак (падение)' : 'Challenging sign (debilitated)',
        detail: ru
          ? 'Планете в этом знаке непривычно: её качества чаще требуют осознанного внимания и практики, а не складываются сами собой.'
          : 'In this sign the planet operates outside its comfort zone, calling for conscious cultivation rather than effortless habit.',
        tone: 'warn',
        citations: dignityCit,
      });
    }
  }

  if (g.isVargottama) {
    mods.push({
      code: 'vargottama',
      label: ru ? 'Устойчивость (Варготтама)' : 'High consistency (Vargottama)',
      detail: ru
        ? 'Планета попадает в один и тот же знак в основной карте D-1 и в Навамше D-9 — традиция приравнивает такую цельность к положению в собственном знаке.'
        : 'Occupying the same sign in both D-1 and D-9 Navamsha, tradition treats this steadiness as comparable to being in its own sign.',
      tone: 'good',
      citations: [],
    });
  }

  if (g.isCombust && body !== 'Sun') {
    const delta = angularDiffDeg(g.longitude, sunLon);
    const deltaStr = `${delta.toFixed(1)}°`;
    if (delta < 3) {
      mods.push({
        code: 'combust_deep',
        label: ru ? `Очень близко к Солнцу (${deltaStr})` : `Very close to the Sun (${deltaStr})`,
        detail: ru
          ? 'Глубокое сближение с Солнцем (сожжение): внешние проявления планеты часто уходят во внутренний план и требуют более спокойной, осознанной реализации.'
          : 'Deep combustion within 3° of the Sun turns the planet’s expression inward and calls for deliberate, unhurried cultivation.',
        tone: 'warn',
        citations: dignityCit,
      });
    } else if (body === 'Mercury') {
      mods.push({
        code: 'combust_mercury',
        label: ru ? `Рядом с Солнцем (${deltaStr})` : `Near the Sun (${deltaStr})`,
        detail: ru
          ? 'Меркурий попадает в формальный орбис сожжения, но для него соседство с Солнцем естественно, а на расстоянии больше 3° он сохраняет хорошую работоспособность.'
          : 'Mercury falls within the formal combustion orb, yet proximity to the Sun is common for Mercury and wider than 3° preserves solid clarity.',
        tone: 'neutral',
        citations: dignityCit,
      });
    } else {
      mods.push({
        code: 'combust_moderate',
        label: ru ? `В орбисе Солнца (${deltaStr})` : `Within Sun’s orb (${deltaStr})`,
        detail: ru
          ? 'Планета находится в орбисе сожжения, но не в самом центре (больше 3° от Солнца): её качества больше проявляются внутренне, однако не утрачиваются.'
          : 'Within the combustion orb yet more than 3° away from the Sun: expression leans inward without losing its underlying capacity.',
        tone: 'neutral',
        citations: dignityCit,
      });
    }
  }

  if (g.isRetrograde && body !== 'Rahu' && body !== 'Ketu') {
    mods.push({
      code: 'retrograde',
      label: ru ? 'Ретроградное движение' : 'Retrograde motion',
      detail: ru
        ? 'Видимое попятное движение: в джйотиш такая планета считается интенсивной и нестандартной — её темы чаще раскрываются через возвраты, переосмысление и свой темп.'
        : 'Apparent backward motion: in Jyotish a retrograde planet carries strong intensity, unfolding through revision, persistence, and a non-linear pace.',
      tone: 'neutral',
      citations: [],
    });
  }

  if (g.isGandanta) {
    mods.push({
      code: 'gandanta',
      label: ru ? 'Пограничная точка (Ганданта)' : 'Junction point (Gandanta)',
      detail: ru
        ? 'Планета стоит на стыке водного и огненного знака и накшатры — традиция отмечает эту зону как эмоционально и переходно чувствительную.'
        : 'Placed at a water-to-fire sign and nakshatra junction, traditionally noted as a sensitive transitional zone.',
      tone: 'warn',
      citations: [makeCitation(gandantaSourceRef(), locale, 'status.gandanta')],
    });
  }

  if (warPartner) {
    const partnerName = formatGraha(warPartner, locale, terminology);
    mods.push({
      code: 'graha_yuddha',
      label: ru
        ? `Сближение менее 1° с ${partnerName}`
        : `Tight conjunction (<1°) with ${partnerName}`,
      detail: ru
        ? 'Две планеты стоят вплотную друг к другу (Граха-юддха): их интересы тесно переплетены и могут конкурировать за внимание в делах этого дома.'
        : 'Two planets sit within 1° (planetary war): their agendas are tightly intertwined and may compete for priority in this house.',
      tone: 'warn',
      citations: [],
    });
  }

  return mods;
}

export function buildSimpleReading(input: SimpleReadingInput): SimpleReadingResult {
  const {
    chart,
    assessment = null,
    activeMahadasha = null,
    activeAntardasha = null,
    locale,
    terminology = 'localized',
  } = input;
  const ru = locale === 'ru';
  const yogas = input.yogas ?? evaluateChartYogas(chart, terminology);

  const gName = (b: CelestialBody) => formatGraha(b, locale, terminology);
  const sName = (s: RashiIndex) => formatSignLabel(s, locale, terminology);

  const d1Layer = assessment?.layers.find((l) => l.id === 'd1');
  const d9Layer = assessment?.layers.find((l) => l.id === 'd9');
  const d1Unstable = Boolean(d1Layer?.status === 'changes' || assessment?.riskLevel === 'high');
  const d9Unstable = Boolean(d9Layer?.status === 'changes');

  const lagnaSign = chart.lagna.signIndex;
  const lagnesh = RASHIS[lagnaSign]!.lord;
  const lagneshGraha = chart.grahas[lagnesh];
  const lagneshHouse = lagneshGraha.wholeSignHouse;

  const moon = chart.grahas.Moon;
  const sun = chart.grahas.Sun;
  const moonNakshatra = getSimpleNakshatraTheme(moon.nakshatra.index);

  const bhangaMap = extractNeechaBhangaMap(yogas.byLens.D1);
  const parivartanaByHouse = extractParivartanaByHouse(yogas.byLens.D1);

  const warPartnerByBody = new Map<CelestialBody, CelestialBody>();
  for (const w of chart.planetaryWars) {
    warPartnerByBody.set(w.winner, w.loser);
    warPartnerByBody.set(w.loser, w.winner);
  }

  // Count occupants by whole-sign house (1..12)
  const occupantsByHouse = new Map<number, CelestialBody[]>();
  for (let h = 1; h <= 12; h++) occupantsByHouse.set(h, []);
  for (const body of ALL_GRAHAS) {
    occupantsByHouse.get(chart.grahas[body].wholeSignHouse)!.push(body);
  }

  // Largest stellium (3+ planets in a single house)
  let topStellium: { house: number; bodies: readonly CelestialBody[] } | null = null;
  for (let h = 1; h <= 12; h++) {
    const bodies = occupantsByHouse.get(h)!;
    if (bodies.length < 3) continue;
    if (!topStellium || bodies.length > topStellium.bodies.length) {
      topStellium = { house: h, bodies };
    }
  }

  const { cards: selectedYogas, hiddenD9Count } = selectSimpleYogas(
    yogas.all,
    d9Unstable,
    locale,
    terminology,
  );

  // -------------------------------------------------------------------------
  // 1. Overview ("Карта простыми словами")
  // -------------------------------------------------------------------------
  const overview: SimpleOverviewItem[] = [];

  if (d1Unstable) {
    overview.push({
      id: 'time_caveat',
      kind: 'time_caveat',
      tone: 'caution',
      heading: ru ? 'Время рождения на границе знака' : 'Birth time near a sign boundary',
      text: ru
        ? 'В пределах выбранного коридора точности восходящий знак может смениться, а вместе с ним — и нумерация всех 12 домов. Ниже на первом месте стоят ориентиры по Луне и знакам планет, которые от минут почти не зависят; описания домов стоит читать как предварительные.'
        : 'Within the selected time margin, the rising sign — and therefore all 12 houses — can shift. Lunar and zodiac-sign themes below remain reliable, while house-based notes should be read as tentative.',
      citations: [],
    });
  }

  // Moon bullet (placed first when D-1 is unstable, otherwise after primary axis / stellium)
  const moonBhanga = bhangaMap.get('Moon');
  const moonProfile = RASHI_PROFILES[moon.signIndex];
  const moonHouseProf = HOUSE_PROFILES[moon.wholeSignHouse]!;
  let moonText = ru
    ? `Луна стоит в знаке ${sName(moon.signIndex)} (${moonProfile.elementAndModality.ru}) и в ${formatHouseNum(moon.wholeSignHouse, 'ru', true)} (${moonHouseProf.title.ru}). ${moonProfile.moonStyle.ru}`
    : `The Moon sits in ${sName(moon.signIndex)} (${moonProfile.elementAndModality.en}) in the ${formatHouseNum(moon.wholeSignHouse, 'en')} (${moonHouseProf.title.en}). ${moonProfile.moonStyle.en}`;
  if (moonNakshatra) {
    moonText += ru
      ? ` Накшатра ${moonNakshatra.ru} (символ: ${moonNakshatra.symbolRu}) добавляет темы: ${moonNakshatra.themeRu}.`
      : ` Nakshatra ${moonNakshatra.en} (symbol: ${moonNakshatra.symbolEn}) highlights ${moonNakshatra.themeEn}.`;
  }
  if (moon.dignity === 'debilitated' && moonBhanga) {
    const reasons = formatBhangaReasons(moonBhanga, locale);
    moonText += ru
      ? ` Хотя знак для Луны считается эмоционально непростым (падение), в карте есть компенсация — Ничабханга${reasons ? ` (${reasons})` : ''}, так что глубина переживаний со временем даёт устойчивость.`
      : ` Although this sign is emotionally demanding for the Moon (debilitation), Neecha Bhanga applies${reasons ? ` (${reasons})` : ''}, helping emotional intensity mature into steadiness.`;
  } else if (moon.dignity === 'exalted' || moon.dignity === 'own') {
    moonText += ru
      ? ' В этом знаке Луна сильна, что поддерживает естественное эмоциональное равновесие.'
      : ' The Moon is strong in this sign, supporting natural emotional steadiness.';
  }

  const moonBullet: SimpleOverviewItem = {
    id: 'moon',
    kind: 'moon',
    tone: 'neutral',
    focusGraha: 'Moon',
    focusHouse: moon.wholeSignHouse,
    heading: ru
      ? `Эмоциональный склад — Луна в ${sName(moon.signIndex)}`
      : `Emotional core — Moon in ${sName(moon.signIndex)}`,
    text: moonText,
    citations: dedupeCitations([
      makeCitation(rashiSourceRef(moon.signIndex), locale, 'concept.rashi'),
      ...(moonNakshatra
        ? [
            makeCitation(
              nakshatraMuhurtaSourceRef(moonNakshatra.muhurtaVerse),
              locale,
              `nakshatra.${moon.nakshatra.index}`,
            ),
          ]
        : []),
    ]),
  };

  // Primary axis bullet (Lagna + Lagnesha in house)
  const lagnaProfile = RASHI_PROFILES[lagnaSign];
  const lagneshHouseProf = HOUSE_PROFILES[lagneshHouse]!;
  const lagneshBhanga = bhangaMap.get(lagnesh);
  let axisText = ru
    ? `Восходящий знак ${sName(lagnaSign)} (${lagnaProfile.elementAndModality.ru}) задаёт общую манеру действий: ${lagnaProfile.lagnaStyle.ru.charAt(0).toLowerCase()}${lagnaProfile.lagnaStyle.ru.slice(1)} Его управитель (${gName(lagnesh)}) расположен в ${formatHouseNum(lagneshHouse, 'ru', true)}. ${LORD_IN_HOUSE[1]![lagneshHouse]!.ru}`
    : `Rising sign ${sName(lagnaSign)} (${lagnaProfile.elementAndModality.en}) sets the overall style: ${lagnaProfile.lagnaStyle.en.charAt(0).toLowerCase()}${lagnaProfile.lagnaStyle.en.slice(1)} Its ruler (${gName(lagnesh)}) stands in the ${formatHouseNum(lagneshHouse, 'en')}. ${LORD_IN_HOUSE[1]![lagneshHouse]!.en}`;
  if (lagneshGraha.dignity === 'debilitated' && lagneshBhanga) {
    axisText += ru
      ? ` Знак для ${GRAHA_PROFILES[lagnesh].ruGen} непростой, но в карте работает компенсация (Ничабханга), поэтому сила проявляется через практику и нестандартный путь.`
      : ` The sign is challenging for ${gName(lagnesh)}, yet Neecha Bhanga provides structural support, maturing these strengths through practice.`;
  } else if (lagneshGraha.dignity === 'exalted' || lagneshGraha.dignity === 'own') {
    axisText += ru
      ? ` Сильное положение ${GRAHA_PROFILES[lagnesh].ruGen} делает этот вектор заметной опорой всей карты.`
      : ` Strong dignity for ${gName(lagnesh)} makes this vector a dependable pillar of the chart.`;
  }

  const axisBullet: SimpleOverviewItem = {
    id: 'axis',
    kind: 'axis',
    tone: 'positive',
    focusGraha: lagnesh,
    focusHouse: lagneshHouse,
    heading: ru
      ? `Главный вектор карты — ${lagneshHouse}-й дом (${lagneshHouseProf.title.ru})`
      : `Primary focus — ${ordinalEn(lagneshHouse)} house (${lagneshHouseProf.title.en})`,
    text: axisText,
    citations: dedupeCitations([
      makeCitation(rashiSourceRef(lagnaSign), locale, 'concept.lagna'),
      makeCitation(houseLordInHouseSourceRef(1, lagneshHouse), locale, 'concept.house_lordship'),
    ]),
  };

  const stelliumBullet: SimpleOverviewItem | null = topStellium
    ? {
        id: `stellium_${topStellium.house}`,
        kind: 'stellium',
        tone: 'positive',
        focusHouse: topStellium.house,
        heading: ru
          ? `Концентрация внимания — ${topStellium.bodies.length} планеты в ${topStellium.house}-м доме`
          : `Major concentration — ${topStellium.bodies.length} planets in the ${ordinalEn(topStellium.house)} house`,
        text: ru
          ? `В ${formatHouseNum(topStellium.house, 'ru', true)} (${HOUSE_PROFILES[topStellium.house]!.title.ru}) собрались сразу ${topStellium.bodies.length} планеты: ${joinList(topStellium.bodies.map(gName), 'ru')}. Такое скопление притягивает заметную часть энергии карты именно к этой сфере жизни.`
          : `The ${formatHouseNum(topStellium.house, 'en')} (${HOUSE_PROFILES[topStellium.house]!.title.en}) gathers ${topStellium.bodies.length} planets: ${joinList(topStellium.bodies.map(gName), 'en')}. A cluster like this naturally draws a major share of the chart’s focus into this area of life.`,
        citations: [makeCitation(houseSourceRef(topStellium.house), locale, 'concept.bhava')],
      }
    : null;

  if (d1Unstable) {
    overview.push(moonBullet, axisBullet);
    if (stelliumBullet) overview.push(stelliumBullet);
  } else {
    overview.push(axisBullet);
    if (stelliumBullet) overview.push(stelliumBullet);
    overview.push(moonBullet);
  }

  // -------------------------------------------------------------------------
  // 2. Triad plain-language meanings
  // -------------------------------------------------------------------------
  const triad = {
    lagna: {
      title: sName(lagnaSign),
      meaning: lagnaProfile.lagnaStyle[locale],
      secondary: ru
        ? `Управитель ${gName(lagnesh)} в ${lagneshHouse}-м доме (${HOUSE_PROFILES[lagneshHouse]!.title.ru}).`
        : `Ruler ${gName(lagnesh)} in ${ordinalEn(lagneshHouse)} house (${HOUSE_PROFILES[lagneshHouse]!.title.en}).`,
      citations: [makeCitation(rashiSourceRef(lagnaSign), locale, 'concept.lagna')],
    },
    moon: {
      title: sName(moon.signIndex),
      meaning: moonNakshatra
        ? ru
          ? `${moonProfile.moonStyle.ru} Накшатра ${moonNakshatra.ru} (${moonNakshatra.symbolRu}): ${moonNakshatra.themeRu}.`
          : `${moonProfile.moonStyle.en} ${moonNakshatra.en} (${moonNakshatra.symbolEn}): ${moonNakshatra.themeEn}.`
        : moonProfile.moonStyle[locale],
      citations: dedupeCitations([
        makeCitation(rashiSourceRef(moon.signIndex), locale, 'concept.rashi'),
        ...(moonNakshatra
          ? [
              makeCitation(
                nakshatraMuhurtaSourceRef(moonNakshatra.muhurtaVerse),
                locale,
                `nakshatra.${moon.nakshatra.index}`,
              ),
            ]
          : []),
      ]),
    },
    sun: {
      title: sName(sun.signIndex),
      meaning: GRAHA_IN_HOUSE.Sun[sun.wholeSignHouse]![locale],
      citations: [makeCitation(grahaSourceRef('Sun'), locale, 'concept.graha')],
    },
  };

  // -------------------------------------------------------------------------
  // 3. Conflict-aware highlight chips ("На что обратить внимание")
  // -------------------------------------------------------------------------
  const highlights: SimpleHighlightChip[] = [];
  for (const body of ALL_GRAHAS) {
    const g = chart.grahas[body];
    const bhanga = bhangaMap.get(body);
    const tags: SimpleHighlightTag[] = [];
    const summaryParts: string[] = [];

    if (g.dignity === 'exalted') {
      tags.push({ label: ru ? 'сильное положение' : 'exalted', tone: 'good' });
      summaryParts.push(ru ? 'сильное положение по знаку' : 'exalted by sign');
    } else if (g.dignity === 'moolatrikona') {
      tags.push({ label: ru ? 'мулатрикона (сильна)' : 'moolatrikona', tone: 'good' });
      summaryParts.push(ru ? 'опорный знак мулатриконы' : 'strong moolatrikona placement');
    } else if (g.dignity === 'own') {
      tags.push({ label: ru ? 'в своём знаке' : 'own sign', tone: 'good' });
      summaryParts.push(ru ? 'в собственном знаке' : 'in own sign');
    } else if (g.dignity === 'debilitated') {
      if (bhanga) {
        tags.push({
          label: ru ? 'ослаблена · компенсирована' : 'debilitated · compensated',
          tone: 'neutral',
        });
        summaryParts.push(
          ru ? 'падение компенсировано (Ничабханга)' : 'debilitation compensated (Neecha Bhanga)',
        );
      } else {
        tags.push({ label: ru ? 'ослаблена' : 'debilitated', tone: 'warn' });
        summaryParts.push(ru ? 'непростой знак (падение)' : 'challenging sign (debilitated)');
      }
    }

    if (g.isVargottama) {
      tags.push({ label: ru ? 'варготтама (устойчива)' : 'vargottama', tone: 'good' });
      summaryParts.push(ru ? 'устойчива в D-1 и D-9' : 'steady across D-1 and D-9');
    }

    if (g.isCombust && body !== 'Sun') {
      const delta = angularDiffDeg(g.longitude, sun.longitude);
      const isDeep = delta < 3;
      tags.push({
        label: ru
          ? isDeep
            ? `глубоко у Солнца (${delta.toFixed(1)}°)`
            : `рядом с Солнцем (${delta.toFixed(1)}°)`
          : isDeep
            ? `deeply combust (${delta.toFixed(1)}°)`
            : `near Sun (${delta.toFixed(1)}°)`,
        tone: isDeep ? 'warn' : 'neutral',
      });
      summaryParts.push(
        ru ? `в ${delta.toFixed(1)}° от Солнца` : `${delta.toFixed(1)}° from the Sun`,
      );
    }

    if (g.isRetrograde && body !== 'Rahu' && body !== 'Ketu') {
      tags.push({ label: ru ? 'ретроградная' : 'retrograde', tone: 'neutral' });
      summaryParts.push(ru ? 'ретроградное движение' : 'retrograde motion');
    }

    if (g.isGandanta) {
      tags.push({ label: ru ? 'ганданта' : 'gandanta', tone: 'warn' });
      summaryParts.push(ru ? 'стык водного и огненного знака' : 'water-fire sign junction');
    }

    if (tags.length > 0) {
      highlights.push({
        body,
        tags,
        summary: summaryParts.join(' · '),
      });
    }
  }

  // -------------------------------------------------------------------------
  // 4. Period reading (active Vimshottari Mahadasha & Antardasha)
  // -------------------------------------------------------------------------
  const describeDashaNode = (
    node: DashaPeriod | null,
    level: 'maha' | 'antar',
  ): SimpleDashaLevelReading | null => {
    if (!node) return null;
    const body = node.lord;
    const g = chart.grahas[body];
    const prof = GRAHA_PROFILES[body];
    const house = g.wholeSignHouse;
    const houseProf = HOUSE_PROFILES[house]!;
    const bhanga = bhangaMap.get(body);
    const ruled = prof.isNode ? [] : (chart.functionalNature.ruledHouses[body as SevenGraha] ?? []);

    const headline =
      level === 'maha'
        ? ru
          ? `Большой фон — период ${prof.ruGen}`
          : `Main backdrop — ${gName(body)} period`
        : ru
          ? `Текущий акцент — подпериод ${prof.ruGen}`
          : `Current focus — ${gName(body)} sub-period`;

    let detail = ru
      ? `Общий тон: ${prof.periodFlavor.ru}. `
      : `Overall tone: ${prof.periodFlavor.en}. `;

    if (prof.isNode) {
      const companions = (occupantsByHouse.get(house) ?? []).filter((b) => b !== body);
      const disp = RASHIS[g.signIndex]!.lord;
      const dispHouse = chart.grahas[disp].wholeSignHouse;
      if (ru) {
        detail += `У ${prof.ruGen} нет собственных домов, поэтому период прежде всего включает ${house}-й дом (${houseProf.title.ru})`;
        if (companions.length > 0) {
          detail += `, качества соседних планет (${joinList(companions.map(gName), 'ru')})`;
        }
        detail += ` и дела управителя знака — ${GRAHA_PROFILES[disp].ruGen} (${dispHouse}-й дом).`;
      } else {
        detail += `${gName(body)} owns no signs of its own, so this period primarily activates the ${ordinalEn(house)} house (${houseProf.title.en})`;
        if (companions.length > 0) {
          detail += `, nearby planets (${joinList(companions.map(gName), 'en')})`;
        }
        detail += `, and its sign ruler ${gName(disp)} (${ordinalEn(dispHouse)} house).`;
      }
    } else {
      const ruledText = ruled.map((h) => `${h}-го (${HOUSE_PROFILES[h]!.title.ru})`).join(' и ');
      const ruledTextEn = ruled
        .map((h) => `${ordinalEn(h)} (${HOUSE_PROFILES[h]!.title.en})`)
        .join(' and ');

      if (ru) {
        detail += `В вашей карте ${gName(body)} стоит в ${house}-м доме (${houseProf.title.ru})${
          ruled.length > 0 ? ` и отвечает за дела ${ruledText}` : ''
        } — именно эти сферы чаще выходят на первый план.`;
      } else {
        detail += `In this chart ${gName(body)} occupies the ${ordinalEn(house)} house (${houseProf.title.en})${
          ruled.length > 0 ? ` and governs the ${ruledTextEn}` : ''
        }, bringing those areas into focus.`;
      }
    }

    if (g.dignity === 'exalted' || g.dignity === 'own' || g.dignity === 'moolatrikona') {
      detail += ru
        ? ' Сильное положение планеты по знаку даёт периоду более ровную опору.'
        : ' Strong sign dignity supports steadier momentum during this period.';
    } else if (g.dignity === 'debilitated' && bhanga) {
      detail += ru
        ? ' Хотя знак непростой, в карте есть компенсация (Ничабханга): плоды периода чаще приходят после перестройки и практики.'
        : ' Although the sign is challenging, Neecha Bhanga supports gradual progress through practice and adaptation.';
    } else if (g.dignity === 'debilitated') {
      detail += ru
        ? ' Положение в непростом знаке просит чуть больше внимания к деталям и терпения.'
        : ' Placement in a challenging sign invites extra patience and careful pacing.';
    }

    const citations = dedupeCitations([
      makeCitation(vimshottariSourceRef(), locale, 'dasha.vimshottari'),
      makeCitation(houseSourceRef(house), locale, 'concept.bhava'),
    ]);

    return {
      lord: body,
      startDate: node.startDate,
      endDate: node.endDate,
      headline,
      detail,
      citations,
    };
  };

  const period = {
    mahadasha: describeDashaNode(activeMahadasha, 'maha'),
    antardasha: describeDashaNode(activeAntardasha, 'antar'),
  };

  // -------------------------------------------------------------------------
  // 5. On-demand Graha Inspector reading
  // -------------------------------------------------------------------------
  const getGrahaReading = (body: CelestialBody): SimpleGrahaReading => {
    const g = chart.grahas[body];
    const prof = GRAHA_PROFILES[body];
    const house = g.wholeSignHouse;
    const houseProf = HOUSE_PROFILES[house]!;
    const bhanga = bhangaMap.get(body);
    const ruled = prof.isNode ? [] : (chart.functionalNature.ruledHouses[body as SevenGraha] ?? []);
    const nak = getSimpleNakshatraTheme(g.nakshatra.index);

    let roleText: string;
    const citations: SimpleCitation[] = [
      makeCitation(grahaSourceRef(body), locale, 'concept.graha'),
      makeCitation(houseSourceRef(house), locale, 'concept.bhava'),
    ];

    if (prof.isNode) {
      const disp = RASHIS[g.signIndex]!.lord;
      const dispHouse = chart.grahas[disp].wholeSignHouse;
      const companions = (occupantsByHouse.get(house) ?? []).filter((b) => b !== body);
      if (ru) {
        roleText = `У ${prof.ruGen} нет собственных домов: узел действует через ${house}-й дом (${houseProf.title.ru}), через управителя знака ${sName(g.signIndex)} — ${GRAHA_PROFILES[disp].ruGen} (${dispHouse}-й дом)${
          companions.length > 0
            ? ` — и в связке с ${joinList(
                companions.map((c) => GRAHA_PROFILES[c].ruIns),
                'ru',
              )}`
            : ''
        }.`;
      } else {
        roleText = `${gName(body)} does not rule a sign of its own; it works through the ${ordinalEn(house)} house (${houseProf.title.en}), through ${sName(g.signIndex)}’s ruler ${gName(disp)} (${ordinalEn(dispHouse)} house)${
          companions.length > 0 ? `, and alongside ${joinList(companions.map(gName), 'en')}` : ''
        }.`;
      }
    } else if (body === lagnesh) {
      const otherRuled = ruled.filter((h) => h !== 1);
      const otherNoteRu =
        otherRuled.length > 0
          ? ` Также отвечает за ${otherRuled.map((h) => `${h}-й дом (${HOUSE_PROFILES[h]!.title.ru})`).join(' и ')}.`
          : '';
      const otherNoteEn =
        otherRuled.length > 0
          ? ` It also governs the ${otherRuled.map((h) => `${ordinalEn(h)} house (${HOUSE_PROFILES[h]!.title.en})`).join(' and ')}.`
          : '';
      roleText = ru
        ? `Главная планета восходящего знака (Лагнеша). ${LORD_IN_HOUSE[1]![house]!.ru}${otherNoteRu}`
        : `Primary ruler of the rising sign (Lagnesha). ${LORD_IN_HOUSE[1]![house]!.en}${otherNoteEn}`;
      citations.push(
        makeCitation(houseLordInHouseSourceRef(1, house), locale, 'concept.house_lordship'),
      );
    } else if (ruled.length > 0) {
      const primaryRuled = ruled[0]!;
      const ruledDesc = ru
        ? ruled.map((h) => `${h}-й дом (${HOUSE_PROFILES[h]!.title.ru})`).join(' и ')
        : ruled.map((h) => `${ordinalEn(h)} house (${HOUSE_PROFILES[h]!.title.en})`).join(' and ');
      roleText = ru
        ? `В вашей карте ${gName(body)} отвечает за ${ruledDesc} и приносит их в ${house}-й дом (${houseProf.title.ru}). ${LORD_IN_HOUSE[primaryRuled]![house]!.ru}`
        : `In this chart ${gName(body)} governs the ${ruledDesc} and links them with the ${ordinalEn(house)} house (${houseProf.title.en}). ${LORD_IN_HOUSE[primaryRuled]![house]!.en}`;
      citations.push(
        makeCitation(
          houseLordInHouseSourceRef(primaryRuled, house),
          locale,
          'concept.house_lordship',
        ),
      );
    } else {
      roleText = '';
    }

    const nakshatraLine = nak
      ? ru
        ? `Накшатра ${nak.ru} (пада ${g.pada}, символ: ${nak.symbolRu}) — тонкие мотивы: ${nak.themeRu}.`
        : `Nakshatra ${nak.en} (pada ${g.pada}, symbol: ${nak.symbolEn}) — subtle themes: ${nak.themeEn}.`
      : '';

    const modifiers = buildGrahaModifiers(
      body,
      g,
      sun.longitude,
      bhanga,
      warPartnerByBody.get(body),
      locale,
      terminology,
    );

    for (const m of modifiers) {
      for (const c of m.citations) citations.push(c);
    }

    return {
      body,
      house,
      signIndex: g.signIndex,
      archetype: prof.archetype[locale],
      placementText: GRAHA_IN_HOUSE[body][house]![locale],
      roleText,
      nakshatraLine,
      modifiers,
      citations: dedupeCitations(citations),
    };
  };

  // -------------------------------------------------------------------------
  // 6. On-demand 12-Houses Inspector reading
  // -------------------------------------------------------------------------
  const getHouseReading = (house: number): SimpleHouseReading => {
    const safeHouse = Math.max(1, Math.min(12, Math.round(house)));
    const signIndex = ((lagnaSign + safeHouse - 1) % 12) as RashiIndex;
    const ruler = RASHIS[signIndex]!.lord;
    const rulerGraha = chart.grahas[ruler];
    const rulerHouse = rulerGraha.wholeSignHouse;
    const houseProf = HOUSE_PROFILES[safeHouse]!;
    const occBodies = occupantsByHouse.get(safeHouse) ?? [];

    const emptyNote =
      occBodies.length === 0
        ? ru
          ? 'В этом доме нет планет — это совершенно нормально: планет в карте девять, а домов двенадцать. Пустой дом не означает «отсутствие сферы»; просто её оценивают прежде всего по управителю и взглядам (аспектам) других планет.'
          : 'No planets occupy this house — completely normal, since there are nine grahas across twelve houses. An empty house does not mean this area is missing; it is read primarily through its ruler and incoming aspects.'
        : null;

    const occupants: SimpleHouseOccupantNote[] = occBodies.map((body) => ({
      body,
      text: GRAHA_IN_HOUSE[body][safeHouse]![locale],
    }));

    const rulerBhanga = bhangaMap.get(ruler);
    let rulerText = LORD_IN_HOUSE[safeHouse]![rulerHouse]![locale];
    if (rulerGraha.dignity === 'exalted' || rulerGraha.dignity === 'own') {
      rulerText += ru
        ? ` Управитель (${gName(ruler)}) силён по знаку, что добавляет сфере устойчивости.`
        : ` Its ruler (${gName(ruler)}) is strong by sign, lending steadiness to this area.`;
    } else if (rulerGraha.dignity === 'debilitated' && rulerBhanga) {
      rulerText += ru
        ? ` Управитель (${gName(ruler)}) стоит в непростом знаке, но поддержан компенсацией (Ничабханга) — сфера крепнет через опыт.`
        : ` Its ruler (${gName(ruler)}) is debilitated yet supported by Neecha Bhanga, strengthening this area over time.`;
    } else if (rulerGraha.dignity === 'debilitated') {
      rulerText += ru
        ? ` Управитель (${gName(ruler)}) находится в ослабленном знаке, поэтому дела этого дома обычно требуют более осознанного внимания.`
        : ` Its ruler (${gName(ruler)}) is in a challenging sign, inviting more deliberate care in this area.`;
    }

    const parivartana = parivartanaByHouse.get(safeHouse);
    let parivartanaNote: string | null = null;
    if (parivartana) {
      const otherProf = HOUSE_PROFILES[parivartana.partnerHouse]!;
      parivartanaNote = ru
        ? `Особая связка: между ${safeHouse}-м и ${parivartana.partnerHouse}-м домами (${otherProf.title.ru}) действует взаимный обмен знаками (Паривартана) — эти две сферы заметно усиливают и поддерживают друг друга.`
        : `Notable link: a mutual sign exchange (Parivartana) connects the ${ordinalEn(safeHouse)} and ${ordinalEn(parivartana.partnerHouse)} houses (${otherProf.title.en}), reinforcing both areas together.`;
    }

    const ketuAspects = chart.config.ketuAspects !== false;
    const aspectingBodies = ALL_GRAHAS.filter((b) =>
      castsFullAspect(b, chart.grahas[b].signIndex, signIndex, ketuAspects),
    );
    const aspects: SimpleHouseAspectNote[] = aspectingBodies.map((body) => ({
      body,
      text: ru
        ? `${gName(body)} смотрит на этот дом из ${chart.grahas[body].wholeSignHouse}-го: ${GRAHA_PROFILES[body].aspectTone.ru}.`
        : `${gName(body)} aspects this house from the ${ordinalEn(chart.grahas[body].wholeSignHouse)}: ${GRAHA_PROFILES[body].aspectTone.en}.`,
    }));

    const citations: SimpleCitation[] = [
      makeCitation(houseSourceRef(safeHouse), locale, 'concept.bhava'),
      makeCitation(
        houseLordInHouseSourceRef(safeHouse, rulerHouse),
        locale,
        'concept.house_lordship',
      ),
    ];
    if (occBodies.length === 0) {
      citations.push(makeCitation(houseEvaluationSourceRef(), locale, 'concept.bhava'));
    }
    if (aspects.length > 0) {
      citations.push(makeCitation(aspectsSourceRef(), locale, 'concept.drishti'));
    }
    if (parivartana) {
      citations.push(...pickYogaCitations(parivartana.yoga.sources, locale, 'yoga.parivartana'));
    }

    return {
      house: safeHouse,
      signIndex,
      title: houseProf.title[locale],
      scope: houseProf.scope[locale],
      emptyNote,
      occupants,
      ruler,
      rulerHouse,
      rulerText,
      parivartanaNote,
      aspects,
      citations: dedupeCitations(citations),
    };
  };

  // -------------------------------------------------------------------------
  // 7. Reliability notes
  // -------------------------------------------------------------------------
  const reliabilityNote = d1Unstable
    ? ru
      ? 'Время рождения близко к смене восходящего знака: трактовки домов и управителей предварительны.'
      : 'Birth time is close to a rising-sign shift: house and lordship notes are tentative.'
    : null;

  const hiddenD9Note =
    d9Unstable && hiddenD9Count > 0 && d9Layer
      ? ru
        ? `Тонкости Навамши D-9 (${hiddenD9Count}) скрыты: ${d9Layer.detailRu.toLowerCase()}.`
        : `Navamsha D-9 details (${hiddenD9Count}) are hidden: ${d9Layer.detailEn.toLowerCase()}.`
      : null;

  return {
    d1Unstable,
    d9Unstable,
    reliabilityNote,
    hiddenD9Note,
    overview,
    triad,
    yogas: selectedYogas,
    highlights,
    period,
    getGrahaReading,
    getHouseReading,
  };
}
