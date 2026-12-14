import { useEffect, useId, useMemo, useRef, useState } from 'react';
import './askAiModal.css';
import type { CalendarSystem, FullChartResult } from '@jyotish/core';
import { serializeChartForAi } from '@jyotish/core/ai-passport';
import { formatSourceRef } from '@jyotish/knowledge/sources';
import type { ChartYogaReport } from '@jyotish/rules';
import { Check, Copy, ExternalLink, Eye, EyeOff, Share2, Sparkles, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import { type Locale, type TerminologyStyle, UI_TEXT } from '../i18n/terms.ts';
import { safeCopyText } from '../services/clipboard.ts';

interface AskAiModalProps {
  open: boolean;
  onClose: () => void;
  chart: FullChartResult;
  yogaReport: ChartYogaReport | null;
  meta: {
    name: string;
    localDateTime: string;
    locationName: string;
    utcOffsetMinutes: number;
    calendar: CalendarSystem;
    corridorMinutes: number;
    eventLocalTime?: string;
    eventOffsetMinutes?: number;
  };
  nowJdUt: number;
  hideIdentity: boolean;
  locale: Locale;
  terminology: TerminologyStyle;
  onToast: (msg: string) => void;
}

type PromptTemplateId = 'general' | 'career' | 'relationships' | 'dasha' | 'custom';

const TEMPLATES: Record<
  Exclude<PromptTemplateId, 'custom'>,
  { labelRu: string; labelEn: string; textRu: string; textEn: string }
> = {
  general: {
    labelRu: 'Общий разбор',
    labelEn: 'General Reading',
    textRu:
      'Сделай структурированный разбор натальной карты: сила Лагны и Лагнеша, главные йоги и доши, ключевые таланты и зоны роста, с опорой на D-1 и D-9. Опирайся строго на приведённые выше расчётные положения (не пересчитывай карту самостоятельно) и указывай ссылки на классические трактаты джйотиш (БПХШ, Пхаладипика, Саравали).',
    textEn:
      'Provide a structured natal chart analysis: Lagna & Lagnesha strength, major yogas/doshas, key strengths and growth areas combining D-1 and D-9. Rely strictly on the verified positions above (do not recalculate) and cite classical Jyotish treatises (BPHS, Phaladeepika, Saravali).',
  },
  career: {
    labelRu: 'Карьера (D-10)',
    labelEn: 'Career (D-10)',
    textRu:
      'Проанализируй профессиональную реализацию, 10-й дом, Аматьякараку / управителей кендр и карту Дашамша (D-10). Какие направления деятельности, форматы работы (найм/бизнес/исследования) и периоды даш наиболее перспективны? Используй строго приведённые положения без пересчёта.',
    textEn:
      'Analyze career trajectory, 10th house, kendra lords, and Dashamsha (D-10). What domains, work styles, and dasha periods are most favorable? Use strictly the verified positions above without recalculating.',
  },
  relationships: {
    labelRu: 'Отношения (D-9)',
    labelEn: 'Relationships (D-9)',
    textRu:
      'Разбери сферу партнёрства и брака: 7-й дом и его управитель, Венера/Юпитер как караки, сопоставление D-1 и Навамши (D-9), а также текущие и ближайшие периоды Вимшоттари. Строго по указанным расчётным данным, со ссылками на классику.',
    textEn:
      'Analyze partnerships and marriage: 7th house and lord, Venus/Jupiter as karakas, D-1 vs Navamsha (D-9), and relevant Vimshottari periods. Rely strictly on the verified positions above with classical references.',
  },
  dasha: {
    labelRu: 'Текущая даша',
    labelEn: 'Current Dasha',
    textRu:
      'Разбери текущий активный период Вимшоттари (Махадаша → Антардаша → Пратьянтардаша): дома владения и расположения управителей периодов, их взаимное положение (6/8, 2/12, кендра/трикона) и практические рекомендации на ближайший год. Строго по данным паспорта выше.',
    textEn:
      'Analyze the active Vimshottari period (Mahadasha → Antardasha → Pratyantardasha): house lordships, placements, mutual relationship (6/8, 2/12, kendra/trikona), and practical guidance for the coming year. Rely strictly on the passport above.',
  },
};

export function AskAiModal({
  open,
  onClose,
  chart,
  yogaReport,
  meta,
  nowJdUt,
  hideIdentity,
  locale,
  terminology,
  onToast,
}: AskAiModalProps) {
  const [templateId, setTemplateId] = useState<PromptTemplateId>(
    meta.eventLocalTime ? 'dasha' : 'general',
  );
  const [includeName, setIncludeName] = useState(false);
  const anonymize = hideIdentity || !includeName;
  const [customQuestion, setCustomQuestion] = useState('');
  const [copiedPassport, setCopiedPassport] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const uid = useId();
  const customQuestionId = `${uid}-q`;
  const previewId = `${uid}-preview`;
  const t = UI_TEXT[locale];

  useFocusTrap(dialogRef, open);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const questionTemplate = useMemo(() => {
    if (templateId === 'custom') {
      const q = customQuestion.trim();
      return q
        ? `${q}\n\n${
            locale === 'ru'
              ? 'Опирайся строго на приведённые выше расчётные положения (не пересчитывай карту самостоятельно) и указывай ссылки на классические трактаты джйотиш.'
              : 'Rely strictly on the verified positions above (do not recalculate) and cite classical Jyotish treatises.'
          }`
        : undefined;
    }
    if (meta.eventLocalTime && templateId === 'dasha') {
      return locale === 'ru'
        ? 'Разбери цепочку Вимшоттари на указанную дату события. Покажи положения и дома владения управителей. Опирайся на приведённый расчёт. Если период не определён, сообщи об этом.'
        : 'Explain the Vimshottari chain at the selected event time, with the placements and house rulerships of each lord. Use the supplied data and flag any missing period.';
    }
    const tpl = TEMPLATES[templateId];
    return locale === 'ru' ? tpl.textRu : tpl.textEn;
  }, [templateId, customQuestion, locale, meta.eventLocalTime]);

  const yogasSummary = useMemo(() => {
    if (!yogaReport) return [];
    return yogaReport.all
      .filter((y) => y.category !== 'sambandha')
      .map((y) => {
        const name = locale === 'ru' ? y.nameRu : y.nameEn;
        const exp = locale === 'ru' ? y.explanationRu : y.explanationEn;
        const src = y.sources.map((s) => formatSourceRef(s, locale)).join(', ');
        return `**${name}** [${y.lens}]: ${exp}${src ? ` (${src})` : ''}`;
      });
  }, [yogaReport, locale]);

  const passport = useMemo(
    () =>
      serializeChartForAi(chart, {
        ...meta,
        locale,
        terminology,
        nowJdUt,
        anonymize,
        yogasSummary,
        ...(questionTemplate ? { questionTemplate } : {}),
      }),
    [chart, meta, locale, terminology, nowJdUt, anonymize, yogasSummary, questionTemplate],
  );

  const copied = copiedPassport === passport;

  if (!open) return null;

  const handleCopy = async () => {
    const ok = await safeCopyText(passport);
    if (ok) {
      setCopiedPassport(passport);
      onToast(t.copiedAiToast);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        copiedTimerRef.current = null;
        setCopiedPassport(null);
      }, 2000);
    } else {
      textareaRef.current?.focus();
      textareaRef.current?.select();
      onToast(t.clipboardErrorToast);
    }
  };

  const handleOpenService = async (url: string, label: string) => {
    const ok = await safeCopyText(passport);
    if (ok) {
      onToast(
        locale === 'ru'
          ? `Паспорт скопирован — вставьте его в ${label} (Cmd+V / Ctrl+V)`
          : `Passport copied — paste it into ${label} (Cmd+V / Ctrl+V)`,
      );
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    textareaRef.current?.focus();
    textareaRef.current?.select();
    onToast(t.clipboardErrorToast);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Jyotish Chart Passport', text: passport });
      } catch {
        // User cancelled share sheet
      }
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.askAi}
      onClick={onClose}
    >
      <div ref={dialogRef} className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Sparkles size={16} color="var(--accent)" />
            <strong>{t.askAi}</strong>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label={t.close}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
            {locale === 'ru'
              ? 'Проверьте текст перед копированием. Кнопки сервисов копируют текст и открывают чат. Вставьте его сами. Сверяйте ссылки и выводы модели с первоисточниками.'
              : 'Review the text first. Service buttons copy it and open a chat. Paste it yourself and check the model’s references and conclusions against the sources.'}
          </p>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 10,
            }}
          >
            <div className="layers-bar">
              {(Object.keys(TEMPLATES) as Exclude<PromptTemplateId, 'custom'>[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`btn ${templateId === id ? 'btn-active' : ''}`}
                  style={{ padding: '4px 9px', fontSize: 12 }}
                  onClick={() => setTemplateId(id)}
                  aria-pressed={templateId === id}
                >
                  {id === 'dasha' && meta.eventLocalTime
                    ? locale === 'ru'
                      ? 'Даша на дату'
                      : 'Dasha at event'
                    : locale === 'ru'
                      ? TEMPLATES[id].labelRu
                      : TEMPLATES[id].labelEn}
                </button>
              ))}
              <button
                type="button"
                className={`btn ${templateId === 'custom' ? 'btn-active' : ''}`}
                style={{ padding: '4px 9px', fontSize: 12 }}
                onClick={() => setTemplateId('custom')}
                aria-pressed={templateId === 'custom'}
              >
                {locale === 'ru' ? 'Свой вопрос' : 'Custom'}
              </button>
            </div>

            {!hideIdentity && (
              <button
                type="button"
                className={`btn ${includeName ? 'btn-active' : ''}`}
                style={{ padding: '4px 9px', fontSize: 12 }}
                aria-pressed={includeName}
                onClick={() => setIncludeName(!includeName)}
              >
                {anonymize ? <EyeOff size={13} /> : <Eye size={13} />}
                {locale === 'ru' ? 'Включить имя и место' : 'Include name and place'}
              </button>
            )}
          </div>
          <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--ink-secondary)' }}>
            {anonymize
              ? locale === 'ru'
                ? 'Имя и место скрыты. В тексте остаются дата, время и UTC.'
                : 'Name and place are hidden. The text includes the date, time and UTC offset.'
              : locale === 'ru'
                ? 'Имя и место включены в текст.'
                : 'Name and place are included.'}
          </p>

          {templateId === 'custom' && (
            <div className="field">
              <label htmlFor={customQuestionId}>
                {locale === 'ru' ? 'Ваш вопрос к карте' : 'Your question'}
              </label>
              <input
                id={customQuestionId}
                className="input"
                value={customQuestion}
                placeholder={
                  locale === 'ru'
                    ? 'Например: стоит ли запускать свой проект в ближайший год?'
                    : 'e.g. Is the upcoming year supportive for launching a business?'
                }
                onChange={(e) => setCustomQuestion(e.target.value)}
              />
            </div>
          )}

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor={previewId}>
              {locale === 'ru' ? 'Предпросмотр паспорта (Markdown)' : 'Passport Preview (Markdown)'}
            </label>
            <textarea
              id={previewId}
              ref={textareaRef}
              className="textarea tabular ai-passport-textarea"
              rows={11}
              readOnly
              value={passport}
            />
          </div>
        </div>

        <div className="modal-foot">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={() => void handleCopy()}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>
                {copied
                  ? locale === 'ru'
                    ? 'Скопировано'
                    : 'Copied'
                  : locale === 'ru'
                    ? 'Скопировать паспорт'
                    : 'Copy Passport'}
              </span>
            </button>

            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <button type="button" className="btn" onClick={() => void handleNativeShare()}>
                <Share2 size={14} />
                <span>{locale === 'ru' ? 'Поделиться' : 'Share'}</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => void handleOpenService('https://chatgpt.com/', 'ChatGPT')}
            >
              ChatGPT <ExternalLink size={12} />
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void handleOpenService('https://claude.ai/new', 'Claude')}
            >
              Claude <ExternalLink size={12} />
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void handleOpenService('https://gemini.google.com/app', 'Gemini')}
            >
              Gemini <ExternalLink size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
