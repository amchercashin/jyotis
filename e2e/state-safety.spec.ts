import { expect, test, type Dialog, type Page } from '@playwright/test';

const APP = '/';

async function waitForApp(page: Page) {
  const mobile = (page.viewportSize()?.width ?? 1440) <= 820;
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('button', { name: mobile ? 'Ввод / База' : 'Ввод — данные карты' }),
  ).toBeVisible();
  // Wait for the first real calculation (not a fixed delay) so Save/AI/share
  // are enabled and the chart is rendered before interacting with it.
  await expect(page.locator('.charts-panel svg').first()).toBeVisible({ timeout: 25_000 });
  if (!mobile) {
    await expect(page.locator('.right-meta-who strong')).not.toBeEmpty();
    await expect(page.getByRole('button', { name: 'Ссылка' })).toBeEnabled();
  }
  await page.waitForTimeout(250);
}

async function startNewChart(page: Page) {
  await page.getByRole('button', { name: 'Ввод — данные карты' }).click();
  await page.locator('.sidebar-col').getByRole('button', { name: 'Новая карта' }).click();
}

async function savedCharts(page: Page) {
  return page.evaluate(async () => {
    const req = indexedDB.open('jyotish-workbench-db');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const all = await new Promise<Array<Record<string, unknown>>>((resolve, reject) => {
      const tx = db.transaction('charts', 'readonly');
      const get = tx.objectStore('charts').getAll();
      get.onsuccess = () => resolve(get.result as Array<Record<string, unknown>>);
      get.onerror = () => reject(get.error);
    });
    db.close();
    return all.filter((chart) => !chart.deletedAt);
  });
}

async function draftKeys(page: Page) {
  return page.evaluate(() =>
    Object.keys(localStorage).filter((key) => key.includes('jyotish_chart_draft_v1')),
  );
}

/**
 * Clicks the Share button and returns the copied URL.
 * Chromium allows programmatic `navigator.clipboard.readText()` with granted permissions;
 * WebKit blocks `readText()` outside a native paste gesture, so we passively observe the
 * text passed to `writeText` / `execCommand('copy')` while letting the real copy run.
 */
async function copyShareLink(page: Page, browserName: string): Promise<string> {
  if (browserName === 'webkit') {
    await page.evaluate(() => {
      const w = window as unknown as { __pwCopiedText?: string; __pwClipboardPatched?: boolean };
      w.__pwCopiedText = '';
      if (w.__pwClipboardPatched) return;
      w.__pwClipboardPatched = true;
      const clip = navigator.clipboard;
      if (clip?.writeText) {
        const origWrite = clip.writeText.bind(clip);
        Object.defineProperty(clip, 'writeText', {
          configurable: true,
          value: async (text: string) => {
            w.__pwCopiedText = text;
            return origWrite(text);
          },
        });
      }
      const origExec = document.execCommand.bind(document);
      document.execCommand = (commandId: string, showUI?: boolean, value?: string) => {
        if (commandId === 'copy') {
          const active = document.activeElement;
          if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) {
            w.__pwCopiedText = active.value;
          } else {
            w.__pwCopiedText = window.getSelection()?.toString() ?? '';
          }
        }
        return origExec(commandId, showUI, value);
      };
    });
  }
  await page.getByRole('button', { name: 'Ссылка' }).click();
  await expect(page.locator('.toast')).toContainText('скопирована');
  if (browserName === 'webkit') {
    return page.evaluate(
      () => (window as unknown as { __pwCopiedText?: string }).__pwCopiedText ?? '',
    );
  }
  return page.evaluate(() => navigator.clipboard.readText());
}

test('chart workspace returns from drawers, day and knowledge without losing the current chart', async ({
  page,
}) => {
  await waitForApp(page);
  const rail = page.locator('.activity-rail');
  await expect(rail.getByRole('button', { name: /^(Карта|Новая карта)$/ })).toHaveCount(0);
  const openDb = rail.getByRole('button', { name: 'База карт' });
  await openDb.click();
  const db = page.locator('.drawer-db-panel');
  await expect(db.locator('.saved-list > :first-child')).toHaveText('Новая карта');
  await expect(db.locator('.saved-item-name')).toHaveText([
    'Альберт Эйнштейн',
    'Владимир Владимирович Путин',
    'Дональд Трамп',
  ]);
  await expect(db.locator('.saved-item').nth(1).locator('.rodden-badge')).toContainText('DD');
  await db.getByRole('button', { name: 'Известные карты (36)' }).click();
  await expect(db.locator('.saved-new')).toHaveCount(0);
  await expect(db.locator('.lib-item')).toHaveCount(36);
  await db.getByRole('button', { name: 'Мои карты (3)' }).click();
  await db.locator('.saved-item-name').last().click();
  const title = page.locator('.right-meta-who strong');
  await expect(title).toHaveText('Дональд Трамп');
  await rail.getByRole('button', { name: 'Ввод — данные карты' }).click();
  await expect(page.getByLabel('Имя / название')).toHaveValue('Дональд Трамп');
  await page.locator('.drawer-backdrop').click({ position: { x: 820, y: 260 } });
  await expect(page.getByLabel('Имя / название')).toBeHidden();
  await openDb.click();
  await db.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(db).toBeHidden();
  await rail.getByRole('button', { name: 'День' }).click();
  await page.locator('.day-overlay').click({ position: { x: 4, y: 4 } });
  await expect(page.locator('.day-overlay')).toBeHidden();
  const knowledge = rail.getByRole('button', { name: /^Знания/ });
  for (const name of ['Закрыть «Знания»', 'К карте']) {
    await knowledge.click();
    await expect(page.locator('.pedia-shell')).toBeVisible();
    await page.locator('.pedia-header').getByRole('button', { name }).click();
    await expect(page.locator('.pedia-shell')).toBeHidden();
    await expect(title).toHaveText('Дональд Трамп');
  }
});

test('creating from My Charts respects cancelled edits and only adds a row after Save', async ({
  page,
}) => {
  await waitForApp(page);
  const field = page.getByLabel('Имя / название');
  await page.getByRole('button', { name: 'Ввод — данные карты' }).click();
  await field.fill('Мой черновик');
  await page.getByRole('button', { name: 'База карт' }).click();
  const create = page.locator('.saved-new');
  page.once('dialog', (dialog) => dialog.dismiss());
  await create.click();
  await expect(create).toBeVisible();
  await expect(page.locator('.right-meta-who strong')).toHaveText('Мой черновик');
  page.once('dialog', (dialog) => dialog.accept());
  await create.click();
  await expect(field).toHaveValue('Новая карта');
  expect(await savedCharts(page)).toHaveLength(3);
  await field.fill('Тестовая карта из базы');
  await page.getByRole('button', { name: 'Сохранить карту' }).first().click();
  await expect.poll(() => savedCharts(page)).toHaveLength(4);
  await page.getByRole('button', { name: 'База карт' }).click();
  await expect(page.locator('.saved-item-name').first()).toHaveText('Тестовая карта из базы');
});

test('Knowledge stays closable beside the chart and on a narrow phone', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'jyotish_ui_prefs_v1',
      JSON.stringify({
        locale: 'en',
        pediaDockMode: 'docked',
        theme: 'graphite',
      }),
    );
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.charts-panel svg').first()).toBeVisible();
  await page.getByRole('button', { name: /^Library/ }).click();
  await expect(page.locator('.presentation-docked')).toBeVisible();
  const close = page.getByRole('button', { name: 'Close library' });
  await close.click();
  await expect(page.locator('.pedia-shell')).toBeHidden();

  await page.setViewportSize({ width: 320, height: 700 });
  await page.locator('.overflow-anchor [aria-controls="mobile-overflow-menu"]').click();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  const toggle = page.locator('.pedia-toc-toggle');
  for (const label of ['Read', 'Index']) {
    await expect(toggle).toHaveText(label);
    const gap = await page.locator('.pedia-header').evaluate((header) => {
      const left = header.querySelector('.pedia-toc-toggle')!.getBoundingClientRect();
      const right = header.querySelector('.pedia-header-actions')!.getBoundingClientRect();
      return right.left - left.right;
    });
    expect(gap).toBeGreaterThan(0);
    await toggle.click();
  }
  await close.click();
  await expect(page.locator('.mobile-nav-btn.active')).toHaveText('Charts');
});

test('S1: a new chart keeps the previous city visible and warns instead of inheriting silently', async ({
  page,
}) => {
  await waitForApp(page);
  await startNewChart(page);
  await expect(page.locator('.toast')).toContainText('Локация «');
  await expect(page.locator('input[placeholder*="Город"]')).toHaveValue(/Ульм/);
  // Coordinates/zone belong to that visibly carried city, not to an empty label.
  await expect(page.locator('input[placeholder="55.7558"]')).toHaveValue('48.4011');
  await expect(page.locator('input[placeholder="37.6173"]')).toHaveValue('9.9876');
});

test('S2: edits autosave as a draft, survive reload with a toast, and are cleared after Save', async ({
  page,
}) => {
  await waitForApp(page);
  await startNewChart(page);
  await page.getByLabel('Имя / название').fill('E2E Draft Chart');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Заметки/ }).click();
  const notes = page.locator('textarea[aria-label="Заметки"]');
  await expect(notes).toHaveAttribute('placeholder', /Черновик сохраняется/);
  await notes.fill('Черновик E2E не должен потеряться');
  await page.waitForTimeout(600);
  expect(await draftKeys(page)).toHaveLength(1);

  // The beforeunload prompt must allow the reload, then the draft is restored.
  page.once('dialog', (dialog) => dialog.accept());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Ввод — данные карты' })).toBeVisible();
  await expect(page.locator('.toast')).toContainText('Восстановлен несохранённый черновик');
  await page.getByRole('button', { name: /^Заметки/ }).click();
  await expect(page.locator('textarea[aria-label="Заметки"]')).toHaveValue(
    'Черновик E2E не должен потеряться',
  );
  await expect(page.locator('.right-meta-dirty')).toBeVisible();

  await page.getByRole('button', { name: 'Сохранить карту' }).click();
  await expect(page.locator('.toast')).toContainText('сохранена локально');
  expect(await draftKeys(page)).toHaveLength(0);

  // Clean reload: no beforeunload dialog, saved chart is loaded, no draft returns.
  let unexpectedDialog = false;
  const onDialog = (dialog: Dialog) => {
    unexpectedDialog = true;
    void dialog.accept();
  };
  page.on('dialog', onDialog);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.right-meta-who strong')).toContainText('E2E Draft Chart');
  expect(unexpectedDialog).toBe(false);
  page.off('dialog', onDialog);
  expect(await draftKeys(page)).toHaveLength(0);
});

test('S2b: discarding the restored draft via toast clears it and returns to the saved chart', async ({
  page,
}) => {
  await waitForApp(page);
  await startNewChart(page);
  await page.getByLabel('Имя / название').fill('E2E Draft To Discard');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Заметки/ }).click();
  await page.locator('textarea[aria-label="Заметки"]').fill('Черновик для отказа');
  await page.waitForTimeout(600);
  expect(await draftKeys(page)).toHaveLength(1);

  page.once('dialog', (dialog) => dialog.accept());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.toast')).toContainText('Восстановлен несохранённый черновик');
  await expect(page.locator('.toast .toast-action')).toHaveText('Сбросить черновик');
  await page.locator('.toast .toast-action').click();
  await expect(page.locator('.toast')).toHaveCount(0);
  await expect(page.locator('.right-meta-who strong')).toContainText('Альберт Эйнштейн');
  expect(await draftKeys(page)).toHaveLength(0);
});

test('S3: #chart is consumed, loads the snapshot, and Save+reload does not fork it', async ({
  page,
  browser,
  browserName,
}) => {
  await waitForApp(page);
  await startNewChart(page);
  await page.getByLabel('Имя / название').fill('E2E Shared Link');
  await page.getByRole('button', { name: 'Сохранить карту' }).first().click();
  await expect(page.locator('.toast')).toContainText('сохранена локально');
  await page.keyboard.press('Escape');
  const link = await copyShareLink(page, browserName);
  expect(link).toContain('#chart=');

  const recipient = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page2 = await recipient.newPage();
  try {
    await page2.goto(link, { waitUntil: 'domcontentloaded' });
    await expect(page2.locator('.right-meta-who strong')).toContainText('E2E Shared Link');
    expect(await page2.evaluate(() => location.hash)).toBe('');

    await page2.getByRole('button', { name: 'Данные карты' }).click();
    await page2.getByRole('button', { name: 'Сохранить карту' }).first().click();
    await expect(page2.locator('.toast')).toContainText('сохранена локально');
    await page2.keyboard.press('Escape');
    const savedId = (await savedCharts(page2)).find((c) => c.name === 'E2E Shared Link')?.id;
    expect(savedId).toBeTruthy();

    await page2.reload({ waitUntil: 'domcontentloaded' });
    await expect(page2.locator('.right-meta-who strong')).toContainText('E2E Shared Link');
    expect(await page2.evaluate(() => location.hash)).toBe('');
    await page2.getByRole('button', { name: 'Данные карты' }).click();
    await page2.getByRole('button', { name: 'Сохранить карту' }).first().click();
    await expect(page2.locator('.toast')).toContainText('сохранена локально');
    const rows = await savedCharts(page2);
    expect(rows.filter((c) => c.name === 'E2E Shared Link')).toHaveLength(1);
    expect(rows.find((c) => c.name === 'E2E Shared Link')?.id).toBe(savedId);
  } finally {
    await recipient.close();
  }
});

test('S3b: a chart hash pasted into an open dirty tab asks first and consumes the hash', async ({
  page,
  context,
  browserName,
}) => {
  await waitForApp(page);
  const target = await context.newPage();
  await waitForApp(target);
  await startNewChart(target);
  await target.getByLabel('Имя / название').fill('E2E Hash Target');
  await target.getByRole('button', { name: 'Сохранить карту' }).first().click();
  await expect(target.locator('.toast')).toContainText('сохранена локально');
  await target.keyboard.press('Escape');
  const link = await copyShareLink(target, browserName);
  const hash = link.split('#')[1]!;
  await target.close();

  await page.getByRole('button', { name: /^Заметки/ }).click();
  await page.locator('textarea[aria-label="Заметки"]').fill('Черновик перед переходом');
  await page.waitForTimeout(500);

  page.once('dialog', (dialog) => dialog.dismiss());
  await page.evaluate((h) => {
    location.hash = h;
  }, hash);
  await expect(page.locator('.right-meta-who strong')).toContainText('Альберт Эйнштейн');
  expect(await page.evaluate(() => location.hash)).toBe('');
  await expect(page.locator('textarea[aria-label="Заметки"]')).toHaveValue(
    'Черновик перед переходом',
  );

  page.once('dialog', (dialog) => dialog.accept());
  await page.evaluate((h) => {
    location.hash = h;
  }, hash);
  await expect(page.locator('.right-meta-who strong')).toContainText('E2E Hash Target');
  expect(await page.evaluate(() => location.hash)).toBe('');
});

test('S4: a second tab receives updates and resolves a concurrent save with a separate copy', async ({
  page,
  context,
}) => {
  await waitForApp(page);
  const page2 = await context.newPage();
  await waitForApp(page2);

  for (const p of [page, page2]) {
    await p.getByRole('button', { name: /^Заметки/ }).click();
  }
  const notes1 = page.locator('textarea[aria-label="Заметки"]');
  const notes2 = page2.locator('textarea[aria-label="Заметки"]');

  // Clean tab receives the other tab's saved edit.
  await notes1.fill('E2E sync from tab 1');
  await page.getByRole('button', { name: 'Сохранить карту' }).click();
  await expect(page2.locator('.toast')).toContainText('обновлена в другой вкладке');
  await expect(notes2).toHaveValue('E2E sync from tab 1');

  // Both tabs go dirty; tab 1 saves first; tab 2 is offered a separate copy.
  await notes1.fill('E2E main version');
  await notes2.fill('E2E concurrent version');
  await page.getByRole('button', { name: 'Сохранить карту' }).click();
  await expect(page2.locator('.toast')).toContainText('изменена в другой вкладке');
  page2.once('dialog', (dialog) => dialog.accept());
  await page2.getByRole('button', { name: 'Сохранить карту' }).click();
  await expect(page2.locator('.toast')).toContainText('отдельной копией');
  await expect(page2.locator('.right-meta-who strong')).toContainText('копия');

  const rows = await savedCharts(page2);
  const main = rows.find((c) => c.notes === 'E2E main version');
  const copy = rows.find((c) => c.notes === 'E2E concurrent version');
  expect(main).toBeTruthy();
  expect(copy).toBeTruthy();
  expect(copy?.id).not.toBe(main?.id);
  expect(copy?.name).toContain('копия');
  await page2.close();
});

test('S5: a preview time shift blocks Save, Share, Print and AI', async ({ page }) => {
  await waitForApp(page);
  await page.locator('button.sens-pill').click();
  await page.getByRole('button', { name: '+5м', exact: true }).click();
  await expect(page.locator('.time-shift-pill')).toHaveText('+5м');

  await expect(page.getByRole('button', { name: 'Ссылка' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Печать', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Подготовить вопрос для ИИ' })).toBeDisabled();
  await page.getByRole('button', { name: 'Данные карты' }).click();
  await expect(page.getByRole('button', { name: 'Сохранить карту' }).first()).toBeDisabled();
  await page.keyboard.press('Escape');

  await page.locator('button.sens-pill').click();
  await page.getByRole('button', { name: 'Сбросить', exact: true }).click();
  await expect(page.locator('.time-shift-pill')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ссылка' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Подготовить вопрос для ИИ' })).toBeEnabled();
});

test('S3c: an unsaved shared-link snapshot survives a reload without Save', async ({
  page,
  browser,
  browserName,
}) => {
  await waitForApp(page);
  await startNewChart(page);
  await page.getByLabel('Имя / название').fill('E2E Shared Reload');
  await page.getByRole('button', { name: 'Сохранить карту' }).first().click();
  await expect(page.locator('.toast')).toContainText('сохранена локально');
  await page.keyboard.press('Escape');
  const link = await copyShareLink(page, browserName);
  expect(link).toContain('#chart=');

  const recipient = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page2 = await recipient.newPage();
  try {
    await page2.goto(link, { waitUntil: 'domcontentloaded' });
    await expect(page2.locator('.right-meta-who strong')).toContainText('E2E Shared Reload');
    // The consumed hash snapshot is an unsaved draft until the user presses Save.
    await expect(page2.locator('.right-meta-dirty')).toBeVisible();
    await expect.poll(() => draftKeys(page2)).toHaveLength(1);
    expect(await page2.evaluate(() => location.hash)).toBe('');

    page2.once('dialog', (dialog) => dialog.accept());
    await page2.reload({ waitUntil: 'domcontentloaded' });
    await expect(page2.locator('.right-meta-who strong')).toContainText('E2E Shared Reload');
    await expect(page2.locator('.toast')).toContainText('Восстановлен несохранённый черновик');
    expect(await page2.evaluate(() => location.hash)).toBe('');
    expect((await savedCharts(page2)).filter((c) => c.name === 'E2E Shared Reload')).toHaveLength(
      0,
    );
  } finally {
    await recipient.close();
  }
});

test('S1b: holding a city option for 500 ms still selects it', async ({ page }) => {
  await waitForApp(page);
  await startNewChart(page);
  await expect(page.locator('.toast')).toContainText('Локация «');
  await expect(page.getByText(/Локация перенесена из предыдущей карты/)).toBeVisible();
  const cityInput = page.getByRole('textbox', { name: 'Город рождения (офлайн 42k)' });
  await cityInput.fill('Москва');
  const option = page.getByRole('button', { name: /Москва \(Moscow\) RU-MOW/ });
  await expect(option).toBeVisible();
  const box = await option.boundingBox();
  if (!box) throw new Error('City option has no bounding box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await page.mouse.up();
  await expect(cityInput).toHaveValue(/Москва/);
  await expect(cityInput).not.toHaveValue(/Ульм/);
  await expect(page.getByText(/Локация перенесена из предыдущей карты/)).toHaveCount(0);
});

test('boot: missing timezone data dismisses the splash and exposes recovery', async ({
  page,
  context,
}) => {
  await context.route('**/geo/tz-transitions.json.gz*', (route) => route.abort());
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#jyotish-boot')).toHaveCount(0, { timeout: 25_000 });
  // The starter Einstein chart is a documented manual LMT record and therefore
  // does not need the tz database. A new chart switches to automatic lookup,
  // which is the path that must recover when the timezone dataset is missing.
  await startNewChart(page);
  await expect(page.getByRole('alert')).toContainText(
    'Не удалось проверить часовой пояс. Проверьте смещение UTC.',
    { timeout: 20_000 },
  );
  const manualBtn = page.getByRole('button', { name: /^Задать вручную UTC/ });
  await expect(manualBtn).toBeVisible();
  // Must NOT leak Einstein's historical LMT (+00:39:57) into the 2026 recovery button.
  await expect(manualBtn).not.toContainText('00:39');
});

test('boot: missing timezone data also dismisses the splash when the top chart uses auto-UTC', async ({
  page,
  context,
}) => {
  // First boot normally and save a chart with automatic UTC lookup (isManualOffset: false)
  // so it becomes list[0] on the next load.
  await waitForApp(page);
  await startNewChart(page);
  await page.getByLabel('Имя / название').fill('Auto-UTC Boot Chart');
  await page.getByRole('button', { name: 'Сохранить карту' }).click();
  await expect(page.locator('.toast')).toContainText('сохранена');

  // Now block tzdb before reloading: boot MUST dismiss #jyotish-boot via zoneFailed recovery
  // and immediately expose "Проверить UTC".
  await context.route('**/geo/tz-transitions.json.gz*', (route) => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#jyotish-boot')).toHaveCount(0, { timeout: 25_000 });
  await expect(page.getByRole('button', { name: 'Проверить UTC' })).toBeVisible({
    timeout: 20_000,
  });
});

test('S2c: closing a tab leaves a recoverable draft for the next tab', async ({
  page,
  context,
}) => {
  await waitForApp(page);
  await startNewChart(page);
  await page.getByLabel('Имя / название').fill('E2E Closed Tab Draft');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Заметки/ }).click();
  await page.locator('textarea[aria-label="Заметки"]').fill('Черновик из закрытой вкладки');
  await page.waitForTimeout(700);

  await page.close();
  const nextTab = await context.newPage();
  await nextTab.goto(APP, { waitUntil: 'domcontentloaded' });
  await expect(nextTab.locator('.toast')).toContainText('Восстановлен несохранённый черновик');
  await expect(nextTab.locator('.right-meta-who strong')).toContainText('E2E Closed Tab Draft');
  await nextTab.getByRole('button', { name: /^Заметки/ }).click();
  await expect(nextTab.locator('textarea[aria-label="Заметки"]')).toHaveValue(
    'Черновик из закрытой вкладки',
  );
  await nextTab.close();
});

test.describe('mobile dirty badge', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('new chart opens the data tab and closing Knowledge restores charts', async ({ page }) => {
    await waitForApp(page);
    await page.getByRole('button', { name: 'Ввод / База' }).tap();
    await page.getByRole('button', { name: 'Мои карты' }).tap();
    await expect(page.locator('.saved-item-name')).toHaveCount(3);
    await expect(page.locator('.saved-item-name').last()).toBeInViewport();
    await page.locator('.saved-new').tap();
    await expect(page.locator('.mobile-db-tab.active')).toHaveText('Данные');
    await expect(page.getByLabel('Имя / название')).toHaveValue('Новая карта');
    await page.locator('.overflow-anchor [aria-controls="mobile-overflow-menu"]').tap();
    await page.getByRole('button', { name: 'Знания' }).tap();
    await page.getByRole('button', { name: 'Закрыть «Знания»' }).tap();
    await expect(page.locator('.mobile-nav-btn.active')).toHaveText('Карты');
    await expect(page.locator('.charts-panel svg').first()).toBeVisible();
    expect(await savedCharts(page)).toHaveLength(3);
  });

  test('appears after an edit and opens the data section', async ({ page }) => {
    await waitForApp(page);
    const bottomNav = page.getByRole('button', { name: 'Ввод / База' });
    await bottomNav.click();
    await page.getByLabel('Имя / название').first().fill('E2E Mobile Draft');
    await page.waitForTimeout(450);
    const badge = page.locator('.mobile-dirty-badge');
    await expect(badge).toBeVisible();
    await expect(badge).toContainText('Не сохранено');
    // The badge lives in the topbar, so it is visible in every mobile section
    // and never covers the data drawer's action buttons.
    await page.getByRole('button', { name: 'Карты', exact: true }).click();
    await expect(badge).toBeVisible();
  });

  test('Simple mode on mobile switches houses and planets inline without opening the astrologer sheet', async ({
    page,
  }) => {
    await waitForApp(page);
    await page.getByRole('button', { name: 'Простой' }).first().click();
    await expect(page.getByTestId('simple-reading-workspace')).toBeVisible();

    // "12 сфер": tapping house 7 updates plain-language detail immediately with no modal sheet
    await page.getByRole('tab', { name: '12 сфер' }).click();
    await page.getByRole('button', { name: /7\.\s*брак и торговля/i }).click();
    await expect(page.getByRole('dialog', { name: 'Досье грахи' })).toHaveCount(0);
    await expect(page.getByTestId('simple-house-detail')).toContainText('7-й дом');
    await expect(page.getByTestId('simple-house-detail')).toContainText('О чём сфера:');

    // "9 планет": tapping Mars then Rahu switches the plain-language reading immediately
    await page.getByRole('tab', { name: /9 планет/ }).click();
    const planetsPanel = page.getByRole('tabpanel', { name: /9 планет/ });
    await planetsPanel.getByRole('button', { name: /Марс/ }).click();
    await expect(page.getByRole('dialog', { name: 'Досье грахи' })).toHaveCount(0);
    await expect(page.getByTestId('simple-selected-planet')).toContainText('Марс ·');

    await planetsPanel.getByRole('button', { name: /Раху/ }).click();
    await expect(page.getByRole('dialog', { name: 'Досье грахи' })).toHaveCount(0);
    await expect(page.getByTestId('simple-selected-planet')).toContainText('Раху ·');
    await expect(page.getByTestId('simple-selected-planet')).toContainText('нет собственных домов');
  });
});
