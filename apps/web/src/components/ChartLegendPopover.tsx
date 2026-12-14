import type { Locale, RetrogradeStyle } from '../i18n/terms.ts';
import { InfoPopover } from './InfoPopover.tsx';

interface ChartLegendPopoverProps {
  locale: Locale;
  ketuAspects: boolean;
  retroStyle?: RetrogradeStyle;
  align?: 'left' | 'right';
  triggerClassName?: string;
}

/**
 * Компактная постоянная легенда всех неочевидных визуальных обозначений карты:
 * подсветка домов по клику (свой дом / граха-дришти / йога), слой от Луны,
 * цвета грах, латинские коды и значки статусов (с учётом стиля ретроградности).
 */
export function ChartLegendPopover({
  locale,
  ketuAspects,
  retroStyle = 'parentheses',
  align = 'left',
  triggerClassName,
}: ChartLegendPopoverProps) {
  const isRu = locale === 'ru';
  const title = isRu ? 'Обозначения на карте' : 'Chart Legend';
  const ariaLabel = isRu ? 'Обозначения и цвета на карте' : 'Chart colors and symbols legend';
  const retroGlyph = retroStyle === 'parentheses' ? '(Sa)' : retroStyle === 'rx' ? 'Sa℞' : 'Saᴿ';

  return (
    <InfoPopover
      title={title}
      ariaLabel={ariaLabel}
      align={align}
      width={344}
      {...(triggerClassName ? { triggerClassName } : {})}
    >
      <div className="legend-popover-content">
        <div className="legend-section">
          <div className="legend-section-title">
            {isRu
              ? 'Подсветка домов (клик по грахе или йоге)'
              : 'House highlights (click graha or yoga)'}
          </div>
          <div className="legend-rows">
            <div className="legend-row">
              <span className="legend-swatch own" aria-hidden="true" />
              <div className="legend-desc">
                <strong>{isRu ? 'Дом выбранной грахи' : "Selected graha's house"}</strong>
                <span>
                  {isRu
                    ? ' — где стоит планета (синхронно во всех открытых картах).'
                    : ' — where the planet sits (synced across all open charts).'}
                </span>
              </div>
            </div>
            <div className="legend-row">
              <span className="legend-swatch drishti tabular" aria-hidden="true">
                7↗
              </span>
              <div className="legend-desc">
                <strong>{isRu ? 'Аспекты (граха-дришти)' : 'Aspects (Graha Drishti)'}</strong>
                <span>
                  {isRu
                    ? ` — дома под взглядом планеты; число со стрелкой — счёт от неё. Все дают 7↗; Марс также 4↗, 8↗; Юпитер и Раху — 5↗, 9↗; Сатурн — 3↗, 10↗; Кету — ${
                        ketuAspects ? '5↗, 7↗, 9↗ (вкл.)' : 'откл. в настройках'
                      }.`
                    : ` — aspected houses; the badge counts from the planet. All cast 7↗; Mars also 4↗, 8↗; Jupiter & Rahu 5↗, 9↗; Saturn 3↗, 10↗; Ketu ${
                        ketuAspects ? '5↗, 7↗, 9↗ (on)' : 'disabled in settings'
                      }.`}
                </span>
              </div>
            </div>
            <div className="legend-row">
              <span className="legend-swatch drishti tabular" aria-hidden="true">
                RD↗
              </span>
              <div className="legend-desc">
                <strong>{isRu ? 'Раши-дришти (Джаймини)' : 'Rashi Drishti (Jaimini)'}</strong>
                <span>
                  {isRu
                    ? ' — знаковые аспекты RD↗, когда включён слой «Раши-дришти»; заменяют граха-дришти в подсветке.'
                    : ' — sign aspects marked RD↗ when the Rashi Drishti layer is on; they replace Graha Drishti in the highlight.'}
                </span>
              </div>
            </div>
            <div className="legend-row">
              <span className="legend-swatch moon tabular" aria-hidden="true">
                ☾1
              </span>
              <div className="legend-desc">
                <strong>{isRu ? 'Слой «От Луны» (☾)' : 'From Moon layer (☾)'}</strong>
                <span>
                  {isRu
                    ? ' — знак Луны и номера домов от Чандра-лагны (переключатель ☾ в шапке D-1).'
                    : ' — Moon sign & house numbers from Chandra Lagna (☾ toggle in D-1 header).'}
                </span>
              </div>
            </div>
            <div className="legend-row">
              <span className="legend-swatch yoga" aria-hidden="true">
                ✦
              </span>
              <div className="legend-desc">
                <strong>{isRu ? 'Подсветка йоги (✦)' : 'Yoga highlight (✦)'}</strong>
                <span>
                  {isRu
                    ? ' — наведите или нажмите на йогу в шапке карты или вкладке «Йоги», чтобы увидеть её дома и дуги связей.'
                    : ' — hover or click any yoga in the chart header or Yogas tab to highlight its houses and link arcs.'}
                </span>
              </div>
            </div>
            <div className="legend-row">
              <span
                className="legend-swatch moon tabular"
                aria-hidden="true"
                style={{ borderStyle: 'dashed' }}
              >
                Sa
              </span>
              <div className="legend-desc">
                <strong>{isRu ? 'Слой транзитов (Гочара)' : 'Transit overlay (Gochara)'}</strong>
                <span>
                  {isRu
                    ? ' — пунктирная голубая рамка на D-1 и Чандре отмечает текущие или выбранные транзитные планеты.'
                    : ' — dashed blue badge on D-1 and Chandra marks transiting planets for the active event date.'}
                </span>
              </div>
            </div>
            <div className="legend-row">
              <span className="legend-swatch own tabular" aria-hidden="true">
                28
              </span>
              <div className="legend-desc">
                <strong>{isRu ? 'Баллы SAV / BAV' : 'SAV / BAV scores'}</strong>
                <span>
                  {isRu
                    ? ' — в меню «Слои» включаются баллы Аштакаварги в знаках; при выбранной планете пара BAV/SAV. SAV — сумма по всем, BAV — вклад одной грахи.'
                    : ' — the Layers menu enables Ashtakavarga scores in signs; when a planet is selected the pair is BAV/SAV. SAV is the total, BAV is one graha’s contribution.'}
                </span>
              </div>
            </div>
            <div className="legend-row">
              <span className="legend-swatch own tabular" aria-hidden="true">
                AL
              </span>
              <div className="legend-desc">
                <strong>
                  {isRu ? 'Арудха-пады (AL / UL / A2–A11)' : 'Arudha padas (AL / UL / A2–A11)'}
                </strong>
                <span>
                  {isRu
                    ? ' — производные знаки Джаймини: AL — Арудха-лагна, UL — Упапада; включаются в «Слоях». Это знаки, а не планеты.'
                    : ' — Jaimini derived signs: AL is Arudha Lagna, UL is Upapada; enabled in Layers. They are signs, not planets.'}
                </span>
              </div>
            </div>
            <div className="legend-row">
              <span className="legend-swatch yoga tabular" aria-hidden="true">
                AK
              </span>
              <div className="legend-desc">
                <strong>{isRu ? 'Чара-караки (AK…DK)' : 'Chara karakas (AK…DK)'}</strong>
                <span>
                  {isRu
                    ? ' — AK Атма, AmK Аматья, BK Бхратри, MK Матри, PiK Питри, PK Путра, GK Гнати, DK Дара. Включаются в «Слоях»; роль определяется градусом.'
                    : ' — AK Atma, AmK Amatya, BK Bhratri, MK Matri, PiK Pitri, PK Putra, GK Jnati, DK Dara. Enabled in Layers; assigned by degree.'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="legend-section">
          <div className="legend-section-title">
            {isRu ? 'Цвет текста грах (латинские коды)' : 'Graha text colors (Latin codes)'}
          </div>
          <div className="legend-tones">
            <div className="legend-tone-row">
              <span className="legend-tone benefic">Ju ↑</span>
              <span>
                {isRu
                  ? 'Сильное достоинство (экзальтация, мулатрикона, свой знак)'
                  : 'Strong dignity (exalted, moolatrikona, own sign)'}
              </span>
            </div>
            <div className="legend-tone-row">
              <span className="legend-tone malefic">Ma ↓</span>
              <span>
                {isRu
                  ? 'Ослабление (падение или сожжение ^)'
                  : 'Weakened (debilitated or combust ^)'}
              </span>
            </div>
            <div className="legend-tone-row">
              <span className="legend-tone neutral">Su</span>
              <span>
                {isRu ? 'Обычное положение · ' : 'Neutral · '}
                <span className="legend-tone muted">Gk/Md</span>
                {isRu ? ' упаграхи' : ' upagrahas'}
              </span>
            </div>
          </div>
        </div>

        <div className="legend-section">
          <div className="legend-section-title">{isRu ? 'Значки статусов' : 'Status symbols'}</div>
          <div className="legend-glyphs">
            <span>
              <code>{retroGlyph}</code> {isRu ? 'ретроградная' : 'retrograde'}
            </span>
            <span>
              <code>S</code> {isRu ? 'стационарная' : 'stationary'}
            </span>
            <span>
              <code>^</code> {isRu ? 'сожжена Солнцем' : 'combust'}
            </span>
            <span>
              <code>↑ ↓</code> {isRu ? 'экзальт. / падение' : 'exalted / debilitated'}
            </span>
            <span>
              <code>▫</code> {isRu ? 'варготтама (D-1=D-9)' : 'Vargottama (D-1=D-9)'}
            </span>
            <span>
              <code>*</code> {isRu ? 'сдвиг в Бхава-чалит' : 'Bhava Chalit shift'}
            </span>
          </div>
        </div>

        <div className="legend-foot">
          {isRu
            ? 'Клик по дому с несколькими грахами переключает их по кругу; повторный клик или клик по пустому дому снимает подсветку.'
            : 'Clicking a house with multiple grahas cycles through them; click again or tap an empty house to clear.'}
        </div>
      </div>
    </InfoPopover>
  );
}
