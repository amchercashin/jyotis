import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';
import { computePopoverLayout, type PopoverLayoutResult } from '../utils/popoverPosition.ts';

const POPOVER_OPEN_EVENT = 'jyotish:popover-open';
const MOBILE_BREAKPOINT_PX = 820;

export interface InfoPopoverProps {
  /** Заголовок внутри раскрытой карточки пояснения */
  title?: ReactNode;
  /** Доступная подпись кнопки (aria-label) */
  ariaLabel: string;
  /** Кастомный триггер (если не передан — рисуется компактный кружок ⓘ или пилюля) */
  trigger?: ReactNode;
  /** Короткий текст рядом с иконкой ⓘ внутри триггера */
  triggerText?: string;
  /** Класс для кнопки-триггера */
  triggerClassName?: string;
  /** Дополнительный класс для всплывающей карточки */
  cardClassName?: string;
  /** Предпочтительное выравнивание поповера на десктопе */
  align?: 'left' | 'right' | 'center';
  /** Предпочтительная сторона раскрытия на десктопе */
  side?: 'bottom' | 'top';
  /** Ширина карточки на десктопе */
  width?: number;
  /** Управляемое состояние (опционально) */
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  /** Кастомный заголовок-рендер (если нужен сложный шаблон заголовка) */
  headerContent?: ReactNode;
  /** Закреплённый футер карточки (не уходит под внутренний скролл) */
  footerContent?: ReactNode;
  children: ReactNode;
}

/**
 * Портальный поповер пояснений: рендерится в document.body, никогда не обрезается
 * контейнерами с overflow (right-pane, drawer, mobile-sheet, table-wrap), автоматически
 * зажимается в границы экрана и переворачивается вверх у нижнего края.
 * На мобильном (<= 820px) открывается как аккуратная карточка поверх BottomSheet с backdrop.
 */
export function InfoPopover({
  title,
  ariaLabel,
  trigger,
  triggerText,
  triggerClassName,
  cardClassName,
  align = 'left',
  side = 'bottom',
  width = 320,
  open: controlledOpen,
  onOpenChange,
  headerContent,
  footerContent,
  children,
}: InfoPopoverProps) {
  const popoverId = useId();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
      if (next && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(POPOVER_OPEN_EVENT, { detail: popoverId }));
      }
    },
    [isControlled, onOpenChange, popoverId],
  );

  const triggerRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= MOBILE_BREAKPOINT_PX,
  );
  const [layout, setLayout] = useState<PopoverLayoutResult | null>(null);

  const reposition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const mobile = window.innerWidth <= MOBILE_BREAKPOINT_PX;
    setIsMobile(mobile);
    if (mobile) {
      setLayout(null);
      return;
    }
    const anchorEl = triggerRef.current;
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const measuredHeight = cardRef.current?.offsetHeight ?? 220;
    const next = computePopoverLayout({
      anchor: rect,
      preferredWidth: width,
      measuredHeight,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      preferredAlign: align,
      preferredSide: side,
      gap: 6,
      padding: 12,
    });
    if (next.isAnchorOffscreen) {
      setOpen(false);
      return;
    }
    setLayout(next);
  }, [align, side, width, setOpen]);

  // Close when another popover opens anywhere in the app
  useEffect(() => {
    if (!open) return;
    const onOtherOpen = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail !== popoverId) {
        setOpen(false);
      }
    };
    window.addEventListener(POPOVER_OPEN_EVENT, onOtherOpen);
    return () => window.removeEventListener(POPOVER_OPEN_EVENT, onOtherOpen);
  }, [open, popoverId, setOpen]);

  // Outside pointerdown + Escape dismissal (reliable on desktop AND iOS Safari touch)
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (cardRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);

  // Initial & dynamic positioning (recomputes when card content grows/shrinks or container scrolls)
  useLayoutEffect(() => {
    if (!open) {
      setLayout(null);
      return;
    }
    reposition();
    const onResizeOrScroll = () => reposition();
    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, true);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && cardRef.current) {
      ro = new ResizeObserver(() => reposition());
      ro.observe(cardRef.current);
    }

    return () => {
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, true);
      ro?.disconnect();
    };
  }, [open, reposition]);

  const portalContent =
    open && typeof document !== 'undefined'
      ? createPortal(
          <>
            {isMobile && (
              <div
                className="popover-mobile-backdrop no-print"
                aria-hidden="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                }}
              />
            )}
            <div
              ref={cardRef}
              className={`info-popover-card no-print ${isMobile ? 'is-mobile-sheet' : ''} ${
                layout ? `placement-${layout.placement}` : ''
              } ${cardClassName ?? ''}`}
              style={
                isMobile
                  ? undefined
                  : layout
                    ? {
                        top: layout.top,
                        left: layout.left,
                        width: layout.width,
                        maxHeight: layout.maxHeight,
                      }
                    : {
                        top: -9999,
                        left: -9999,
                        width,
                        visibility: 'hidden',
                      }
              }
              role="dialog"
              aria-label={ariaLabel}
              onClick={(e) => e.stopPropagation()}
            >
              {(title || headerContent) && (
                <div className="info-popover-head">
                  {headerContent ?? <strong>{title}</strong>}
                  <button
                    type="button"
                    className="info-popover-close"
                    aria-label="Close"
                    onClick={() => setOpen(false)}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              <div className="info-popover-body">{children}</div>
              {footerContent && (
                <div className="info-popover-foot">{footerContent}</div>
              )}
            </div>
          </>,
          document.body,
        )
      : null;

  return (
    <span className="info-popover-anchor">
      <button
        ref={triggerRef}
        type="button"
        className={triggerClassName ?? (triggerText ? 'info-pill-btn' : 'info-circle-btn')}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
      >
        {trigger ?? (
          <>
            {triggerText && <span>{triggerText}</span>}
            <Info size={13} className="info-circle-icon" />
          </>
        )}
      </button>
      {portalContent}
    </span>
  );
}
