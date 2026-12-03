import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Info, X } from 'lucide-react';

interface InfoPopoverProps {
  /** Заголовок внутри раскрытой карточки пояснения */
  title?: string;
  /** Доступная подпись кнопки (aria-label) */
  ariaLabel: string;
  /** Кастомный триггер (если не передан — рисуется компактный кружок ⓘ) */
  trigger?: ReactNode;
  /** Короткий текст рядом с иконкой ⓘ внутри триггера */
  triggerText?: string;
  /** Класс для кнопки-триггера */
  triggerClassName?: string;
  /** Выравнивание поповера на десктопе */
  align?: 'left' | 'right';
  /** Ширина карточки на десктопе */
  width?: number;
  children: ReactNode;
}

/**
 * Компактная кликабельная кнопка «ⓘ» с раскрывающимся поповером пояснений.
 * На узких мобильных экранах автоматически центрируется в окне без выхода за края.
 */
export function InfoPopover({
  title,
  ariaLabel,
  trigger,
  triggerText,
  triggerClassName,
  align = 'left',
  width = 310,
  children,
}: InfoPopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span className="info-popover-anchor" ref={rootRef}>
      <button
        type="button"
        className={triggerClassName ?? (triggerText ? 'info-pill-btn' : 'info-circle-btn')}
        aria-label={ariaLabel}
        aria-expanded={open}
        title={ariaLabel}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        {trigger ?? (
          <>
            {triggerText && <span>{triggerText}</span>}
            <Info size={13} className="info-circle-icon" />
          </>
        )}
      </button>

      {open && (
        <div
          className={`info-popover-card align-${align}`}
          style={{ width }}
          role="dialog"
          aria-label={title ?? ariaLabel}
          onClick={(e) => e.stopPropagation()}
        >
          {title && (
            <div className="info-popover-head">
              <strong>{title}</strong>
              <button
                type="button"
                className="info-popover-close"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <X size={13} />
              </button>
            </div>
          )}
          <div className="info-popover-body">{children}</div>
        </div>
      )}
    </span>
  );
}
