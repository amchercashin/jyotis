import { useEffect, useId, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  ALL_GRAHAS,
  analyzeTransitInsights,
  calculateAshtakavarga,
  formatDms,
  type DashaPeriod,
  type FullChartResult,
  type SevenGraha,
  type TransitResult,
} from '@jyotish/core';
import { houseOffset } from '@jyotish/rules/aspects';
import {
  formatGrahaName,
  formatOrdinalEn,
  formatRashiName,
  formatRetroTableBadge,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { sharedComputeService, type EpheUpgradeStatus } from '../services/computeService.ts';
import type { EventTime } from '../hooks/useEventTime.ts';
import { resolveTransitSky } from '../utils/transitSky.ts';
import { AshtakavargaScore } from './AshtakavargaScore.tsx';
import { InfoPopover } from './InfoPopover.tsx';
import { Term } from './Term.tsx';
import { useTermContext } from './TermContext.tsx';
import './transits.css';

interface Props {
  chart: FullChartResult;
  chain: readonly DashaPeriod[];
  locale: Locale;
  terminology: TerminologyStyle;
  retroStyle: RetrogradeStyle;
  clock: EventTime;
  ephe: EpheUpgradeStatus;
  hint: boolean;
  dismiss: () => void;
  defaultOpen?: boolean;
}

function TransitTable({
  chart,
  chain,
  locale,
  terminology,
  retroStyle,
  sky,
}: Pick<Props, 'chart' | 'chain' | 'locale' | 'terminology' | 'retroStyle'> & {
  sky: TransitResult;
}) {
  const ru = locale === 'ru';
  const { bav, sav } = useMemo(() => calculateAshtakavarga(chart), [chart]);
  const insights = useMemo(() => analyzeTransitInsights(chart, sky), [chart, sky]);
  const insightByBody = useMemo(
    () => new Map(insights.grahas.map((g) => [g.body, g])),
    [insights.grahas],
  );
  const moon = chart.grahas.Moon.signIndex;
  const lagna = chart.lagna.signIndex;
  const retro = formatRetroTableBadge(retroStyle);
  const sade = insights.sadeSati;
  const tara = insights.tarabala;
  const chandra = insights.chandrabala;

  return (
    <div className="transit-body-stack">
      <div className="transit-insights-strip">
        <div
          className={`transit-insight-card ${
            sade.isActiveSadeSati ? 'is-warn' : sade.isActiveDhaiya ? 'is-mixed' : 'is-calm'
          }`}
        >
          <div className="ti-head">
            <Term id="concept.sade_sati">{ru ? 'Саде-Сати' : 'Sade Sati'}</Term>
            <strong>{ru ? sade.labelRu : sade.labelEn}</strong>
          </div>
          <p className="ti-desc">{ru ? sade.summaryRu : sade.summaryEn}</p>
          <div
            className="ti-sade-phases tabular"
            title={
              ru
                ? 'Окна — фактические входы Сатурна в знаки по эфемериде; ретроградные возвраты учтены, поэтому фазы могут перекрываться.'
                : 'Windows use real Saturn sign ingresses from the ephemeris; retrograde returns are included, so phases may overlap.'
            }
          >
            {sade.nearestCycleWindows.map((w, idx) => (
              <span
                key={w.phase}
                className={`ti-phase-pill ${w.isCurrent ? 'is-current' : ''}`}
                title={`${w.startDate} → ${w.endDate}${
                  w.source === 'mean_speed'
                    ? ru
                      ? ' · оценка по средней скорости (≈)'
                      : ' · mean-speed estimate (≈)'
                    : ''
                }`}
              >
                {idx + 1}: {formatRashiName(w.signIndex, locale, terminology)} (
                {w.source === 'mean_speed' ? '≈' : ''}
                {w.startDate.slice(0, 4)}–{w.endDate.slice(0, 4)})
              </span>
            ))}
          </div>
        </div>

        <div className="transit-insight-row">
          <div className={`transit-mini-badge tone-${tara.quality}`}>
            <span className="ti-mini-k">
              <Term id="concept.tarabala">{ru ? 'Тарабала' : 'Tarabala'}</Term>
            </span>
            <strong>
              {tara.number}. {ru ? tara.nameRu : tara.nameEn}
            </strong>
            <small>{ru ? tara.meaningRu : tara.meaningEn}</small>
          </div>
          <div className={`transit-mini-badge tone-${chandra.quality}`}>
            <span className="ti-mini-k">
              <Term id="concept.tarabala">{ru ? 'Чандрабала' : 'Chandrabala'}</Term>
            </span>
            <strong>
              {ru
                ? `${chandra.houseFromNatalMoon}-й от Луны`
                : `${formatOrdinalEn(chandra.houseFromNatalMoon)} from Moon`}
              {chandra.isChandrashtama ? (ru ? ' · Чандраштама' : ' · Chandrashtama') : ''}
            </strong>
            <small>{ru ? chandra.summaryRu : chandra.summaryEn}</small>
          </div>
        </div>

        {insights.doubleTransitSigns.length > 0 && (
          <div className="ti-double-transit">
            <span>
              {ru ? 'Двойной транзит Юпитер + Сатурн:' : 'Jupiter + Saturn double transit:'}
            </span>{' '}
            <strong>
              {insights.doubleTransitSigns
                .map(
                  (s) =>
                    `${formatRashiName(s, locale, terminology)} (${houseOffset(lagna, s)} ${ru ? 'дом' : 'h.'})`,
                )
                .join(' · ')}
            </strong>
          </div>
        )}
      </div>

      <table
        className="transit-table tabular"
        aria-label={ru ? 'Транзиты по карте рождения' : 'Transits over the birth chart'}
      >
        <thead>
          <tr>
            <th scope="col">
              <Term id="concept.graha">{ru ? 'Граха' : 'Graha'}</Term>
            </th>
            <th scope="col">
              <Term id="concept.rashi">{ru ? 'Знак' : 'Sign'}</Term>
            </th>
            <th scope="col">
              <Term id="chart.CHANDRA" contextNote={formatRashiName(moon, locale, terminology)}>
                {ru ? 'От Луны' : 'From Moon'}
              </Term>
            </th>
            <th scope="col">
              <Term id="concept.lagna" contextNote={formatRashiName(lagna, locale, terminology)}>
                {ru ? 'От лагны' : 'From Lagna'}
              </Term>
            </th>
            <th scope="col">
              <Term id="concept.bav" align="right">
                BAV
              </Term>
            </th>
            <th scope="col">
              <Term id="concept.sav" align="right">
                SAV
              </Term>
            </th>
            <th scope="col">
              <Term id="concept.kakshya" align="right">
                {ru ? 'Какшья' : 'Kakshya'}
              </Term>
            </th>
          </tr>
        </thead>
        <tbody>
          {ALL_GRAHAS.map((body) => {
            const { signIndex: sign, degreeInSign, isRetrograde } = sky.grahas[body];
            const isLord = chain[0]?.lord === body || chain[1]?.lord === body;
            const name = formatGrahaName(body, locale, terminology);
            const gi =
              body !== 'Rahu' && body !== 'Ketu'
                ? insightByBody.get(body as SevenGraha)
                : undefined;
            const kakshyaLordLabel = gi
              ? gi.kakshyaLord === 'Lagna'
                ? ru
                  ? 'Лагна'
                  : 'Lagna'
                : formatGrahaName(gi.kakshyaLord, locale, terminology)
              : '';
            return (
              <tr key={body}>
                <th scope="row">
                  {isLord ? (
                    <strong
                      title={
                        ru ? 'Управитель махадаши или антардаши' : 'Mahadasha or antardasha lord'
                      }
                    >
                      {name}
                    </strong>
                  ) : (
                    name
                  )}
                  {isRetrograde && (
                    <>
                      {' '}
                      <span title={ru ? 'Ретроградное движение' : 'Retrograde motion'}>
                        {retro}
                      </span>
                    </>
                  )}
                </th>
                <td>
                  {formatRashiName(sign, locale, terminology)}
                  <small>{formatDms(Math.min(30 - 1 / 3600, degreeInSign))}</small>
                </td>
                <td>{houseOffset(moon, sign)}</td>
                <td>{houseOffset(lagna, sign)}</td>
                <td>
                  {body === 'Rahu' || body === 'Ketu' ? (
                    '—'
                  ) : (
                    <AshtakavargaScore
                      chart={chart}
                      locale={locale}
                      terminology={terminology}
                      sign={sign}
                      planet={body}
                      score={bav[body][sign]!}
                    />
                  )}
                </td>
                <td>{sav[sign]}</td>
                <td className="transit-kakshya-cell">
                  {gi ? (
                    <span
                      className={`kakshya-pill ${gi.kakshyaBindu ? 'has-bindu' : 'no-bindu'}`}
                      title={
                        ru
                          ? `Какшья ${gi.kakshyaNumber}/8 (${kakshyaLordLabel}): ${gi.kakshyaBindu ? 'есть бинду (1)' : 'нет бинду (0)'}${gi.vedhaBlockers.length ? ` · Ведха от: ${gi.vedhaBlockers.map((b) => formatGrahaName(b, locale, terminology)).join(', ')}` : ''}`
                          : `Kakshya ${gi.kakshyaNumber}/8 (${kakshyaLordLabel}): ${gi.kakshyaBindu ? 'bindu present (1)' : 'no bindu (0)'}${gi.vedhaBlockers.length ? ` · Vedha by: ${gi.vedhaBlockers.map((b) => formatGrahaName(b, locale, terminology)).join(', ')}` : ''}`
                      }
                    >
                      {gi.kakshyaBindu ? '●' : '○'} {kakshyaLordLabel.slice(0, 3)}
                      {gi.vedhaBlockers.length > 0 && (
                        <span
                          className="vedha-tag"
                          title={ru ? 'Преграда Ведха' : 'Vedha obstruction'}
                        >
                          !V
                        </span>
                      )}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function TransitPanel({
  chart,
  chain,
  locale,
  terminology,
  retroStyle,
  clock,
  ephe,
  hint,
  dismiss,
  defaultOpen = false,
}: Props) {
  const ru = locale === 'ru';
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);
  const [showHelp, setShowHelp] = useState(false);
  const { openPedia } = useTermContext();
  const [retry, setRetry] = useState(0);
  const { targetJd, observer } = clock;
  const valid = targetJd !== null && targetJd >= chart.jdUt;
  // Match results to this exact request, including an upgrade from Moshier to DE441.
  const query = useMemo(
    () =>
      open && valid
        ? {
            request: { jdUt: targetJd, observer, config: chart.config },
            ephe,
            retry,
          }
        : null,
    [open, valid, targetJd, observer, chart.config, ephe, retry],
  );
  const [loaded, setLoaded] = useState<{
    query: NonNullable<typeof query>;
    sky: TransitResult | null;
  } | null>(null);
  useEffect(() => {
    if (!query) {
      setLoaded(null);
      return;
    }
    let active = true;
    void sharedComputeService.calcTransits(query.request).then(
      ({ result }) => {
        if (active) setLoaded({ query, sky: result });
      },
      () => {
        if (active) setLoaded({ query, sky: null });
      },
    );
    return () => {
      active = false;
    };
  }, [query]);
  if (!valid) return null;
  const sky = resolveTransitSky(query, loaded, chart.jdUt);
  const help = ru ? 'Как читать транзиты' : 'Reading transits';
  const retro = formatRetroTableBadge(retroStyle);
  const guide = ru
    ? `Дома считаем от Луны и лагны рождения. Жирным выделены управители двух старших периодов. ${retro} — ретроградность. Нажмите балл BAV для проверки. Методика в ⓘ.`
    : `Houses start from the natal Moon and ascendant. The two main period lords appear in bold. ${retro} marks retrograde motion. Select a BAV score to check it. See ⓘ for the method.`;
  return (
    <div className="transits">
      <div className="transit-head">
        <button
          type="button"
          className="transit-open"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          {ru ? 'Транзиты на дату события' : 'Transits at the event time'}
        </button>
        <InfoPopover
          title={help}
          ariaLabel={help}
          align="right"
          width={385}
          open={showHelp}
          onOpenChange={setShowHelp}
        >
          <p>{guide}</p>
          <p>
            {ru
              ? 'Знак и градусы относятся к моменту события. Используем те же настройки, что в натальной карте. В топоцентрическом режиме учитываем координаты места события. Начальный знак D-1 считаем первым, границы домов Бхава-чалит здесь не применяются.'
              : 'Signs and degrees refer to the event, using the natal calculation settings. Topocentric positions use the event location. The reference sign in D-1 counts as one. Bhava Chalit cusps do not apply here.'}
          </p>
          <p>
            {ru
              ? 'BAV — балл планеты в знаке транзита, SAV — сумма по семи планетам в этом знаке. Обе величины взяты из аштакаварги рождения до сокращений. Для Раху и Кету отдельных баллов нет.'
              : 'BAV is the planet’s score in its transit sign. SAV is the sum for seven planets in that sign. Both come from the natal ashtakavarga before reductions. Rahu and Ketu have no individual scores.'}
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setShowHelp(false);
              openPedia('concept.gochara');
            }}
          >
            {ru ? 'Гочара в Джйотишпедии' : 'Gochara in Jyotishpedia'}
          </button>
          <a
            className="av-source"
            target="_blank"
            rel="noreferrer"
            href="https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229368.html"
          >
            {ru ? 'Счёт от Луны · Брихат-самхита' : 'Counting from the Moon · Brihat Samhita'} 104.4
            ↗
          </a>
        </InfoPopover>
      </div>
      <div id={id} hidden={!open}>
        {open &&
          (sky === undefined ? (
            <div className="period-meta" role="status">
              {ru ? 'Расчёт транзитов…' : 'Calculating transits…'}
            </div>
          ) : sky === null ? (
            <div className="notice-warn" role="status">
              {ru
                ? 'Не удалось рассчитать транзиты на эту дату.'
                : 'Unable to calculate transits for this date.'}{' '}
              <button type="button" className="btn" onClick={() => setRetry((n) => n + 1)}>
                {ru ? 'Повторить' : 'Retry'}
              </button>
            </div>
          ) : (
            <>
              {hint && (
                <div className="pos-hint">
                  <span>{guide}</span>
                  <button type="button" onClick={dismiss}>
                    {ru ? 'Понятно' : 'Got it'}
                  </button>
                </div>
              )}
              {sky.ephemerisSource === 'moshier' && (
                <div className="period-meta" role="status">
                  {ru ? 'Приближённый расчёт · Moshier' : 'Approximate positions · Moshier'}
                </div>
              )}
              <TransitTable
                sky={sky}
                chart={chart}
                chain={chain}
                locale={locale}
                terminology={terminology}
                retroStyle={retroStyle}
              />
            </>
          ))}
      </div>
    </div>
  );
}
