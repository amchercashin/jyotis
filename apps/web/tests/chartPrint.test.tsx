// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useChartPrint } from '../src/hooks/useChartPrint.ts';

vi.mock('../src/components/PrintSheet.tsx', () => ({ PrintSheet: () => null }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'fonts');
  Reflect.deleteProperty(navigator, 'standalone');
  document.body.removeAttribute('data-print-ready');
});

const initial = {
  activeId: 'example',
  currentDraftSignature: 'example-v1',
  chartName: 'Test',
  birthDate: '2000-09-10',
  anonymize: false,
  status: 'ready' as 'ready' | 'calculating' | 'blocked',
};

it.each([
  { change: 'background calculation', during: { status: 'calculating' as const }, jobs: 1 },
  { change: 'privacy switch', during: { anonymize: true }, jobs: 0 },
  { change: 'changed notes', during: { currentDraftSignature: 'example-v2' }, jobs: 0 },
  { change: 'another chart', during: { activeId: 'other' }, jobs: 0 },
  { change: 'blocked export', during: { status: 'blocked' as const }, jobs: 0 },
])('a pending print handles $change while the font loads', async ({ during, jobs }) => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  Object.defineProperty(document, 'fonts', { value: { load: async () => [] }, configurable: true });
  const toast = vi.fn();
  const { result, rerender } = renderHook(
    (state) => useChartPrint(state, 'en', state.anonymize, state.status, toast),
    { initialProps: initial },
  );
  document.body.setAttribute('data-print-ready', '');
  act(() => {
    result.current.handlePrint?.();
  });
  rerender({ ...initial, ...during });
  await act(async () => {
    await vi.dynamicImportSettled();
  });
  expect(result.current.printModule).toBeDefined();
  act(() => {
    vi.advanceTimersToNextFrame();
  });
  expect(print).not.toHaveBeenCalled();
  rerender(initial);
  act(() => {
    vi.advanceTimersToNextFrame();
  });
  expect(print).toHaveBeenCalledTimes(jobs);
  expect(toast).not.toHaveBeenCalled();
});

it('accepts a click during a background refresh but never prints the previous result', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  Object.defineProperty(document, 'fonts', { value: { load: async () => [] }, configurable: true });
  const toast = vi.fn();
  const { result, rerender } = renderHook(
    (status: typeof initial.status) => useChartPrint(initial, 'en', false, status, toast),
    { initialProps: 'blocked' as typeof initial.status },
  );
  expect(result.current.handlePrint).toBeUndefined();
  await act(async () => {
    await result.current.loadPrintSheet();
  });
  rerender('calculating');
  act(() => {
    result.current.handlePrint?.();
    result.current.handlePrint?.();
    vi.advanceTimersToNextFrame();
  });
  expect(print).not.toHaveBeenCalled();
  document.body.setAttribute('data-print-ready', '');
  rerender('ready');
  act(() => {
    vi.advanceTimersToNextFrame();
  });
  expect(print).toHaveBeenCalledTimes(1);
  expect(toast).not.toHaveBeenCalled();
});

it.each([
  {
    change: 'calculation finishing for the same chart',
    during: { status: 'calculating' as const },
    offer: true,
  },
  { change: 'privacy switch', during: { anonymize: true }, offer: false },
  { change: 'another chart', during: { activeId: 'other' }, offer: false },
  { change: 'changed notes', during: { currentDraftSignature: 'changed' }, offer: false },
  { change: 'blocked export', during: { status: 'blocked' as const }, offer: false },
])('iOS silent print handles $change before opening the PDF', async ({ during, offer }) => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone)');
  Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
  vi.spyOn(window, 'print').mockImplementation(() => {});
  Object.defineProperty(document, 'fonts', { value: { load: async () => [] }, configurable: true });
  const toast = vi.fn();
  const { result, rerender } = renderHook(
    (state) => useChartPrint(state, 'en', state.anonymize, state.status, toast),
    { initialProps: initial },
  );
  document.body.setAttribute('data-print-ready', '');
  await act(async () => result.current.loadPrintSheet());
  act(() => result.current.handlePrint?.());
  rerender({ ...initial, ...during });
  act(() => {
    vi.advanceTimersByTime(1500);
  });
  expect(result.current.printFallback).toBeNull();
  rerender(initial);
  if (offer) {
    expect(result.current.printFallback).toMatchObject({ title: expect.stringContaining('Test') });
    act(() => result.current.printFallback?.onClose());
  }
  expect(result.current.printFallback).toBeNull();
});
