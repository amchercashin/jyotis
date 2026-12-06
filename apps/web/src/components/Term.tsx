import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  TREATISES,
  formatSourceRef,
  getKnowledgeEntry,
  getKnowledgeScale,
  type KnowledgeEntry,
} from '@jyotish/knowledge';
import { ArrowLeft, ArrowRight, BookOpen, Info } from 'lucide-react';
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

  const currentId = history[history.length - 1] ?? id;
  const rootEntry = getKnowledgeEntry(id);
  const entry = getKnowledgeEntry(currentId) ?? rootEntry;

  if (!entry || !rootEntry) {
    return <span className={className}>{children}</span>;
  }

  const ru = locale === 'ru';
  const isRoot = currentId === id;
  const sanskritSub = formatSanskritSub(entry, locale);
  const scaleSteps = entry.scaleGroup ? getKnowledgeScale(entry.scaleGroup) : null;
  const relatedEntries = (entry.relatedIds ?? [])
    .map((rid) => getKnowledgeEntry(rid))
    .filter((e): e is KnowledgeEntry => Boolean(e))
    .slice(0, 4);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setHistory([id]);
    } else {
      setHistory([id]);
    }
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

  const headerContent = (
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
          openPedia(entry.id);
        }}
      >
        <BookOpen size={12} />
        <span>{ru ? 'Джйотишпедия' : 'Jyotishpedia'}</span>
      </button>
    </div>
  );

  const popoverNode = (
    <InfoPopover
      open={open}
      onOpenChange={handleOpenChange}
      ariaLabel={
        ru
          ? `Пояснение термина: ${rootEntry.title.ru}`
          : `Term explanation: ${rootEntry.title.en}`
      }
      headerContent={headerContent}
      footerContent={footerContent}
      triggerClassName={triggerClass}
      align={align}
      width={width}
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
      <div className="term-pop-body">
        <p className="term-pop-def">{entry.shortDef[locale]}</p>

        {scaleSteps && (
          <div
            className="term-scale-bar"
            style={{ '--scale-cols': scaleSteps.length } as CSSProperties}
            role="list"
            aria-label={ru ? 'Шкала градаций' : 'Scale tiers'}
          >
            {scaleSteps.map((step) => {
              const active = step.entryId === entry.id;
              const label =
                terminology === 'sanskrit'
                  ? step.sanskritLabel[locale]
                  : step.shortLabel[locale];
              return (
                <button
                  key={step.entryId}
                  type="button"
                  role="listitem"
                  className={`term-scale-step tone-${step.tone} ${active ? 'active' : ''}`}
                  onClick={() => navigateTo(step.entryId)}
                  title={getKnowledgeEntry(step.entryId)?.title[locale]}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {isRoot && contextNote && (
          <div className="term-context-box">
            <span className="term-context-k">
              {ru ? 'В этой карте:' : 'In this chart:'}
            </span>{' '}
            <span>{contextNote}</span>
          </div>
        )}

        {entry.howToRead && (
          <p className="term-pop-tip">{entry.howToRead[locale]}</p>
        )}

        {entry.sources.length > 0 ? (
          <div className="term-sources-line">
            <span className="term-source-badge" title={TREATISES[entry.sources[0]!.treatiseId].edition}>
              {entry.reliability === 'classical_shloka' ? '🏛' : '🧭'}{' '}
              {entry.sources.map((s) => formatSourceRef(s, locale)).join(' · ')}
            </span>
          </div>
        ) : entry.standardRef ? (
          <div className="term-sources-line">
            <span className="term-source-badge">📐 {entry.standardRef[locale]}</span>
          </div>
        ) : null}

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
