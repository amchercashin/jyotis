import { expect, test } from '@playwright/test';

test('a narrow reader opens a linked stanza above the index and keeps the selected edition', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?window=pedia#pedia/text/bphs/35/38');
  const verse = page.locator('#pedia-passage-v38');
  await expect(verse).toContainText('йоге Чхатра');
  await expect(verse).toContainText('Вариант ātapatre');
  await expect(verse).toBeInViewport();
  await expect(page.locator('.pedia-sidebar')).toBeHidden();
  await expect(page.getByRole('link',{name:'Джха, 1952 · скан'})).toHaveAttribute('href',/\/page\/n216\/mode\/1up$/);
  await page.locator('.pedia-toc-toggle').click();
  await page.getByRole('button',{name:/^29\. Пады домов/}).click();
  await expect(page.locator('.pedia-sidebar')).toBeHidden();
  await expect(page.locator('#pedia-passage-v29')).toContainText('bādhavarjitāḥ');
  await expect(page.getByRole('link',{name:'Викитека · оригинал и история'})).toHaveAttribute('href',/oldid=74906$/);
});
