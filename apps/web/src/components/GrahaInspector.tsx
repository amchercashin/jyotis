import {
  RASHIS,
  SEVEN_GRAHAS,
  formatDms,
  type CelestialBody,
  type FullChartResult,
  type SevenGraha,
} from '@jyotish/core';
import {
  TERM_EXPLANATIONS,
  UI_TEXT,
  formatDignity,
  formatGrahaName,
  formatPanchadha,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';

interface GrahaInspectorProps {
  chart: FullChartResult;
  selectedGraha: CelestialBody | null;
  locale: Locale;
  terminology: TerminologyStyle;
}

export function GrahaInspector({
  chart,
  selectedGraha,
  locale,
  terminology,
}: GrahaInspectorProps) {
  const t = UI_TEXT[locale];
  const ex = TERM_EXPLANATIONS[locale];

  if (!selectedGraha) {
    return (
      <div>
        <div className="panel-title">
          {locale === 'ru' ? 'Инспектор и пояснения' : 'Inspector & Explanations'}
        </div>
        <p style={{ fontSize: 12.8, color: 'var(--muted)', margin: '0 0 10px' }}>
          {t.inspectorEmpty}
        </p>

        <div className="panel-title" style={{ marginTop: 14 }}>
          {locale === 'ru' ? 'Функционально для Лагны' : 'Functional Nature for Lagna'}
        </div>
        <div className="inspector-kv">
          <span style={{ color: 'var(--muted)' }}>
            {locale === 'ru' ? 'Йогакарака' : 'Yogakaraka'}
          </span>
          <strong>
            {chart.functionalNature.yogakarakas.length > 0
              ? chart.functionalNature.yogakarakas
                  .map((g) => formatGrahaName(g, locale, terminology))
                  .join(', ')
              : locale === 'ru'
                ? 'Нет'
                : 'None'}
          </strong>
          <span style={{ color: 'var(--muted)' }}>
            {locale === 'ru' ? 'Мараки (2, 7)' : 'Marakas (2, 7)'}
          </span>
          <span>
            {chart.functionalNature.marakas
              .map((g) => formatGrahaName(g, locale, terminology))
              .join(', ')}
          </span>
          <span style={{ color: 'var(--muted)' }}>
            {locale === 'ru'
              ? `Бадхакеша (${chart.functionalNature.badhakaHouse}-й дом)`
              : `Badhakesha (House ${chart.functionalNature.badhakaHouse})`}
          </span>
          <span>
            {formatGrahaName(chart.functionalNature.badhakesha, locale, terminology)}
          </span>
        </div>

        <div className="explain-card">
          <strong>
            {chart.config.presetId === 'jhora_sjc' ? t.presetJhora : t.presetClassic}
          </strong>
          <div style={{ marginTop: 4 }}>
            {chart.config.presetId === 'jhora_sjc' ? ex.presetJhora : ex.presetClassic}
          </div>
        </div>
      </div>
    );
  }

  const g = chart.grahas[selectedGraha];
  const rashi = RASHIS[g.signIndex]!;
  const dispositor = rashi.lord;
  const chalitHouse = chart.chalit.grahaChalitHouse[selectedGraha];
  const isSeven = (SEVEN_GRAHAS as readonly string[]).includes(selectedGraha);
  const ruledHouses = isSeven
    ? chart.functionalNature.ruledHouses[selectedGraha as SevenGraha]
    : [];
  const isYogakaraka =
    isSeven && chart.functionalNature.yogakarakas.includes(selectedGraha as SevenGraha);
  const isMaraka =
    isSeven && chart.functionalNature.marakas.includes(selectedGraha as SevenGraha);
  const isBadhakesha =
    isSeven && chart.functionalNature.badhakesha === (selectedGraha as SevenGraha);
  const relationToDispositor =
    isSeven && dispositor !== selectedGraha
      ? chart.panchadhaMaitri[selectedGraha as SevenGraha][dispositor as SevenGraha]
      : null;

  return (
    <div className="tabular">
      <div className="panel-title">
        <span>{formatGrahaName(selectedGraha, locale, terminology)}</span>
        <span style={{ fontSize: 11, fontWeight: 500 }}>
          {locale === 'ru' ? 'Досье грахи' : 'Graha Dossier'}
        </span>
      </div>

      <div style={{ marginBottom: 8 }}>
        {isYogakaraka && <span className="badge benefic">Йогакарака</span>}
        {isBadhakesha && <span className="badge warn">Бадхакеша</span>}
        {isMaraka && <span className="badge">Марака</span>}
        {g.isVargottama && <span className="badge benefic">Варготтама ▫</span>}
        {g.isRetrograde && <span className="badge">Ретро R</span>}
        {g.isStationary && <span className="badge warn">Стац. S</span>}
        {g.isCombust && <span className="badge malefic">Сожжена ^</span>}
        {g.isGandanta && <span className="badge malefic">Ганданта</span>}
      </div>

      <div className="inspector-kv">
        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Знак D-1' : 'D-1 Sign'}</span>
        <strong>
          {formatRashiName(g.signIndex, locale, terminology)} {formatDms(g.degreeInSign)}
        </strong>

        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Дом Раши / Чалит' : 'Rashi / Chalit'}</span>
        <span>
          {g.wholeSignHouse} / {chalitHouse}
          {chalitHouse !== g.wholeSignHouse ? ' *' : ''}
        </span>

        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Диспозитор' : 'Dispositor'}</span>
        <span>{formatGrahaName(dispositor, locale, terminology)}</span>

        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Достоинство' : 'Dignity'}</span>
        <span>{formatDignity(g.dignity, locale)}</span>

        {relationToDispositor && (
          <>
            <span style={{ color: 'var(--muted)' }}>
              {locale === 'ru' ? 'Панчадха к диспозитору' : 'Panchadha to Lord'}
            </span>
            <span>{formatPanchadha(relationToDispositor, locale)}</span>
          </>
        )}

        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Накшатра' : 'Nakshatra'}</span>
        <span>
          {locale === 'ru' ? g.nakshatra.ru : g.nakshatra.en} (п.{g.pada})
        </span>

        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Управитель накшатры' : 'Nakshatra Lord'}</span>
        <span>{formatGrahaName(g.nakshatra.lord, locale, terminology)}</span>

        <span style={{ color: 'var(--muted)' }}>D-9 / D-10</span>
        <span>
          {formatRashiName(chart.vargas.D9.grahas[selectedGraha].signIndex, locale, terminology)} ·{' '}
          {formatRashiName(chart.vargas.D10.grahas[selectedGraha].signIndex, locale, terminology)}
        </span>

        {ruledHouses.length > 0 && (
          <>
            <span style={{ color: 'var(--muted)' }}>
              {locale === 'ru' ? 'Управляет домами' : 'Rules Houses'}
            </span>
            <span>{ruledHouses.join(', ')}</span>
          </>
        )}

        <span style={{ color: 'var(--muted)' }}>{locale === 'ru' ? 'Скорость' : 'Speed'}</span>
        <span>{g.speedLon.toFixed(3)}°/д</span>
      </div>

      {/* Contextual Explanations Layer */}
      {g.isVargottama && <div className="explain-card">{ex.vargottama}</div>}
      {g.isCombust && <div className="explain-card">{ex.combust}</div>}
      {g.isGandanta && <div className="explain-card">{ex.gandanta}</div>}
      {g.isStationary && <div className="explain-card">{ex.stationary}</div>}
      {chalitHouse !== g.wholeSignHouse && (
        <div className="explain-card">{ex.chalitShift}</div>
      )}
    </div>
  );
}
