import { devices, expect, test, type Page } from '@playwright/test';

test.use({
  userAgent: devices['iPhone 14'].userAgent,
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

async function start(page: Page, locale: 'ru' | 'en', native = false) {
  await page.addInitScript(
    ({ locale, native }) => {
      localStorage.setItem(
        'jyotish_ui_prefs_v1',
        JSON.stringify({
          locale,
          theme: locale === 'ru' ? 'graphite' : 'paper',
          experienceMode: 'simple',
        }),
      );
      Object.defineProperty(navigator, 'standalone', { value: true });
      window.print = () => {
        document.body.dataset.called = 'true';
        // iOS can silently ignore this call without firing either event.
        if (native) {
          window.dispatchEvent(new Event('beforeprint'));
          window.dispatchEvent(new Event('afterprint'));
        }
      };
    },
    { locale, native },
  );
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-print-ready] .print-page')).toHaveCount(3, { timeout: 25_000 });
  await page.locator('.mobile-topbar .overflow-anchor > button').tap();
  return page.locator('#mobile-overflow-menu button:has(.lucide-printer)');
}

test('iOS PWA · Print keeps the native dialog when iOS responds', async ({ page }) => {
  await page.clock.install();
  const button = await start(page, 'ru', true);
  await expect(button).toHaveAccessibleName('Печать');
  await button.tap();
  await expect(page.locator('body')).toHaveAttribute('data-called', 'true');
  await page.clock.fastForward(2000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

for (const locale of ['ru', 'en'] as const) {
  const ru = locale === 'ru';
  test(`iOS PWA ${locale} · silent print offers a printable local document`, async ({ page }) => {
    await page.addInitScript((share) => {
      Object.defineProperty(navigator, 'canShare', { value: () => share });
      Object.defineProperty(navigator, 'share', {
        value: async (data: ShareData) => {
          const [file] = data.files ?? [];
          if (file && navigator.userActivation.isActive) {
            document.body.dataset.shared = [file.name, file.type, file.size].join('|');
          }
          throw new DOMException('Cancelled', 'AbortError');
        },
      });
    }, ru);
    const button = await start(page, locale);
    await button.tap();
    await expect(page.locator('body')).toHaveAttribute('data-called', 'true');
    const dialog = page.getByRole('dialog', { name: ru ? 'Печать' : 'Print' });
    await expect(dialog).toBeVisible();
    const save = dialog.locator('a[download]');
    await expect(save).toBeVisible({ timeout: 15_000 });
    const fileName = await save.getAttribute('download');
    expect(fileName).toContain(ru ? 'Эйнштейн' : 'Einstein');
    const doc = await save.evaluate(async (link: HTMLAnchorElement) => {
      const file = await (await fetch(link.href)).blob();
      const raw = new TextDecoder('latin1').decode(await file.arrayBuffer());
      return {
        type: file.type,
        size: file.size,
        pdf: raw.startsWith('%PDF-') && raw.trimEnd().endsWith('%%EOF'),
        pages: raw.match(/\/Type\s*\/Page\b/g)?.length,
        a4: raw.includes('/MediaBox [0 0 595.28 841.89]'),
      };
    });
    expect(doc).toMatchObject({ type: 'application/pdf', pages: 3, pdf: true, a4: true });
    const share = dialog.getByRole('button', { name: ru ? 'Поделиться' : 'Share' });
    if (ru) {
      await share.tap();
      await expect(page.locator('body')).toHaveAttribute(
        'data-shared',
        `${fileName}|application/pdf|${doc.size}`,
      );
      await expect(save).toBeVisible();
    } else {
      await expect(share).toHaveCount(0);
    }
    await dialog.getByRole('button', { name: ru ? 'Закрыть' : 'Close' }).tap();
    await expect(dialog).toHaveCount(0);
    await page.locator('.mobile-topbar .overflow-anchor > button').tap();
    await expect(button).toHaveAccessibleName(ru ? 'Печать' : 'Print');
  });
}

test('iOS PWA · retry preserves anonymization and a failed share still allows saving', async ({
  page,
}) => {
  const button = await start(page, 'en');
  await page.getByRole('button', { name: 'Hide name and place' }).tap();
  await expect(page.locator('.print-title')).toHaveText('Native (Anonymized)');
  await expect(page.locator('.toast')).toBeVisible();
  await page.evaluate(() => {
    window.print = () => {
      throw new Error('Print unavailable');
    };
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: async () => {
        throw new DOMException('Unavailable', 'NotAllowedError');
      },
    });
  });
  await page.route(/roboto-latin-wght-normal.*\.woff2/, (route) => route.abort(), { times: 1 });
  await page.locator('.mobile-topbar .overflow-anchor > button').tap();
  // The privacy tip lasts 14s. It should not cover Print or show fragments behind the menu.
  await expect(page.locator('.toast')).toBeHidden({ timeout: 1000 });
  await button.tap({ timeout: 4000 });
  const dialog = page.getByRole('dialog', { name: 'Print' });
  await dialog.getByRole('button', { name: 'Retry' }).tap({ timeout: 10_000 });
  const save = dialog.locator('a[download]');
  await expect(save).toHaveAttribute('download', /^Native \(Anonymized\).*\.pdf$/);
  await dialog.getByRole('button', { name: 'Share' }).tap();
  await expect(dialog.getByRole('status')).toContainText('Files');
  await expect(dialog.getByRole('button', { name: 'Share' })).toHaveCount(0, { timeout: 1200 });
  await expect(save).toBeVisible();
});
