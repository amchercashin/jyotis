import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastState } from '../utils/chartHelpers.ts';

export type ShowToastFn = (
  message: string,
  opts?: { undoLabel?: string; onUndo?: () => void; ms?: number },
) => void;

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearToast = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast: ShowToastFn = useCallback((message, opts) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setToast({
      message,
      ...(opts?.undoLabel ? { undoLabel: opts.undoLabel } : {}),
      ...(opts?.onUndo ? { onUndo: opts.onUndo } : {}),
    });
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, opts?.ms ?? 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return { toast, showToast, clearToast };
}
