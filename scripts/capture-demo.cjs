// Capture the actual app using disposable sample data; never connect to the Atlas database.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { once } = require('node:events');
const { chromium, expect } = require('@playwright/test');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../server/src/app');
const Capsule = require('../server/src/models/Capsule');

const root = path.resolve(__dirname, '..');
const screenshots = path.join(root, 'docs/screenshots');
const demoDirectory = path.join(root, 'docs/demo');
const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function main() {
  let mongo;
  let server;
  let browser;
  try {
    await fs.mkdir(screenshots, { recursive: true });
    await fs.mkdir(demoDirectory, { recursive: true });
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await Capsule.create({
      title: 'A promise to my future self',
      message: 'Make more room for the things that make you feel alive.',
      unlockDate: new Date(Date.now() + 604800000),
    });
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const baseURL = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 960 },
      timezoneId: 'Asia/Kolkata',
      recordVideo: {
        dir: path.join(root, '.cache/demo-recordings'),
        size: { width: 1280, height: 960 },
      },
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.goto(baseURL);
    await expect(page.getByRole('heading', { name: 'A promise to my future self' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await pause(1500);
    await page
      .getByLabel(/Give it a title/)
      .pressSequentially('A little courage for tomorrow', { delay: 50 });
    await page
      .getByLabel(/Your message/)
      .pressSequentially(
        'Remember this: you kept going. Take a breath, celebrate the small wins, and keep making things that matter.',
        { delay: 25 },
      );
    await page.getByRole('button', { name: '1 minute', exact: true }).click();
    await page.screenshot({ path: path.join(screenshots, 'create-form.png'), fullPage: true });
    await pause(1500);
    const responsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' && response.url().endsWith('/api/capsules'),
    );
    await page.getByRole('button', { name: 'Seal this capsule' }).click();
    const response = await responsePromise;
    assert.equal(response.status(), 201);
    const capsule = await response.json();
    assert.equal(capsule.message, undefined);
    const card = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: capsule.title }) });
    await expect(card.getByText('SEALED FOR LATER')).toBeVisible();
    await page.getByRole('heading', { name: 'Your little time machine' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(screenshots, 'capsule-list.png'), fullPage: true });
    console.log('Created capsule and captured the IST form and countdown list.');

    // A separate browser with an ahead-of-server clock demonstrates the real 403 safeguard.
    // The video context and server clock stay untouched, so the video waits a real minute.
    const errorContext = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
    const errorPage = await errorContext.newPage();
    await errorPage.clock.setFixedTime(new Date(Date.now() + 120000));
    await errorPage.goto(baseURL);
    const errorCard = errorPage
      .getByRole('article')
      .filter({ has: errorPage.getByRole('heading', { name: capsule.title }) });
    const deniedPromise = errorPage.waitForResponse((result) =>
      result.url().endsWith(`/api/capsules/${capsule._id}`),
    );
    await errorCard.getByRole('button', { name: 'Open capsule' }).click();
    const denied = await deniedPromise;
    assert.equal(denied.status(), 403);
    const deniedBody = await denied.json();
    assert.equal(deniedBody.message, undefined);
    assert.match(deniedBody.error.message, /still locked/);
    await expect(errorPage.getByRole('alert')).toContainText('This capsule is still locked.');
    await errorPage.evaluate(() => document.fonts.ready);
    await errorPage.screenshot({
      path: path.join(screenshots, 'locked-capsule-error.png'),
      fullPage: true,
    });
    await errorContext.close();
    console.log('Captured an actual API 403 in the UI; waiting for the real unlock time.');

    await page.reload();
    await expect(card.getByText('SEALED FOR LATER')).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByRole('button', { name: 'Open capsule' })).toBeVisible({
      timeout: 65000,
    });
    await pause(1500);
    await card.getByRole('button', { name: 'Open capsule' }).click();
    await expect(page.getByRole('dialog')).toContainText('Remember this: you kept going.');
    await page.screenshot({ path: path.join(screenshots, 'opened-capsule.png'), fullPage: true });
    await pause(4000);
    await page.getByRole('button', { name: 'Back to my capsules' }).click();
    await card.getByRole('button', { name: `Delete ${capsule.title}` }).click();
    await pause(1500);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete capsule', exact: true })
      .click();
    await expect(card).toHaveCount(0);
    await pause(1500);
    assert.deepEqual(pageErrors, []);
    const recording = page.video();
    await context.close();
    await recording.saveAs(path.join(demoDirectory, 'time-capsule.webm'));
    console.log('Saved four screenshots and a complete real-time demo video.');
  } finally {
    if (browser) await browser.close();
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
