'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch(
    process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}
  );
  const files = process.argv.slice(2);
  if (!files.length) files.push('dist/index.html', 'dist/index.self-extract.html');
  try {
    for (const file of files) {
      for (const mobile of [false, true]) {
        const context = await browser.newContext({
          viewport: mobile ? { width: 320, height: 640 } : { width: 1360, height: 900 },
          locale: mobile ? 'ja' : 'en', hasTouch: mobile, isMobile: mobile,
          reducedMotion: 'reduce', offline: true
        });
        try {
          const page = await context.newPage();
          page.setDefaultTimeout(7000);
          const errors = [];
          page.on('pageerror', error => errors.push(error.message));
          await page.goto(pathToFileURL(path.resolve(file)).href);
          const at = id => page.locator('#' + id);
          const step = name => page.locator(mobile ? `[data-mobile-key="${name}"]` : `[data-step="${name}"]`);
          await at('sampleButton').click();
          assert.ok(await at('extractPage').isVisible(), 'sample goes straight to Extract');
          assert.ok(await at('toResultButton').isDisabled(), 'no points are preloaded');
          const canvas = at('graphCanvas');
          await canvas.scrollIntoViewIfNeeded();
          const bounds = await canvas.boundingBox();
          const position = { x: bounds.width * 433 / 900, y: bounds.height * 252.5 / 540 };
          if (mobile) {
            await canvas.tap({ position });
            await at('touchPrecisionApply').tap();
          } else await canvas.click({ position });
          await at('toResultButton').click();
          const row = page.locator('#pointRows tr').first().locator('td');
          const x = Number(await row.nth(2).textContent()), y = Number(await row.nth(3).textContent());
          const tolerance = mobile ? 1 : 0.5; // Touch coordinates are rounded to screen pixels.
          assert.ok(Math.abs(x - 50) < tolerance && Math.abs(y - 25) < tolerance, `calibrated midpoint: ${x},${y}`);
          assert.ok(await at('downloadButton').isEnabled());
          await step('axis').click();
          assert.equal(await at('axisValueX2').inputValue(), '100');
          assert.equal(await at('axisValueY2').inputValue(), '50');
          for (const [key, pixel] of [['x1','96.0, 420.0 px'],['x2','770.0, 420.0 px'],['y1','96.0, 420.0 px'],['y2','96.0, 85.0 px']]) {
            assert.equal(await page.locator(`[data-axis-point="${key}"]`).textContent(), pixel);
          }
          assert.ok(await at('toExtractButton').isEnabled());
          await at('axisValueX2').fill('200');
          await step('results').click();
          assert.ok(Math.abs(Number(await row.nth(2).textContent()) - 100) < 2 * tolerance, 'sample calibration stays editable');
          await step('image').click();
          await at('imageInput').setInputFiles(path.resolve('tests/fixtures/T01-linear.png'));
          await at('appConfirmCancel').click();
          assert.ok(await step('results').isEnabled(), 'canceling image replacement preserves sample data');
          await at('imageInput').setInputFiles(path.resolve('tests/fixtures/T01-linear.png'));
          await at('appConfirmOk').click();
          await at('axisPage').waitFor();
          assert.ok(await at('toExtractButton').isDisabled(), 'real files still need calibration');
          assert.equal(await page.locator('[data-axis-point="x1"]').textContent(), mobile ? '未設定' : 'Not set');
          assert.deepEqual(errors, []);
          console.log('PASS sample: ' + file + (mobile ? ' mobile' : ' desktop'));
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
