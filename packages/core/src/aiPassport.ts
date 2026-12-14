import {
  ALL_GRAHAS,
  type CalendarSystem,
  type CelestialBody,
  type DashaYearLength,
} from '@jyotish/ephemeris-interface';
import { RASHIS, charaKarakas } from './zodiac.ts';
import {
  findActiveVimshottariChainFromSummary,
  jdUtToLocalDateTime,
  periodLocalTimeToJd,
} from './dasha.ts';
import { assessChartSensitivity } from './sensitivity.ts';
import { formatDms, type FullChartResult } from './chart.ts';
import { formatAyanamshaName } from './formats.ts';
import { calculateJaiminiSummary } from './jaimini.ts';
import { calculateShadbala } from './shadbala.ts';
import {
  calculateCharaMahadashas,
  calculateYoginiMahadashas,
  findActiveCharaChain,
  findActiveYoginiChain,
} from './altDashas.ts';

const GRAHA_LABEL: Record<
  CelestialBody,
  { ru: string; en: string; sanskritRu: string; sanskritEn: string }
> = {
  Sun: { ru: 'Солнце', en: 'Sun', sanskritRu: 'Сурья', sanskritEn: 'Surya' },
  Moon: { ru: 'Луна', en: 'Moon', sanskritRu: 'Чандра', sanskritEn: 'Chandra' },
  Mars: { ru: 'Марс', en: 'Mars', sanskritRu: 'Мангала', sanskritEn: 'Mangala' },
  Mercury: { ru: 'Меркурий', en: 'Mercury', sanskritRu: 'Будха', sanskritEn: 'Budha' },
  Jupiter: { ru: 'Юпитер', en: 'Jupiter', sanskritRu: 'Гуру', sanskritEn: 'Guru' },
  Venus: { ru: 'Венера', en: 'Venus', sanskritRu: 'Шукра', sanskritEn: 'Shukra' },
  Saturn: { ru: 'Сатурн', en: 'Saturn', sanskritRu: 'Шани', sanskritEn: 'Shani' },
  Rahu: { ru: 'Раху', en: 'Rahu', sanskritRu: 'Раху', sanskritEn: 'Rahu' },
  Ketu: { ru: 'Кету', en: 'Ketu', sanskritRu: 'Кету', sanskritEn: 'Ketu' },
};

const DIGNITY_LABEL = {
  ru: {
    localized: {
      exalted: 'Экзальтация',
      moolatrikona: 'Мулатрикона',
      own: 'Свой знак',
      debilitated: 'Падение',
      neutral: '',
    },
    sanskrit: {
      exalted: 'Учча',
      moolatrikona: 'Мулатрикона',
      own: 'Свакшетра',
      debilitated: 'Нича',
      neutral: '',
    },
  },
  en: {
    localized: {
      exalted: 'Exalted',
      moolatrikona: 'Moolatrikona',
      own: 'Own Sign',
      debilitated: 'Debilitated',
      neutral: '',
    },
    sanskrit: {
      exalted: 'Uccha',
      moolatrikona: 'Moolatrikona',
      own: 'Svakshetra',
      debilitated: 'Neecha',
      neutral: '',
    },
  },
} as const;

const DASHA_YEAR_LABEL: Record<DashaYearLength, { ru: string; en: string }> = {
  tropical_365_2425: { ru: '365.2425 дн.', en: '365.2425 days' },
  solar_360_deg: { ru: '360° солнечн.', en: '360° solar' },
  savana_360_days: { ru: '360 дн. (Савана)', en: '360 days (Savana)' },
  sidereal_365_25636: { ru: '365.25636 дн.', en: '365.25636 days' },
};

const PRESET_LABEL: Record<string, { ru: string; en: string }> = {
  classic_ru: {
    ru: 'Классика (Astro.Expert / Vedic-Horo)',
    en: 'Classic (Astro.Expert / Vedic-Horo)',
  },
  jhora_sjc: { ru: 'JHora / SJC', en: 'JHora / SJC' },
  custom: { ru: 'Пользовательский', en: 'Custom' },
};

const DASHA_LEVEL_LABEL = {
  ru: ['', 'Махадаша', 'Антардаша', 'Пратьянтардаша', 'Сукшмадаша', 'Пранадаша'],
  en: ['', 'Mahadasha', 'Antardasha', 'Pratyantardasha', 'Sookshmadasha', 'Pranadasha'],
} as const;

function englishOrdinal(n: number): string {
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

export function serializeChartForAi(
  chart: FullChartResult,
  meta: {
    name: string;
    localDateTime: string;
    locationName: string;
    utcOffsetMinutes: number;
    locale?: 'ru' | 'en';
    terminology?: 'localized' | 'sanskrit';
    nowJdUt?: number;
    calendar?: CalendarSystem;
    corridorMinutes?: number;
    eventLocalTime?: string;
    eventOffsetMinutes?: number;
    anonymize?: boolean;
    questionTemplate?: string;
    /** Необязательный список верифицированных йог со ссылками (из @jyotish/rules) */
    yogasSummary?: readonly string[];
  },
): string {
  const lang = meta.locale ?? 'ru';
  const style = meta.terminology ?? 'localized';
  const ru = lang === 'ru';
  const displayName = meta.anonymize
    ? ru
      ? 'Натив (обезличено)'
      : 'Native (Anonymized)'
    : meta.name;
  const offsetLabel = (minutes: number) => {
    const offSign = minutes >= 0 ? '+' : '-';
    const offSec = Math.round(Math.abs(minutes) * 60);
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      `UTC${offSign}${pad(Math.floor(offSec / 3600))}:${pad(Math.floor((offSec % 3600) / 60))}` +
      (offSec % 60 ? ':' + pad(offSec % 60) : '')
    );
  };
  const offStr = offsetLabel(meta.utcOffsetMinutes);
  const displayPlace = meta.anonymize ? offStr : `${meta.locationName} (${offStr})`;
  const fmtDeg = (d: number) => formatDms(d >= 0 && d < 30 ? Math.min(30 - 1 / 3600, d) : d);
  const karakas = charaKarakas(chart.grahas, chart.config.charaKarakaScheme);
  const calendar =
    meta.calendar === 'julian' ||
    (meta.calendar !== 'gregorian' && meta.localDateTime.slice(0, 10) < '1582-10-15')
      ? ru
        ? 'юлианский календарь'
        : 'Julian calendar'
      : ru
        ? 'григорианский календарь'
        : 'Gregorian calendar';

  const gName = (body: CelestialBody) => {
    const g = GRAHA_LABEL[body];
    if (style === 'sanskrit') return ru ? g.sanskritRu : g.sanskritEn;
    return ru ? g.ru : g.en;
  };

  const rName = (idx: number) => {
    const r = RASHIS[idx]!;
    if (style === 'sanskrit') return ru ? r.sanskritRu : r.sanskritEn;
    return ru ? r.ru : r.en;
  };

  const presetLabel = (PRESET_LABEL[chart.config.presetId] ?? PRESET_LABEL.custom)![lang];
  const ayanamshaLabel = formatAyanamshaName(chart.config.ayanamsha, lang);
  const nodesLabel =
    chart.config.nodeType === 'true'
      ? ru
        ? 'Истинные узлы'
        : 'True Nodes'
      : ru
        ? 'Средние узлы'
        : 'Mean Nodes';
  const dashaYearLabel = DASHA_YEAR_LABEL[chart.config.dashaYearLength][lang];
  const padaPrefix = ru ? 'п.' : 'p.';
  const varaSanskrit = ru ? chart.panchanga.vara.sanskritRu : chart.panchanga.vara.sanskritEn;
  const varaDisplay =
    style === 'sanskrit'
      ? `${varaSanskrit} (${chart.panchanga.vara[lang]})`
      : `${chart.panchanga.vara[lang]} (${varaSanskrit})`;

  const lines: string[] = [
    ru ? `# Паспорт карты Джйотиш (Swiss Ephemeris)` : `# Jyotish Chart Passport (Swiss Ephemeris)`,
    `- **${ru ? 'Карта' : 'Chart'}:** ${displayName}`,
    `- **${ru ? 'Дата/время' : 'Date/Time'}:** ${meta.localDateTime} · ${calendar} · ${displayPlace}`,
    ru
      ? `- **Настройки:** пресет «${presetLabel}», аянамша ${ayanamshaLabel} (${fmtDeg(chart.ayanamshaDeg)}), ${nodesLabel}, год даши ${dashaYearLabel}`
      : `- **Settings:** preset "${presetLabel}", ayanamsha ${ayanamshaLabel} (${fmtDeg(chart.ayanamshaDeg)}), ${nodesLabel}, dasha year ${dashaYearLabel}`,
    `- **${ru ? 'Лагна (D-1)' : 'Lagna (D-1)'}:** ${rName(chart.lagna.signIndex)} ${fmtDeg(chart.lagna.degreeInSign)} (${chart.lagna.nakshatra[lang]} ${padaPrefix}${chart.lagna.pada})`,
    ru
      ? `- **D-9 Лагна:** ${rName(chart.vargas.D9.lagnaSign)} | **D-10 Лагна:** ${rName(chart.vargas.D10.lagnaSign)}`
      : `- **D-9 Lagna:** ${rName(chart.vargas.D9.lagnaSign)} | **D-10 Lagna:** ${rName(chart.vargas.D10.lagnaSign)}`,
    `- **${ru ? 'Панчанга' : 'Panchanga'}:** ${chart.panchanga.tithi[lang]}, ${varaDisplay}, ${chart.panchanga.nakshatra.info[lang]} ${padaPrefix}${chart.panchanga.nakshatra.pada}, ${chart.panchanga.yoga[lang]}, ${chart.panchanga.karana[lang]}`,
    ru
      ? `- **Функционально:** Йогакарака: ${chart.functionalNature.yogakarakas.map(gName).join(', ') || 'нет'} | Мараки: ${chart.functionalNature.marakas.map(gName).join(', ')} | Бадхакеша (${chart.functionalNature.badhakaHouse}-й дом): ${gName(chart.functionalNature.badhakesha)}`
      : `- **Functional:** Yogakaraka: ${chart.functionalNature.yogakarakas.map(gName).join(', ') || 'none'} | Marakas: ${chart.functionalNature.marakas.map(gName).join(', ')} | Badhakesha (House ${chart.functionalNature.badhakaHouse}): ${gName(chart.functionalNature.badhakesha)}`,
  ];

  const roles = ALL_GRAHAS.flatMap((b) => (karakas[b] ? [karakas[b] + ' ' + gName(b)] : []));
  lines.push(
    `- **${ru ? 'Чара-караки' : 'Chara karakas'} (${chart.config.charaKarakaScheme}):** ${roles.join(', ')}`,
  );
  if (meta.corridorMinutes && chart.sensitivity) {
    const stability = assessChartSensitivity(chart.sensitivity, meta.corridorMinutes);
    lines.push(
      ru
        ? `- **Устойчивость при ±${meta.corridorMinutes} мин:** ${stability.summaryRu}`
        : `- **Birth time sensitivity ±${meta.corridorMinutes} min:** ${stability.summaryEn}`,
    );
  }

  if (chart.panchanga.gulika || chart.panchanga.mandi) {
    const parts: string[] = [];
    if (chart.panchanga.gulika) {
      parts.push(
        `${ru ? 'Гулика' : 'Gulika'}: ${rName(chart.panchanga.gulika.signIndex)} ${fmtDeg(chart.panchanga.gulika.degreeInSign)}`,
      );
    }
    if (chart.panchanga.mandi) {
      parts.push(
        `${ru ? 'Манди' : 'Mandi'}: ${rName(chart.panchanga.mandi.signIndex)} ${fmtDeg(chart.panchanga.mandi.degreeInSign)}`,
      );
    }
    lines.push(`- **${ru ? 'Упаграхи' : 'Upagrahas'}:** ${parts.join(' | ')}`);
  }

  if (chart.planetaryWars.length > 0) {
    lines.push(
      `- **${ru ? 'Граха-юддха (планетная война)' : 'Graha Yuddha (Planetary War)'}:** ${chart.planetaryWars
        .map((w) => `${gName(w.winner)} > ${gName(w.loser)} (Δ${w.separationDeg.toFixed(2)}°)`)
        .join('; ')}`,
    );
  }

  lines.push(
    '',
    ru
      ? `## Положения грах (D-1 / Чалит / D-9 / D-10)`
      : `## Graha Placements (D-1 / Chalit / D-9 / D-10)`,
    ru
      ? `| Граха | Знак D-1 | Град. | Дом | Чалит | D-9 | D-10 | Накшатра | Статусы |`
      : `| Graha | D-1 Sign | Deg | H | Ch | D-9 | D-10 | Nakshatra | Status |`,
    `| --- | --- | --- | --- | --- | --- | --- | --- | --- |`,
  );

  for (const body of ALL_GRAHAS) {
    const g = chart.grahas[body];
    const chalitH = chart.chalit.grahaChalitHouse[body];
    const d9Sign = rName(chart.vargas.D9.grahas[body].signIndex);
    const d10Sign = rName(chart.vargas.D10.grahas[body].signIndex);
    const flags = [
      g.isRetrograde && body !== 'Rahu' && body !== 'Ketu' ? 'R' : '',
      g.isStationary ? 'S' : '',
      g.isCombust ? (ru ? 'Сожж.' : 'Combust') : '',
      g.isGandanta ? (ru ? 'Ганданта' : 'Gandanta') : '',
      g.isVargottama ? (ru ? 'Варготтама' : 'Vargottama') : '',
      DIGNITY_LABEL[lang][style][g.dignity],
    ]
      .filter(Boolean)
      .join(', ');
    lines.push(
      `| ${gName(body)} | ${rName(g.signIndex)} | ${fmtDeg(g.degreeInSign)} | ${g.wholeSignHouse} | ${chalitH}${chalitH !== g.wholeSignHouse ? '*' : ''} | ${d9Sign} | ${d10Sign} | ${g.nakshatra[lang]} (${g.pada}) | ${flags || '—'} |`,
    );
  }

  const eventOffset = meta.eventOffsetMinutes ?? meta.utcOffsetMinutes;
  const periodDate = (jd: number) => jdUtToLocalDateTime(jd, eventOffset).dateTime;
  const target =
    meta.eventLocalTime !== undefined
      ? periodLocalTimeToJd(meta.eventLocalTime, eventOffset)
      : meta.nowJdUt;

  // ---------------------------------------------------------------------------
  // v2.2 calculations for the consultation result: Shadbala/Bhavabala, Jaimini
  // (karakas, Karakamsha, arudhas) and the active Chara/Yogini dasha chains.
  // These are read-only consumers of the verified core APIs; no formulas live
  // here. The status wording below is intentionally explicit: this is a BPHS 27
  // implementation with documented conventions, not a JHora parity claim.
  // ---------------------------------------------------------------------------
  const shadbala = calculateShadbala(chart);
  const jaimini = calculateJaiminiSummary(chart);
  const pctOf = (ratio: number) => Math.round(ratio * 100);
  const houseRu = (house: number) => `${house}-й дом`;
  const houseEn = (house: number) => `${englishOrdinal(house)} house`;

  lines.push(
    '',
    ru
      ? '## Шадбала и Бхавабала · БПХШ 27 с допущениями'
      : '## Shadbala & Bhavabala · BPHS 27 conventions',
    ru
      ? '**Статус:** реализация БПХШ 27 с зафиксированными допущениями; независимая сверка с JHora/экспертом не выполнялась — это не «паритет».'
      : '**Status:** BPHS 27 implementation with documented conventions; no independent JHora/expert cross-check was performed — this is not a parity claim.',
    ru
      ? '**Допущения:** Натонната — видимое время от местной полуночи; Дриг и Бхава-дришти — единое правило: четверти ± плюс полный аспект Меркурия/Юпитера (у малефичного Меркурия −0.25d + 0.75d); Аяна — приближение через sin δ.'
      : '**Conventions:** Natonnata = apparent time since local midnight; Drig & Bhava-drishti use one rule: quarter ± plus full Mercury/Jupiter aspect (malefic Mercury −0.25d + 0.75d); Ayana approximated via sin δ.',
    '',
    ru
      ? '### Шадбала (ранг · рупы / вирупы · норма БПХШ · % от нормы)'
      : '### Shadbala (rank · rupas / virupas · BPHS norm · % of norm)',
    ru
      ? '| Ранг | Граха | Стхана | Диг | Кала | Чешта | Найсаргика | Дриг | Итого, вирупы | Итого, рупы | Норма, рупы / вирупы | % нормы |'
      : '| Rank | Graha | Sthana | Dig | Kala | Cheshta | Naisargika | Drig | Total, virupas | Total, rupas | Norm, rupas / virupas | % of norm |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  );
  for (const g of shadbala.orderedGrahas) {
    lines.push(
      `| ${g.rank} | ${gName(g.body)} | ${g.sthana.total.toFixed(1)} | ${g.dig.toFixed(1)} | ${g.kala.total.toFixed(1)} | ${g.cheshta.toFixed(1)} | ${g.naisargika.toFixed(1)} | ${g.drig.toFixed(1)} | ${g.totalVirupas.toFixed(1)} | ${g.totalRupas.toFixed(2)} | ${g.requiredRupas.toFixed(1)} / ${g.requiredVirupas} | ${pctOf(g.strengthRatio)}% |`,
    );
  }
  const strongestGraha = shadbala.orderedGrahas[0]!;
  const weakestGraha = shadbala.orderedGrahas[shadbala.orderedGrahas.length - 1]!;
  lines.push(
    ru
      ? `- **Сильнейшая граха:** #${strongestGraha.rank} ${gName(strongestGraha.body)} — ${strongestGraha.totalRupas.toFixed(2)} рупы (${strongestGraha.totalVirupas.toFixed(1)} вирупы), ${pctOf(strongestGraha.strengthRatio)}% от нормы БПХШ (${strongestGraha.requiredRupas.toFixed(1)} рупы / ${strongestGraha.requiredVirupas} вируп).`
      : `- **Strongest graha:** #${strongestGraha.rank} ${gName(strongestGraha.body)} — ${strongestGraha.totalRupas.toFixed(2)} rupas (${strongestGraha.totalVirupas.toFixed(1)} virupas), ${pctOf(strongestGraha.strengthRatio)}% of the BPHS norm (${strongestGraha.requiredRupas.toFixed(1)} rupas / ${strongestGraha.requiredVirupas} virupas).`,
    ru
      ? `- **Слабейшая граха:** #${weakestGraha.rank} ${gName(weakestGraha.body)} — ${weakestGraha.totalRupas.toFixed(2)} рупы (${weakestGraha.totalVirupas.toFixed(1)} вирупы), ${pctOf(weakestGraha.strengthRatio)}% от нормы БПХШ.`
      : `- **Weakest graha:** #${weakestGraha.rank} ${gName(weakestGraha.body)} — ${weakestGraha.totalRupas.toFixed(2)} rupas (${weakestGraha.totalVirupas.toFixed(1)} virupas), ${pctOf(weakestGraha.strengthRatio)}% of the BPHS norm.`,
  );

  const bhavasByRank = [...shadbala.bhavas].sort((a, b) => a.rank - b.rank);
  const topBhavas = bhavasByRank.slice(0, 3);
  const weakestBhava = bhavasByRank[bhavasByRank.length - 1]!;
  const bhavaLine = (b: (typeof bhavasByRank)[number]) =>
    `#${b.rank} ${ru ? houseRu(b.house) : houseEn(b.house)} — ${b.totalRupas.toFixed(2)} ${ru ? 'рупы' : 'rupas'} (${b.totalVirupas.toFixed(1)} ${ru ? 'вирупы' : 'virupas'})`;
  lines.push(
    '',
    ru
      ? '### Бхавабала (12 домов; рупы / вирупы; норма домов в БПХШ не задана)'
      : '### Bhavabala (12 houses; rupas / virupas; no BPHS norm is defined for houses)',
    ru
      ? `- **Сильнейшие дома:** ${topBhavas.map(bhavaLine).join('; ')}.`
      : `- **Strongest houses:** ${topBhavas.map(bhavaLine).join('; ')}.`,
    ru
      ? `- **Слабейший дом:** ${bhavaLine(weakestBhava)}.`
      : `- **Weakest house:** ${bhavaLine(weakestBhava)}.`,
    '',
    ru
      ? '| Ранг | Дом | Знак | Управитель | Рупы | Вирупы |'
      : '| Rank | House | Sign | Lord | Rupas | Virupas |',
    '| --- | --- | --- | --- | --- | --- |',
  );
  for (const b of bhavasByRank) {
    lines.push(
      `| ${b.rank} | ${b.house} | ${rName(b.signIndex)} | ${gName(b.lord)} | ${b.totalRupas.toFixed(2)} | ${b.totalVirupas.toFixed(1)} |`,
    );
  }

  const ak = jaimini.atmakaraka;
  const amk = jaimini.amatyakaraka;
  const dk = jaimini.darakaraka;
  const atAltDashaDate =
    target == null
      ? null
      : meta.eventLocalTime !== undefined
        ? ru
          ? `на дату ${meta.eventLocalTime.replace('T', ' ')} ${offsetLabel(eventOffset)}`
          : `at ${meta.eventLocalTime.replace('T', ' ')} ${offsetLabel(eventOffset)}`
        : ru
          ? `на ${periodDate(target).slice(0, 10)}`
          : `as of ${periodDate(target).slice(0, 10)}`;
  const strictArudha = chart.config.arudhaException === 'no_exception';
  const arudhaLine = (p: (typeof jaimini.arudhas)[number]) =>
    `${p.code} ${rName(p.signIndex)}${p.exceptionApplied ? '*' : ''}`;
  lines.push(
    '',
    ru
      ? '## Джаймини: караки, Каракамша, арудхи и Чара-даша'
      : '## Jaimini: karakas, Karakamsha, arudhas and Chara Dasha',
    ru
      ? `- **Караки:** AK (Атмакарака) — ${ak ? gName(ak) : '—'} · AmK (Аматьякарака) — ${amk ? gName(amk) : '—'} · DK (Даракарака) — ${dk ? gName(dk) : '—'}.`
      : `- **Karakas:** AK (Atmakaraka) — ${ak ? gName(ak) : '—'} · AmK (Amatyakaraka) — ${amk ? gName(amk) : '—'} · DK (Darakaraka) — ${dk ? gName(dk) : '—'}.`,
    ru
      ? `- **Каракамша (D-9):** ${jaimini.karakamshaSign !== null && jaimini.karakamshaHouseInD1 !== null ? `${rName(jaimini.karakamshaSign)} (${jaimini.karakamshaHouseInD1}-й дом от D-1 Лагны)` : '—'}.`
      : `- **Karakamsha (D-9):** ${jaimini.karakamshaSign !== null && jaimini.karakamshaHouseInD1 !== null ? `${rName(jaimini.karakamshaSign)} (${houseEn(jaimini.karakamshaHouseInD1)} from the D-1 Lagna)` : '—'}.`,
    ru
      ? `- **Арудха-лагна (AL):** ${rName(jaimini.arudhaLagna.signIndex)}${jaimini.arudhaLagna.exceptionApplied ? ' (исключение 1/7→10/4)' : ''} · **Упапада-лагна (UL):** ${rName(jaimini.upapadaLagna.signIndex)}${jaimini.upapadaLagna.exceptionApplied ? ' (исключение 1/7→10/4)' : ''}.`
      : `- **Arudha Lagna (AL):** ${rName(jaimini.arudhaLagna.signIndex)}${jaimini.arudhaLagna.exceptionApplied ? ' (1/7→10/4 exception)' : ''} · **Upapada Lagna (UL):** ${rName(jaimini.upapadaLagna.signIndex)}${jaimini.upapadaLagna.exceptionApplied ? ' (1/7→10/4 exception)' : ''}.`,
    ru
      ? strictArudha
        ? `- **Все 12 арудх (строго, без исключения 1/7):** ${jaimini.arudhas.map(arudhaLine).join(' · ')}.`
        : `- **Все 12 арудх (Парашара; * — исключение 1/7→10/4):** ${jaimini.arudhas.map(arudhaLine).join(' · ')}.`
      : strictArudha
        ? `- **All 12 arudhas (strict, no 1/7 exception):** ${jaimini.arudhas.map(arudhaLine).join(' · ')}.`
        : `- **All 12 arudhas (Parashara; * — 1/7→10/4 exception applied):** ${jaimini.arudhas.map(arudhaLine).join(' · ')}.`,
  );
  if (target != null && atAltDashaDate !== null) {
    const charaSummary = calculateCharaMahadashas(chart, 2);
    const charaChain = findActiveCharaChain(chart, charaSummary, target, eventOffset);
    const charaLevel = ru ? ['Махадаша', 'Антардаша'] : ['Mahadasha', 'Antardasha'];
    if (charaChain.length > 0) {
      lines.push(
        ru
          ? `- **Чара-даша (К.Н. Рао, ${atAltDashaDate}):** ${charaChain.map((p) => `${charaLevel[p.level - 1]}: ${rName(p.signIndex)} (${periodDate(p.startJd).slice(0, 10)} — ${periodDate(p.endJd).slice(0, 10)})`).join(' → ')}.`
          : `- **Chara Dasha (K.N. Rao, ${atAltDashaDate}):** ${charaChain.map((p) => `${charaLevel[p.level - 1]}: ${rName(p.signIndex)} (${periodDate(p.startJd).slice(0, 10)} — ${periodDate(p.endJd).slice(0, 10)})`).join(' → ')}.`,
      );
    } else {
      lines.push(
        ru
          ? `- **Чара-даша (К.Н. Рао, ${atAltDashaDate}):** активная цепочка не определена (дата вне двух 12-знаковых циклов).`
          : `- **Chara Dasha (K.N. Rao, ${atAltDashaDate}):** no active chain (date is outside two 12-sign cycles).`,
      );
    }

    const yoginiSummary = calculateYoginiMahadashas(chart, 3);
    const yoginiChain = findActiveYoginiChain(yoginiSummary, target, eventOffset);
    const yoginiLevel = ru
      ? ['Махадаша', 'Антардаша', 'Пратьянтардаша']
      : ['Mahadasha', 'Antardasha', 'Pratyantardasha'];
    if (yoginiChain.length > 0) {
      lines.push(
        ru
          ? `- **Йогини-даша (${atAltDashaDate}):** ${yoginiChain.map((p) => `${yoginiLevel[p.level - 1]}: ${p.yogini.ru} (${periodDate(p.startJd).slice(0, 10)} — ${periodDate(p.endJd).slice(0, 10)})`).join(' → ')}.`
          : `- **Yogini Dasha (${atAltDashaDate}):** ${yoginiChain.map((p) => `${yoginiLevel[p.level - 1]}: ${p.yogini.en} (${periodDate(p.startJd).slice(0, 10)} — ${periodDate(p.endJd).slice(0, 10)})`).join(' → ')}.`,
      );
    } else {
      lines.push(
        ru
          ? `- **Йогини-даша (${atAltDashaDate}):** активная цепочка не определена (дата вне трёх 36-летних циклов).`
          : `- **Yogini Dasha (${atAltDashaDate}):** no active chain (date is outside three 36-year cycles).`,
      );
    }
  }
  lines.push(
    ru
      ? `- **Методика и статус:** караки — схема из настроек карты; арудхи — ${strictArudha ? 'строго без исключения 1/7 (по настройке карты)' : 'Парашара с исключением 1/7→10/4 (по настройке карты)'}; Чара-даша — правило К.Н. Рао (12 равных АД; первая — следующий знак, последняя — знак МД; направление — по 9-му знаку от МД; БПХШ 51 иная). Независимая сверка с JHora/экспертом не выполнялась.`
      : `- **Method & status:** karakas use the chart setting scheme; arudhas use ${strictArudha ? 'strict Parashara without the 1/7 exception (per chart setting)' : 'Parashara with the 1/7→10/4 exception (per chart setting)'}; Chara Dasha uses the K.N. Rao rule (12 equal ADs; first = next sign, last = MD sign; direction from the 9th sign from the MD; BPHS 51 differs). No independent JHora/expert cross-check was performed.`,
  );

  const active =
    target == null
      ? []
      : findActiveVimshottariChainFromSummary(chart.vimshottari, chart.jdUt, target, 3);
  if (active.length > 0) {
    lines.push(
      '',
      meta.eventLocalTime
        ? `## ${ru ? 'Вимшоттари на дату' : 'Vimshottari at'} ${meta.eventLocalTime.replace('T', ' ')} ${offsetLabel(eventOffset)}`
        : (ru ? '## Текущие активные периоды Вимшоттари' : '## Active Vimshottari Periods (Now)') +
            ' · ' +
            offsetLabel(eventOffset),
      ...active.map(
        (p) =>
          `- **${DASHA_LEVEL_LABEL[lang][p.level]} — ${gName(p.lord)}:** ${periodDate(p.startJd)} — ${periodDate(p.endJd)}`,
      ),
    );
  } else if (meta.eventLocalTime !== undefined) {
    lines.push(
      '',
      ru
        ? 'Период для заданной даты не определён.'
        : 'No period is available for the selected date.',
    );
  }
  lines.push(
    '',
    (ru ? '## Вимшоттари-даша (Махадаши)' : '## Vimshottari Mahadashas') +
      ' · ' +
      offsetLabel(eventOffset),
  );
  for (const md of chart.vimshottari.mahadashas) {
    lines.push(
      `- **${gName(md.lord)}:** ${periodDate(md.startJd).slice(0, 10)} — ${periodDate(md.endJd).slice(0, 10)}`,
    );
  }

  if (meta.yogasSummary && meta.yogasSummary.length > 0) {
    lines.push(
      '',
      ru
        ? '## Йоги и связи, найденные по правилам программы'
        : '## Yogas and links detected by the program',
      ...meta.yogasSummary.map((line) => `- ${line}`),
    );
  }

  lines.push(
    '',
    ru ? '## Запрос' : '## Question',
    meta.questionTemplate ??
      (ru
        ? 'Опирайся строго на приведённые выше расчётные положения (не пересчитывай карту самостоятельно) и указывай ссылки на классические трактаты джйотиш (БПХШ, Пхаладипика, Саравали) там, где приводишь правила.'
        : 'Rely strictly on the verified positions above (do not recalculate the chart) and cite classical Jyotish treatises (BPHS, Phaladeepika, Saravali) whenever referencing rules.'),
  );

  lines.push(
    ru
      ? 'Разделяй данные карты и интерпретацию. Учитывай чувствительность ко времени рождения. Если не можешь проверить текст или номер шлоки, прямо укажи это. Не придумывай цитаты и источники.'
      : 'Separate chart data from interpretation. Consider birth time sensitivity. Flag any missing or unverified passage or verse number. Never invent quotations or sources.',
  );
  return lines.join('\n');
}
