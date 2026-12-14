import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import * as core from '../src/index.ts';
import {
  PRESET_CLASSIC_RU,
  RASHIS,
  SEVEN_GRAHAS,
  YOGINI_ORDER,
  analyzeSadeSati,
  analyzeTransitInsights,
  calculateArudhaPadas,
  calculateChandrabala,
  calculateCharaMahadashas,
  calculateDrishtiVirupas,
  calculateFullChart,
  calculateJaiminiSummary,
  calculateShadbala,
  calculateTarabala,
  calculateTransits,
  calculateYoginiMahadashas,
  expandCharaAntardashas,
  expandYoginiSubPeriods,
  findActiveCharaChain,
  findActiveYoginiChain,
  getRashiDrishtiTargets,
  hasRashiDrishti,
  localToUtDateTime,
  type FullChartResult,
  type RashiIndex,
} from '../src/index.ts';
import { serializeChartForAi } from '../src/aiPassport.ts';

describe('v2.2 Core Modules — Jaimini, Shadbala/Bhavabala, Yogini & Chara Dashas, Transit Insights', () => {
  const provider = new SwissEphemerisWasmProvider();
  let putinChart: FullChartResult;
  let gandhiChart: FullChartResult;

  beforeAll(async () => {
    await provider.init();
    putinChart = calculateFullChart(
      provider,
      localToUtDateTime('1952-10-07T09:30:00', 180),
      { latitude: 59.9311, longitude: 30.3609 },
      PRESET_CLASSIC_RU,
      180,
    );
    gandhiChart = calculateFullChart(
      provider,
      localToUtDateTime('1869-10-02T07:12:00', 278),
      { latitude: 21.6417, longitude: 69.6293 },
      PRESET_CLASSIC_RU,
      278,
    );
  });

  afterAll(() => {
    provider.dispose();
  });

  describe('Jaimini: Rashi Drishti, Arudha Padas, Karakamsha', () => {
    it('Rashi Drishti is symmetric and every sign aspects exactly 3 other signs', () => {
      for (const r of RASHIS) {
        const targets = getRashiDrishtiTargets(r.index);
        expect(targets).toHaveLength(3);
        expect(targets).not.toContain(r.index);
        for (const t of targets) {
          expect(hasRashiDrishti(t, r.index)).toBe(true);
        }
      }
      // Classic examples: Aries(0) -> Leo(4), Scorpio(7), Aquarius(10)
      expect(getRashiDrishtiTargets(0)).toEqual([4, 7, 10]);
      // Taurus(1) -> Cancer(3), Libra(6), Capricorn(9)
      expect(getRashiDrishtiTargets(1)).toEqual([3, 6, 9]);
      // Gemini(2) -> Virgo(5), Sagittarius(8), Pisces(11)
      expect(getRashiDrishtiTargets(2)).toEqual([5, 8, 11]);
    });

    it('Arudha Padas apply Parashara 1st/7th exception (lord in 1st/7th -> 10th; lord in 4th/10th -> 4th)', () => {
      // Putin: Libra (6) rising, Venus in Libra (6, 1st house) -> AL shifts from 1st (Libra) to 10th (Cancer = 3)!
      const padas = calculateArudhaPadas(putinChart, 'parashara');
      expect(padas).toHaveLength(12);
      const al = padas[0]!;
      expect(al.code).toBe('AL');
      expect(al.houseSign).toBe(6);
      expect(al.lord).toBe('Venus');
      expect(al.lordSign).toBe(6);
      expect(al.exceptionApplied).toBe(true);
      expect(al.signIndex).toBe(3); // Cancer (10th from Libra)

      // Under strict rule without exception, AL remains Libra (6)
      const strictAl = calculateArudhaPadas(putinChart, 'strict')[0]!;
      expect(strictAl.exceptionApplied).toBe(false);
      expect(strictAl.signIndex).toBe(6);

      // Summary includes AK, Karakamsha in D-9, AL and UL
      const summary = calculateJaiminiSummary(putinChart);
      expect(summary.atmakaraka).toBe('Mercury'); // Mercury at ~29°58' Virgo
      expect(summary.karakamshaSign).toBe(putinChart.vargas.D9.grahas.Mercury.signIndex);
      expect(summary.upapadaLagna.code).toBe('UL');
      expect(summary.arudhasBySign.get(3)).toContain('AL');
    });
  });

  describe('Shadbala & Bhavabala (BPHS ch. 27)', () => {
    it('computes exact Graha Drishti virupas at classical house angles', () => {
      // Standard 7th house aspect (180°) = 60 virupas for all
      expect(calculateDrishtiVirupas('Sun', 180)).toBe(60);
      expect(calculateDrishtiVirupas('Sun', 60)).toBe(15); // 3rd = 1/4
      expect(calculateDrishtiVirupas('Sun', 90)).toBe(45); // 4th = 3/4
      expect(calculateDrishtiVirupas('Sun', 120)).toBe(30); // 5th = 1/2
      expect(calculateDrishtiVirupas('Sun', 150)).toBe(0); // 6th = 0
      // Special aspects = 60 virupas
      expect(calculateDrishtiVirupas('Saturn', 60)).toBe(60);
      expect(calculateDrishtiVirupas('Saturn', 270)).toBe(60);
      expect(calculateDrishtiVirupas('Jupiter', 120)).toBe(60);
      expect(calculateDrishtiVirupas('Jupiter', 240)).toBe(60);
      expect(calculateDrishtiVirupas('Mars', 90)).toBe(60);
      expect(calculateDrishtiVirupas('Mars', 210)).toBe(60);
    });

    it('computes finite, realistic Shadbala & Bhavabala for reference charts', () => {
      const sb = calculateShadbala(putinChart);
      expect(sb.orderedGrahas).toHaveLength(7);
      expect(sb.bhavas).toHaveLength(12);

      // All 7 grahas have finite virupas in realistic classical range (180..750)
      for (const body of SEVEN_GRAHAS) {
        const g = sb.grahas[body];
        expect(Number.isFinite(g.totalVirupas)).toBe(true);
        expect(g.totalVirupas).toBeGreaterThan(150);
        expect(g.totalVirupas).toBeLessThan(800);
        expect(g.totalRupas).toBeCloseTo(g.totalVirupas / 60, 1);
        expect(g.ishtaPhala).toBeGreaterThanOrEqual(0);
        expect(g.ishtaPhala).toBeLessThanOrEqual(60);
        expect(g.kashtaPhala).toBeGreaterThanOrEqual(0);
        expect(g.kashtaPhala).toBeLessThanOrEqual(60);
      }

      // Ranks 1..7 and 1..12 are unique bijections
      expect(sb.orderedGrahas.map((g) => g.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
      expect(new Set(sb.bhavas.map((b) => b.rank)).size).toBe(12);

      // Putin's Venus is in Libra (own/moolatrikona, 1st house = Kendradi 60) -> strong Sthana Bala
      expect(sb.grahas.Venus.sthana.kendradi).toBe(60);
      expect(sb.grahas.Venus.sthana.saptavargaja).toBeGreaterThan(100);

      // Gandhi's chart also computes cleanly
      const gSb = calculateShadbala(gandhiChart);
      expect(gSb.orderedGrahas[0]!.strengthRatio).toBeGreaterThan(0.9);
    });
  });

  describe('Yogini Dasha & Chara Dasha (K.N. Rao)', () => {
    it('starts Putin Yogini Dasha in Ulka (Saturn, 6y) from Krittika nakshatra and preserves 36y cycle', () => {
      // Putin Moon is in Krittika (#3, index 2): (2 + 3) % 8 = 5 -> Ulka (Saturn, 6y)
      const yogini = calculateYoginiMahadashas(putinChart, 3);
      expect(yogini.birthYogini.id).toBe('Ulka');
      expect(yogini.birthYogini.lord).toBe('Saturn');
      expect(yogini.balanceYearsAtBirth).toBeGreaterThan(0);
      expect(yogini.balanceYearsAtBirth).toBeLessThanOrEqual(6);
      expect(yogini.mahadashas).toHaveLength(24);

      // Sum of 8 full consecutive periods (indices 1..8) equals 36 years
      const cycleSum = yogini.mahadashas.slice(1, 9).reduce((acc, p) => acc + p.durationYears, 0);
      expect(cycleSum).toBeCloseTo(36, 5);

      // Sub-periods expand cleanly and active chain resolves on birth + 40 years
      const ads = expandYoginiSubPeriods(
        yogini.mahadashas[1]!,
        yogini.daysPerYear,
        putinChart.utcOffsetMinutes,
      );
      expect(ads).toHaveLength(8);
      expect(ads[0]!.yogini.id).toBe(YOGINI_ORDER[6]!.id); // Siddha
      const chain = findActiveYoginiChain(
        yogini,
        putinChart.jdUt + 40 * yogini.daysPerYear,
        putinChart.utcOffsetMinutes,
      );
      expect(chain).toHaveLength(3);
    });

    it('computes K.N. Rao Chara Dasha direction, sign durations, and 12 equal Antardashas', () => {
      // Putin Libra (6) rising -> 9th house is Gemini (2, direct) -> direct sequence Libra(6), Scorpio(7)...
      const chara = calculateCharaMahadashas(putinChart, 2);
      expect(chara.ninthSignFromLagna).toBe(2);
      expect(chara.direction).toBe('direct');
      expect(chara.mahadashas[0]!.signIndex).toBe(6); // Libra
      // Venus is in Libra (own sign) -> 12 years!
      expect(chara.mahadashas[0]!.durationYears).toBe(12);

      // Expand Libra MD -> 12 Antardashas of 1 year each, starting from Scorpio(7) and ending with Libra(6)
      const ads = expandCharaAntardashas(
        putinChart,
        chara.mahadashas[0]!,
        chara.daysPerYear,
        putinChart.utcOffsetMinutes,
      );
      expect(ads).toHaveLength(12);
      expect(ads[0]!.signIndex).toBe(7); // Scorpio
      expect(ads[11]!.signIndex).toBe(6); // Libra
      expect(ads[0]!.durationYears).toBeCloseTo(1, 6);

      const chain = findActiveCharaChain(
        putinChart,
        chara,
        putinChart.jdUt + 15 * chara.daysPerYear,
        putinChart.utcOffsetMinutes,
      );
      expect(chain).toHaveLength(2);
    });
  });

  describe('Transit Insights: Sade Sati, Tarabala, Chandrabala, Kakshya, Vedha', () => {
    it('classifies Sade Sati 3 phases and Dhaiya (4th & 8th from Moon)', () => {
      const moonSign: RashiIndex = 1; // Taurus
      expect(analyzeSadeSati(moonSign, 10, 0, 2460000).phase).toBe('rising_12th');
      expect(analyzeSadeSati(moonSign, 40, 1, 2460000).phase).toBe('peak_1st');
      expect(analyzeSadeSati(moonSign, 70, 2, 2460000).phase).toBe('setting_2nd');
      expect(analyzeSadeSati(moonSign, 130, 4, 2460000).phase).toBe('dhaiya_4th');
      expect(analyzeSadeSati(moonSign, 250, 8, 2460000).phase).toBe('dhaiya_8th');
      expect(analyzeSadeSati(moonSign, 310, 10, 2460000).phase).toBe('none');
    });

    it('computes Tarabala 9-cycle and Chandrabala Chandrashtama (8th)', () => {
      expect(calculateTarabala(2, 2).number).toBe(1); // Janma
      expect(calculateTarabala(2, 3).number).toBe(2); // Sampat
      expect(calculateTarabala(2, 3).quality).toBe('good');
      expect(calculateTarabala(2, 7).number).toBe(6); // Sadhana
      expect(calculateTarabala(2, 11).paryaya).toBe(2);

      const ch8 = calculateChandrabala(1, 8); // Taurus -> Sagittarius = 8th
      expect(ch8.isChandrashtama).toBe(true);
      expect(ch8.quality).toBe('caution');
      const ch11 = calculateChandrabala(1, 11); // Taurus -> Pisces = 11th
      expect(ch11.isGood).toBe(true);
    });

    it('analyzes live transit Kakshya bindus, Vedha, and Double Transit', () => {
      const jd2026 = provider.dateToJdUt(localToUtDateTime('2026-12-14T12:00:00', 180));
      const transit = calculateTransits(provider, {
        jdUt: jd2026,
        observer: { latitude: 59.9311, longitude: 30.3609 },
        config: PRESET_CLASSIC_RU,
      });
      const insights = analyzeTransitInsights(putinChart, transit);
      expect(insights.grahas).toHaveLength(7);
      for (const g of insights.grahas) {
        expect(g.kakshyaNumber).toBeGreaterThanOrEqual(1);
        expect(g.kakshyaNumber).toBeLessThanOrEqual(8);
        expect([0, 1]).toContain(g.kakshyaBindu);
        expect(g.bavPoints).toBeGreaterThanOrEqual(0);
        expect(g.bavPoints).toBeLessThanOrEqual(8);
      }
      expect(insights.sadeSati.nearestCycleWindows).toHaveLength(3);
    });
  });

  describe('AI passport: v2.2 consultation output', () => {
    const nowJd = 2461380.5; // 2026-12-06
    const meta = {
      name: 'Секретный Натив',
      localDateTime: '1952-10-07T09:30:00',
      locationName: 'Секретный Город',
      utcOffsetMinutes: 180,
      anonymize: true,
      nowJdUt: nowJd,
    } as const;

    it('is exported only from the ai-passport subpath, not from the main core barrel', () => {
      expect('serializeChartForAi' in core).toBe(false);
    });

    it('includes Shadbala/Bhavabala with units, ranks, norms and an honest status', () => {
      const md = serializeChartForAi(putinChart, meta);

      expect(md).toContain('## Шадбала и Бхавабала · БПХШ 27 с допущениями');
      expect(md).toContain(
        '**Статус:** реализация БПХШ 27 с зафиксированными допущениями; независимая сверка с JHora/экспертом не выполнялась — это не «паритет».',
      );
      expect(md).toContain('Натонната — видимое время от местной полуночи');
      expect(md).toContain('полный аспект Меркурия/Юпитера');
      expect(md).toContain('Аяна — приближение через sin δ');

      // Ranked Shadbala table: components + total rupas/virupas + BPHS norm + % of norm.
      expect(md).toContain('| Ранг | Граха | Стхана | Диг | Кала | Чешта | Найсаргика | Дриг |');
      expect(md).toContain(
        '| 1 | Венера | 215.3 | 26.8 | 157.7 | 17.6 | 42.9 | 48.3 | 508.5 | 8.48 | 5.5 / 330 | 154% |',
      );
      expect(md).toContain(
        '| 7 | Солнце | 87.0 | 42.5 | 120.9 | 22.9 | 60.0 | 14.8 | 348.2 | 5.80 | 6.5 / 390 | 89% |',
      );
      expect(md).toContain(
        '- **Сильнейшая граха:** #1 Венера — 8.48 рупы (508.5 вирупы), 154% от нормы БПХШ (5.5 рупы / 330 вируп).',
      );
      expect(md).toContain(
        '- **Слабейшая граха:** #7 Солнце — 5.80 рупы (348.2 вирупы), 89% от нормы БПХШ.',
      );

      // Bhavabala: top-3 + weakest and the full ranked 12-house table.
      expect(md).toContain('### Бхавабала (12 домов; рупы / вирупы; норма домов в БПХШ не задана)');
      expect(md).toContain(
        '- **Сильнейшие дома:** #1 1-й дом — 9.93 рупы (595.6 вирупы); #2 3-й дом — 9.46 рупы (567.6 вирупы); #3 12-й дом — 9.33 рупы (559.8 вирупы).',
      );
      expect(md).toContain('- **Слабейший дом:** #12 5-й дом — 4.96 рупы (297.7 вирупы).');
      expect(md).toContain('| 1 | 1 | Весы | Венера | 9.93 | 595.6 |');
      expect(md).toContain('| 12 | 5 | Водолей | Сатурн | 4.96 | 297.7 |');
    });

    it('includes Jaimini (AK, Karakamsha, AL/UL, arudhas) and active Chara/Yogini chains', () => {
      const md = serializeChartForAi(putinChart, meta);

      expect(md).toContain('## Джаймини: караки, Каракамша, арудхи и Чара-даша');
      expect(md).toContain(
        '- **Караки:** AK (Атмакарака) — Меркурий · AmK (Аматьякарака) — Юпитер · DK (Даракарака) — Марс.',
      );
      expect(md).toContain('- **Каракамша (D-9):** Дева (12-й дом от D-1 Лагны).');
      expect(md).toContain(
        '- **Арудха-лагна (AL):** Рак (исключение 1/7→10/4) · **Упапада-лагна (UL):** Близнецы (исключение 1/7→10/4).',
      );
      expect(md).toContain(
        '**Все 12 арудх (Парашара; * — исключение 1/7→10/4):** AL Рак* · A2 Козерог',
      );
      expect(md).toContain(
        '- **Чара-даша (К.Н. Рао, на 2026-12-06):** Махадаша: Дева (2018-10-07 — 2030-10-07) → Антардаша: Близнецы (2026-10-07 — 2027-10-07).',
      );
      expect(md).toContain(
        '- **Йогини-даша (на 2026-12-06):** Махадаша: Сиддха (2024-11-23 — 2031-11-24) → Антардаша: Санката (2026-04-04 — 2027-10-24) → Пратьянтардаша: Бхрамари (2026-11-11 — 2027-01-13).',
      );
      expect(md).toContain('Чара-даша — правило К.Н. Рао');
      expect(md).toContain('БПХШ 51 иная');
      expect(md).toContain('Независимая сверка с JHora/экспертом не выполнялась.');

      // Strict arudhaException config is reflected honestly in the passport.
      const strictChart = {
        ...putinChart,
        config: { ...putinChart.config, arudhaException: 'no_exception' as const },
      };
      const strictRu = serializeChartForAi(strictChart, meta);
      expect(strictRu).toContain('Все 12 арудх (строго, без исключения 1/7):');
      expect(strictRu).toContain('AL Весы ·');
      expect(strictRu).not.toContain('исключение 1/7→10/4');
      const strictEn = serializeChartForAi(strictChart, { ...meta, locale: 'en' });
      expect(strictEn).toContain('All 12 arudhas (strict, no 1/7 exception):');
      expect(strictEn).not.toMatch(/[А-Яа-яЁё]/);
    });

    it('respects anonymization for the new sections and resolves alt dashas on the event date', () => {
      const md = serializeChartForAi(putinChart, meta);
      expect(md).not.toContain('Секретный Натив');
      expect(md).not.toContain('Секретный Город');
      expect(md).toContain('Натив (обезличено)');

      const event = serializeChartForAi(putinChart, {
        ...meta,
        eventLocalTime: '2000-11-16T09:15',
        eventOffsetMinutes: 240,
      });
      expect(event).toContain('- **Чара-даша (К.Н. Рао, на дату 2000-11-16 09:15 UTC+04:00):**');
      expect(event).toContain('- **Йогини-даша (на дату 2000-11-16 09:15 UTC+04:00):**');
      expect(event).not.toContain('Секретный Натив');
      expect(event).not.toContain('Секретный Город');
    });

    it('keeps the English passport free of Cyrillic and localizes all new sections', () => {
      const en = serializeChartForAi(putinChart, {
        ...meta,
        locale: 'en',
        terminology: 'localized',
      });
      expect(en).toContain('## Shadbala & Bhavabala · BPHS 27 conventions');
      expect(en).toContain('this is not a parity claim');
      expect(en).toContain(
        '| 1 | Venus | 215.3 | 26.8 | 157.7 | 17.6 | 42.9 | 48.3 | 508.5 | 8.48 | 5.5 / 330 | 154% |',
      );
      expect(en).toContain('## Jaimini: karakas, Karakamsha, arudhas and Chara Dasha');
      expect(en).toContain(
        '- **Chara Dasha (K.N. Rao, as of 2026-12-06):** Mahadasha: Virgo (2018-10-07 — 2030-10-07) → Antardasha: Gemini (2026-10-07 — 2027-10-07).',
      );
      expect(en).toContain('- **Yogini Dasha (as of 2026-12-06):** Mahadasha: Siddha');
      expect(en).not.toMatch(/[А-Яа-яЁё]/);
    });
  });
});
