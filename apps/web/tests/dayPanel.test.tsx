// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { render, cleanup, screen, fireEvent, waitFor } from '@testing-library/react';
import { PRESET_CLASSIC_RU, type DayResult, type DayRequest } from '@jyotish/core';
import { sharedComputeService } from '../src/services/computeService.ts';
import DayPanel from '../src/components/DayPanel.tsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const example = (req: DayRequest): DayResult => {
  const start = Date.parse(req.date + 'T00:00:00+03:00');
  const hour = 3600000;
  const horas = [
    { start: start + 6 * hour, end: start + 7 * hour, lord: 'Venus', night: false },
    { start: start + 7 * hour, end: start + 8 * hour, lord: 'Mercury', night: false },
  ] as const;
  return {
    date: req.date,
    start,
    end: start + 24 * hour,
    rise: start + 6 * hour,
    set: start + 18 * hour,
    weekday: 1,
    rahu: { start: start + 12 * hour, end: start + 13 * hour },
    approximate: false,
    spans: { vara: [], yoga: [], karana: [], nakshatra: [], tithi: [] },
    horas: [...horas],
    civilHoras: [
      ...horas,
      { start: start + 18 * hour, end: start + 24 * hour, lord: 'Moon', night: true },
    ],
    moonSignSpans: [],
  };
};

it('hides expired hours today, offers tomorrow and restores this selection from the reference reader', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-14T19:00:00+03:00'));
  const compute = vi.spyOn(sharedComputeService, 'calcDay').mockImplementation(async (request) => ({
    result: example(request),
    version: 'example',
    computeMs: 1,
  }));
  const renderPanel = (suspended: boolean) => (
    <DayPanel
      locale="ru"
      terminology="localized"
      suspended={suspended}
      city={null}
      onCity={vi.fn()}
      auto={false}
      onAuto={vi.fn()}
      config={PRESET_CLASSIC_RU}
      ephe="ready"
      onClose={vi.fn()}
    />
  );
  const { rerender } = render(renderPanel(false));
  expect(await screen.findByText(/Ночная хора · Луна/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Найти время для занятия'), {
    target: { value: 'Venus' },
  });
  expect(screen.getByRole('status').textContent).not.toContain('06:00');
  fireEvent.click(screen.getByRole('button', { name: 'Посмотреть завтра' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toContain('06:00–07:00'));
  expect(screen.queryByText(/Ночная хора · Луна/)).toBeNull();
  expect(compute.mock.calls[1]![0].date).toBe('2026-12-15');
  rerender(renderPanel(true));
  expect(screen.queryByRole('dialog')).toBeNull();
  rerender(renderPanel(false));
  expect((screen.getByLabelText('Найти время для занятия') as HTMLSelectElement).value).toBe(
    'Venus',
  );
  expect(screen.getByRole('status').textContent).toContain('06:00–07:00');
  expect(compute).toHaveBeenCalledTimes(2);
});
