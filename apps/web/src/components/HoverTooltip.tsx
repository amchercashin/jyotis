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
import { computePopoverLayout, type PopoverLayoutResult } from '../utils/popoverPosition.ts';

interface HoverTooltipProps {
  /** Заголовок тултипа */
  title?: string;
  /** Содержимое тултипа */
  content: ReactNode;
  /** Предпочтительная ширина на десктопе */
  width?: number;
  /** Задержка показа при наведении (мс) */
  delayMs?: number;
  /** Отключить показ (например, пока открыт кликовый поповер) */
  disabled?: boolean;
  children: ReactNode;
}

/**
 * Быстрый десктопный hover/focus-тултип в React Portal.
 * Никогда не обрезается контейнерами overflow и не выходит за края viewport.
 * На сенсорных устройствах (pointer: coarse / hover: none) не мешает тапу.
 */
export function HoverTooltip({
  title,
  content,
  width = 256,
  delayMs = 260,
  disabled = false,
  children,
}: HoverTooltipProps) {
  const tooltipId = useId();
  const [visible, setVisible] = useState(false);
  const [layout, setLayout] = useState<PopoverLayoutResult | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const canHover = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover)').matches;

  const scheduleShow = useCallback(() => {
    if (disabled || !canHover()) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      setVisible(true);
      timerRef.current = null;
    }, delayMs);
  }, [clearTimer, delayMs, disabled]);

  const hideNow = useCallback(() => {
    clearTimer();
    setVisible(false);
  }, [clearTimer]);

  useEffect(() => {
    if (disabled) hideNow();
  }, [disabled, hideNow]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  // WCAG 1.4.13: dismiss tooltip cleanly on Escape without moving focus
  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hideNow();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, hideNow]);

  const reposition = useCallback(() => {
    if (typeof window === 'undefined' || !anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    const measuredHeight = tipRef.current?.offsetHeight ?? 84;
    const next = computePopoverLayout({
      anchor: rect,
      preferredWidth: width,
      measuredHeight,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      preferredAlign: 'center',
      preferredSide: 'bottom',
      gap: 6,
      padding: 10,
    });
    if (next.isAnchorOffscreen) {
      setVisible(false);
      return;
    }
    setLayout(next);
  }, [width]);

  useLayoutEffect(() => {
    if (!visible) {
      setLayout(null);
      return;
    }
    reposition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [visible, reposition]);

  return (
    <span
      ref={anchorRef}
      className="hover-tooltip-anchor"
      aria-describedby={visible && !disabled ? tooltipId : undefined}
      onMouseEnter={scheduleShow}
      onMouseLeave={hideNow}
      onFocus={scheduleShow}
      onBlur={hideNow}
      onPointerDown={hideNow}
    >
      {children}
      {visible &&
        !disabled &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tipRef}
            id={tooltipId}
            role="tooltip"
            className="portal-hover-tooltip no-print"
            style={
              layout
                ? {
                    top: layout.top,
                    left: layout.left,
                    width: layout.width,
                  }
                : {
                    top: -9999,
                    left: -9999,
                    width,
                    visibility: 'hidden',
                  }
            }
          >
            {title && <strong>{title}</strong>}
            <span>{content}</span>
          </div>,
          document.body,
        )}
    </span>
  );
}
