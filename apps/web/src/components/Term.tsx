import { Children, useEffect, useState, type ReactNode } from 'react';
import type { KnowledgeEntry } from '@jyotish/knowledge';
import { ArrowLeft, ArrowRight, BookOpen, Info } from 'lucide-react';
import {
  getLoadedKnowledgeModule,
  loadKnowledgeModule,
  prefetchKnowledgeModule,
  type KnowledgeModule,
} from '../services/knowledgeLoader.ts';
import { HoverTooltip } from './HoverTooltip.tsx';
import { InfoPopover } from './InfoPopover.tsx';
import { useTermContext } from './TermContext.tsx';

export interface TermAction {
  readonly label: string;
  readonly onClick: () => void;
}

export interface TermProps {
  /** ID записи в @jyotish/knowledge (например 'concept.dispositor', 'dignity.neutral', 'status.combust') */
  id: string;
  children: ReactNode;
  /** Живой контекст для текущей карты/планеты («В этой карте: ...») */
  contextNote?: string;
  /** Быстрое контекстное действие (например, «Открыть досье Марса →») */
  action?: TermAction;
  /** inline = деликатный пунктир без лишней ширины; badge = кликабельная пилюля статуса */
  variant?: 'inline' | 'badge';
  /** Тон для variant="badge" */
  tone?: 'default' | 'benefic' | 'malefic' | 'warn';
  /** Показывать ли микро-иконку ⓘ внутри badge */
  showBadgeIcon?: boolean;
  /** Быстрый десктопный hover-тултип на триггере (автоматически скрывается при открытии поповера) */
  hoverTip?: {
    readonly title?: string;
    readonly content: ReactNode;
    readonly delayMs?: number;
    readonly width?: number;
  };
  align?: 'left' | 'right' | 'center';
  width?: number;
  className?: string;
}

function formatSanskritSub(entry: KnowledgeEntry, locale: 'ru' | 'en'): string | null {
  const sk = entry.sanskrit;
  if (!sk) return null;
  const parts: string[] = [];
  if (locale === 'ru' && sk.ru && !entry.title.ru.toLowerCase().includes(sk.ru.toLowerCase())) {
    parts.push(sk.ru);
  }
  if (sk.iast) parts.push(sk.iast);
  if (sk.devanagari) parts.push(sk.devanagari);
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function Term({
  id,
  children,
  contextNote,
  action,
  variant = 'inline',
  tone = 'default',
  showBadgeIcon = false,
  hoverTip,
  align = 'left',
  width = 330,
  className,
}: TermProps) {
  const { locale, terminology, termHints, openPedia } = useTermContext();
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<string[]>([id]);
  const [knowledge, setKnowledge] = useState<KnowledgeModule | null>(() =>
    getLoadedKnowledgeModule(),
  );
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    setHistory([id]);
  }, [id]);

  useEffect(() => {
    if (!open || knowledge) return;
    let cancelled = false;
    setLoadFailed(false);
    void loadKnowledgeModule()
      .then((mod) => {
        if (!cancelled) setKnowledge(mod);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, knowledge]);

  const currentId = history[history.length - 1] ?? id;
  const rootEntry = knowledge?.getKnowledgeEntry(id);
  const entry = knowledge?.getKnowledgeEntry(currentId) ?? rootEntry;

  // If knowledge corpus is already loaded and this term ID genuinely does not exist,
  // render plain children without an interactive trigger.
  if (knowledge && (!entry || !rootEntry)) {
    return <span className={className}>{children}</span>;
  }

  const ru = locale === 'ru';
  const isRoot = currentId === id;
  const sanskritSub = entry ? formatSanskritSub(entry, locale) : null;
  const scaleSteps =
    entry?.scaleGroup && knowledge ? knowledge.getKnowledgeScale(entry.scaleGroup) : null;
  const relatedEntries =
    entry && knowledge
      ? (entry.relatedIds ?? [])
          .map((rid) => knowledge.getKnowledgeEntry(rid))
          .filter((e): e is KnowledgeEntry => Boolean(e))
          .slice(0, 4)
      : [];

  const handleOpenChange = (next: boolean) => {
    if (next) prefetchKnowledgeModule();
    setOpen(next);
    setHistory([id]);
  };

  const navigateTo = (nextId: string) => {
    if (nextId === currentId) return;
    setHistory((prev) => [...prev, nextId]);
  };

  const goBack = () => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const triggerClass =
    variant === 'badge'
      ? `info-pill-btn ${tone !== 'default' ? tone : ''} ${className ?? ''}`.trim()
      : `term-inline ${termHints ? 'hints-on' : 'hints-subtle'} ${className ?? ''}`.trim();

  const headerContent = entry ? (
    <div className="term-pop-head-inner">
      <div className="term-pop-head-row">
        {history.length > 1 && (
          <button
            type="button"
            className="term-pop-back"
            onClick={goBack}
            aria-label={ru ? 'Назад' : 'Back'}
            title={ru ? 'Назад' : 'Back'}
          >
            <ArrowLeft size={13} />
          </button>
        )}
        <strong className="term-pop-title">{entry.title[locale]}</strong>
      </div>
      {sanskritSub && <div className="term-pop-sanskrit">{sanskritSub}</div>}
    </div>
  ) : (
    <div className="term-pop-head-inner">
      <strong className="term-pop-title">{ru ? 'Справка джйотиш' : 'Jyotish Reference'}</strong>
    </div>
  );

  const footerContent = (
    <div className="term-pop-foot">
      {isRoot && action ? (
        <button
          type="button"
          className="term-foot-action"
          onClick={() => {
            setOpen(false);
            action.onClick();
          }}
        >
          <span>{action.label}</span>
          <ArrowRight size={12} />
        </button>
      ) : (
        <span />
      )}

      <button
        type="button"
        className="term-foot-pedia"
        onClick={() => {
          setOpen(false);
          openPedia(entry?.id ?? id);
        }}
      >
        <BookOpen size={12} />
        <span>{ru ? 'Джйотишпедия' : 'Jyotishpedia'}</span>
      </button>
    </div>
  );

  // Expose the visible word to assistive technology even before the
  // knowledge chunk is loaded. Some labels mix text with a numeric value.
  const caption =
    Children.toArray(children)
      .filter((part) => typeof part === 'string' || typeof part === 'number')
      .join('')
      .trim() || rootEntry?.title[locale];
  const explanation = ru ? 'Пояснение термина' : 'Term explanation';
  const popoverNode = (
    <InfoPopover
      open={open}
      onOpenChange={handleOpenChange}
      ariaLabel={caption ? `${caption} · ${explanation}` : explanation}
      headerContent={headerContent}
      footerContent={footerContent}
      triggerClassName={triggerClass}
      align={align}
      width={width}
      onTriggerHover={prefetchKnowledgeModule}
      trigger={
        variant === 'badge' ? (
          <>
            <span>{children}</span>
            {showBadgeIcon && <Info size={10.5} className="info-circle-icon" />}
          </>
        ) : (
          <>{children}</>
        )
      }
    >
      {entry && knowledge ? (
        <div className="term-pop-body">
          <p className="term-pop-def">{entry.shortDef[locale]}</p>

          {scaleSteps && (
            <div
              className="term-scale-bar"
              role="list"
              aria-label={ru ? 'Шкала градаций' : 'Scale tiers'}
            >
              {scaleSteps.map((step) => {
                const active = step.entryId === entry.id;
                const label =
                  terminology === 'sanskrit' ? step.sanskritLabel[locale] : step.shortLabel[locale];
                return (
                  <span key={step.entryId} role="listitem" style={{ display: 'contents' }}>
                    <button
                      type="button"
                      className={`term-scale-step tone-${step.tone} ${active ? 'active' : ''}`}
                      onClick={() => navigateTo(step.entryId)}
                      title={knowledge.getKnowledgeEntry(step.entryId)?.title[locale]}
                    >
                      {label}
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {isRoot && contextNote && (
            <div className="term-context-box">
              <span className="term-context-k">{ru ? 'В этой карте:' : 'In this chart:'}</span>{' '}
              <span>{contextNote}</span>
            </div>
          )}

          {entry.howToRead && <p className="term-pop-tip">{entry.howToRead[locale]}</p>}

          {Boolean(entry.sources.length || entry.readings?.length || entry.standardRef) && (
            <div className="term-sources-line">
              {entry.readings?.map(({ url, title }) => (
                <a
                  key={url}
                  className="term-source-btn"
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  title={title[locale]}
                >
                  {title[locale]} ↗
                </a>
              ))}
              {entry.sources.map((src, idx) => (
                <button
                  key={`${src.treatiseId}-${idx}`}
                  type="button"
                  className="term-source-btn"
                  title={src.note?.[locale] ?? knowledge.TREATISES[src.treatiseId].fullName[locale]}
                  onClick={() => {
                    setOpen(false);
                    openPedia(
                      src.edition
                        ? knowledge.sourceRefToPediaRoute(src, entry.id)
                        : { view: 'treatise', treatiseId: src.treatiseId },
                    );
                  }}
                >
                  {knowledge.formatSourceRef(src, locale)}
                </button>
              ))}
              {!entry.readings?.length && entry.standardRef && (
                <span className="term-source-badge">{entry.standardRef[locale]}</span>
              )}
            </div>
          )}

          {relatedEntries.length > 0 && (
            <div className="term-related-row">
              <span className="term-related-label">{ru ? 'См. также:' : 'See also:'}</span>
              {relatedEntries.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  className="term-related-chip"
                  onClick={() => navigateTo(rel.id)}
                >
                  {rel.title[locale].replace(/\s*\([^)]*\)\s*$/, '')}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="term-pop-body">
          <p className="term-pop-def" style={{ color: 'var(--muted)' }}>
            {loadFailed
              ? ru
                ? 'Не удалось загрузить справочник. Проверьте сеть или обновите страницу.'
                : 'Failed to load reference. Check connection or reload the page.'
              : ru
                ? 'Загрузка справки…'
                : 'Loading reference…'}
          </p>
        </div>
      )}
    </InfoPopover>
  );

  if (hoverTip) {
    return (
      <HoverTooltip
        {...(hoverTip.title !== undefined ? { title: hoverTip.title } : {})}
        content={hoverTip.content}
        delayMs={hoverTip.delayMs ?? 150}
        width={hoverTip.width ?? 250}
        disabled={open}
      >
        {popoverNode}
      </HoverTooltip>
    );
  }

  return popoverNode;
}
