import { expect, test, type Page } from '@playwright/test';

type Locale = 'ru' | 'en';
const desktopPrint = '.activity-rail button:has(.lucide-printer)';

async function openChart(page: Page, locale: Locale) {
  await page.addInitScript((locale) => {
    if (!localStorage.getItem('jyotish_ui_prefs_v1')) {
      localStorage.setItem(
        'jyotish_ui_prefs_v1',
        JSON.stringify({
          locale,
          theme: 'paper',
          experienceMode: 'astrologer',
        }),
      );
    }
    // Observe precisely what was ready when the app invoked the native dialog.
    window.print = () => {
      document.body.dataset.printTitle = document.title;
      document.body.dataset.printCount = String(
        document.querySelectorAll('[data-print-ready] .print-page').length,
      );
    };
  }, locale);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator(desktopPrint)).toBeEnabled({ timeout: 25_000 });
}

async function checkPages(page: Page, browserName: string, count: number) {
  await expect(page.locator('body')).toHaveAttribute('data-print-count', String(count));
  await page.emulateMedia({ media: 'print' });
  const sheets = page.locator('.print-paper');
  await expect(sheets).toHaveCount(count);
  const overflow = await sheets.evaluateAll((pages) =>
    pages.flatMap((page) =>
      [
        page,
        ...page.querySelectorAll(
          '.print-page-body, .print-section, .print-subbox, .print-table, .print-header',
        ),
      ]
        .filter(
          (el) =>
            !el.clientHeight ||
            el.scrollHeight > el.clientHeight + 1 ||
            el.scrollWidth > el.clientWidth + 1,
        )
        .map((el) => el.className),
    ),
  );
  expect(overflow).toEqual([]);
  if (browserName === 'chromium') {
    // Printing can fragment a sheet even when its DOM geometry looks correct.
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page\b/g)?.length).toBe(count);
    const sizes = [...pdf.matchAll(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/g)];
    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) {
      expect(Math.abs(Number(size[1]) - 595.28)).toBeLessThan(1);
      expect(Math.abs(Number(size[2]) - 841.89)).toBeLessThan(1);
    }
  }
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => {
    delete document.body.dataset.printCount;
  });
}

for (const locale of ['ru', 'en'] as const) {
  const ru = locale === 'ru';
  const name = ru ? 'Альберт Эйнштейн' : 'Albert Einstein';

  test(`A4 ${locale} · cold print and mobile standalone use the same sheets`, async ({
    page,
    browserName,
  }) => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/roboto-latin-wght-normal.*\.woff2/, async (route) => {
      await pending;
      await route.continue();
    });
    await openChart(page, locale);
    await page.locator(desktopPrint).click();
    expect(await page.locator('body').getAttribute('data-print-count')).toBeNull();
    release();
    await expect(page.locator('.print-title')).toHaveText(name);
    await expect(page.locator('body')).toHaveAttribute('data-print-title', new RegExp(name));
    await checkPages(page, browserName, 3);
    const reference = await page.locator('.print-paper').allTextContents();
    if (!ru) expect(reference.join('')).not.toMatch(/[А-Яа-яЁё]/);

    await page.evaluate((locale) => {
      localStorage.setItem(
        'jyotish_ui_prefs_v1',
        JSON.stringify({
          locale,
          theme: 'graphite',
          experienceMode: 'simple',
          terminology: 'sanskrit',
          chartStyle: 'south',
          retroStyle: 'rx',
          layers: { degrees: false, statuses: false, upagrahas: true, moonHouses: true },
        }),
      );
      localStorage.setItem('jyotish_chart_slots', JSON.stringify(['D7', 'D2', 'D3', 'D12']));
    }, locale);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'standalone', { value: true });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.print-title')).toHaveText(name);
    await page.locator('.mobile-topbar .overflow-anchor > button').click();
    await page.locator('#mobile-overflow-menu button:has(.lucide-printer)').click();
    await page.addStyleTag({
      content: '@media print { @page { size: A4 portrait; margin: 24mm 10mm; } }',
    });
    await checkPages(page, browserName, 3);
    expect(await page.locator('.print-paper').allTextContents()).toEqual(reference);
  });

  test(`A4 ${locale} · every library chart prints on three complete sheets`, async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    await openChart(page, locale);
    await expect(page.locator('.print-title')).toHaveText(name);
    for (let i = 0; i < 36; i++) {
      await page.locator('.activity-rail button:has(.rail-count)').click();
      await page.locator('.db-view-tabs button').last().click();
      const entry = page.locator('.lib-item .saved-item-name').nth(i);
      const chartName = (await entry.innerText()).trim();
      await test.step(chartName, async () => {
        await entry.click();
        await expect(page.locator('.print-title')).toHaveText(chartName);
        await page.locator(desktopPrint).click();
        const sheets = page.locator('.print-paper');
        await expect(sheets.nth(0).locator('.print-chart-box svg')).toHaveCount(4);
        await expect(sheets.nth(0).locator('.print-table tbody tr')).toHaveCount(9);
        await expect(sheets.nth(1).locator('.print-overview')).toHaveCount(1);
        await expect(sheets.nth(1).locator('.print-chalit-block tbody tr')).toHaveCount(12);
        await expect(sheets.nth(2).locator('.print-yogas-section')).toHaveCount(1);
        await expect(sheets.nth(2).locator('.print-notes-section')).toHaveCount(1);
        if (!ru) expect((await sheets.allTextContents()).join('')).not.toMatch(/[А-Яа-яЁё]/);
        await checkPages(page, browserName, 3);
      });
    }
  });

  test(`A4 ${locale} · long private notes continue without loss and disappear on anonymization`, async ({
    page,
    browserName,
  }) => {
    await openChart(page, locale);
    await expect(page.locator('.print-title')).toHaveText(name);
    const client = (ru ? 'Константин Константинопольский ' : 'Alexandra Montgomery-Williams ')
      .repeat(6)
      .trim();
    const place = (ru ? 'Санкт-Петербург ' : 'Newcastle upon Tyne ').repeat(14).trim();
    const notes = Array.from(
      { length: 85 },
      (_, i) => (ru ? 'Личная заметка о времени рождения ' : 'Private birth time observation ') + i,
    );
    notes.push((ru ? 'Ж' : 'W').repeat(1800));
    // Edit only the isolated test profile, retaining the starter id. Switching
    // locale or reloading a customized starter must preserve its contents.
    await page.evaluate(
      ({ client, place, notes }) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('jyotish-workbench-db');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('charts', 'readwrite');
            const store = tx.objectStore('charts');
            const request = store.get('famous-einstein-1879');
            request.onsuccess = () =>
              store.put({
                ...request.result,
                name: client,
                locationName: place,
                notes: notes.join('\n'),
              });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onabort = () => reject(tx.error);
          };
        }),
      { client, place, notes },
    );
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.print-title')).toHaveText(client);
    await expect(page.locator('.print-place-line')).toHaveText(place);
    await page.locator(desktopPrint).click();
    const count = await page.locator('.print-page').count();
    expect(count).toBeGreaterThan(3);
    await checkPages(page, browserName, count);
    expect((await page.locator('.print-notes-para').allTextContents()).join('')).toEqual(
      notes.join(''),
    );
    expect(
      await page.locator('.print-page').last().locator('.print-notes-para').count(),
    ).toBeGreaterThan(1);

    await page
      .getByRole('button', { name: ru ? 'Скрыть имя и место' : 'Hide name and place' })
      .click();
    await page.locator(desktopPrint).click();
    await checkPages(page, browserName, 3);
    const anon = ru ? 'Натив (обезличено)' : 'Native (Anonymized)';
    await expect(page.locator('.print-title')).toHaveText(anon);
    const printed = await page.locator('.print-sheet').textContent();
    expect(printed).not.toContain(client);
    expect(printed).not.toContain(place);
    expect(printed).not.toContain(notes[0]);
    expect(await page.locator('body').getAttribute('data-print-title')).toContain(anon);
    expect(await page.locator('body').getAttribute('data-print-title')).not.toContain(client);
  });
}
