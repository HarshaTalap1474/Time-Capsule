const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');

async function screenshot(page, name) {
  if (process.env.CAPTURE_SCREENSHOTS !== 'true') return;
  await fs.mkdir('docs/screenshots', { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: true });
}

test('create, persist, wait for a real one-minute unlock, open, and delete', async ({
  page,
  request,
}) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page.getByText('A promise to my future self')).toBeVisible();
  await page.getByLabel(/Give it a title/).fill('A tiny time-travel experiment');
  await page
    .getByLabel(/Your message/)
    .fill(
      'If you are reading this, a minute has passed. Here is to all the good things still on their way.',
    );
  await page.getByRole('button', { name: '1 minute', exact: true }).click();
  await screenshot(page, 'desktop');

  const createdResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/capsules') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Seal this capsule' }).click();
  const created = await (await createdResponse).json();
  expect(created.message).toBeUndefined();
  expect(created.isLocked).toBe(true);
  const locked = await request.get(`/api/capsules/${created._id}`);
  expect(locked.status()).toBe(403);
  expect(JSON.stringify(await locked.json())).not.toContain('If you are reading this');

  await page.reload();
  const card = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: created.title }) });
  await expect(card.getByText('SEALED FOR LATER')).toBeVisible();
  const oldCard = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'A few things I hope you remember' }) });
  await oldCard.getByRole('button', { name: 'Open capsule' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'You do not need to have it all figured out.',
  );
  await screenshot(page, 'opened-capsule');
  await page.getByRole('button', { name: 'Back to my capsules' }).click();

  // Deliberately wait for real elapsed time: this verifies the demo without changing any clock.
  await expect(card.getByRole('button', { name: 'Open capsule' })).toBeVisible({ timeout: 65000 });
  await card.getByRole('button', { name: 'Open capsule' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'If you are reading this, a minute has passed.',
  );
  await page.getByRole('button', { name: 'Back to my capsules' }).click();
  await card.getByRole('button', { name: `Delete ${created.title}` }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete capsule', exact: true })
    .click();
  await expect(card).toHaveCount(0);
  expect((await request.get(`/api/capsules/${created._id}`)).status()).toBe(404);
  expect(pageErrors).toEqual([]);
});

test('mobile layout fits the screen and errors are visible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByText('A promise to my future self')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await screenshot(page, 'mobile');
  await page.getByRole('button', { name: 'Seal this capsule' }).click();
  await expect(page.getByText('Give your capsule a title.')).toBeVisible();
  await page.route('**/api/capsules', (route) => route.abort());
  await page.getByRole('button', { name: 'Refresh capsules' }).click();
  await expect(page.getByRole('alert')).toContainText('Could not reach the server.');
});
