'use strict';
// Run after the standalone build. Optional arguments select other local HTML files.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const fixture = file => path.join(__dirname, '../tests/fixtures', file);

async function drag(page, canvas, x1, y1, x2, y2) {
  await canvas.scrollIntoViewIfNeeded();
  const b = await canvas.boundingBox();
  await page.mouse.move(b.x + b.width * x1, b.y + b.height * y1);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * x2, b.y + b.height * y2, { steps: 6 });
  await page.mouse.up();
}

async function checkResults(page) {
  assert.equal(await page.evaluate(() => document.activeElement.id), 'resultsHeading');
  const visible = await page.evaluate(() => {
    const top = document.querySelector('.app-header').getBoundingClientRect().bottom;
    const heading = document.querySelector('#resultsHeading').getBoundingClientRect();
    const bottom = document.querySelector('#appMobileBottomBar').getBoundingClientRect().top || innerHeight;
    const cards = document.querySelector('.result-cards').getBoundingClientRect();
    return heading.top >= top && cards.bottom <= bottom && !document.querySelector('#appToast.show');
  });
  assert.ok(visible, 'Results starts at the heading and counts');
  const details = page.locator('#dataReviewDetails');
  if (!await details.evaluate(el => el.open)) await details.locator('summary').click();
  const row = page.locator('#pointRows tr').first();
  await row.scrollIntoViewIfNeeded();
  assert.ok(await row.evaluate(tr => {
    const box = tr.closest('#pointTableWrap').getBoundingClientRect();
    return tr.cells.length === 6 && [...tr.cells].every(cell => {
      const rect = cell.getBoundingClientRect();
      return cell.textContent && rect.width && rect.left >= box.left && rect.right <= box.right + 1;
    });
  }), 'every field including segment and status fits the table');
}

async function desktop(page) {
  const at = id => page.locator('#' + id);
  const step = key => page.locator('[data-step="' + key + '"]').click();
  const graph = at('graphCanvas');
  await at('sampleButton').click();
  assert.equal(await graph.getAttribute('aria-label'), '校正点と抽出点を重ねたグラフ画像');
  await step('image');
  await at('cropModeButton').click();
  assert.ok(await at('cropApplyButton').isDisabled());
  await drag(page, graph, .04, .05, .92, .94);
  assert.ok(await at('cropApplyButton').isEnabled());
  await at('cropApplyButton').click();
  await page.keyboard.press('Escape');
  assert.ok(await at('cropApplyButton').isVisible(), 'Escape in the dialog only cancels the confirmation');
  await page.keyboard.press('Escape');
  assert.ok(await at('cropApplyButton').isHidden());
  await at('cropModeButton').click();
  await drag(page, graph, .15, .2, .7, .75);
  await step('extract');
  await graph.click({ position: { x: 190, y: 300 } });
  assert.equal(await at('resultPoints').textContent(), '1');
  await at('languageButton').click();
  assert.equal(await graph.getAttribute('aria-label'), 'Graph image with calibration and extracted point overlays');
  assert.match(await at('imageMeta').textContent(), /^Sample graph/);
  assert.match(await at('csvPreview').inputValue(), /\nSeries 1,1,/);
  assert.match(await at('csvPreviewMeta').textContent(), /^1 point · 1 series · 1 segment ·/);
  assert.ok(await at('appToast').isHidden());
  await step('image');
  const csv = await at('csvPreview').inputValue();
  for (const [file, message] of [['protected.pdf', /Password-protected/], ['corrupt.pdf', /Could not open/]]) {
    await at('pdfInput').setInputFiles(fixture(file));
    await page.locator('#pdfStatus.is-error').waitFor();
    assert.match(await at('pdfStatus').textContent(), message);
    assert.ok(await graph.isVisible() && await at('pdfStageWrap').isHidden());
    assert.equal(await at('imageStatus').textContent(), '');
    assert.equal(await at('csvPreview').inputValue(), csv);
    assert.ok(await at('pdfUseButton').isDisabled());
    await at('pdfCancelButton').click();
  }
  await at('imageInput').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('bad') });
  await page.locator('#imageStatus.is-error').waitFor();
  assert.ok(await at('appConfirmDialog').isHidden());
  assert.equal(await at('csvPreview').inputValue(), csv);
  await at('imageInput').setInputFiles(fixture('T01-linear.png'));
  await at('appConfirmCancel').click();
  assert.equal(await at('csvPreview').inputValue(), csv);

  // Hold a PDF read until after the user has cancelled it and begun editing again.
  await page.evaluate(() => {
    const file = new File(['bad'], 'late.pdf', { type: 'application/pdf' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const input = document.querySelector('#pdfInput');
    input.files = transfer.files;
    input.files[0].arrayBuffer = () => new Promise(resolve => {
      window.finishPdfRead = () => resolve(new ArrayBuffer(0));
    });
    input.dispatchEvent(new Event('change'));
  });
  await page.waitForFunction(() => typeof window.finishPdfRead === 'function');
  assert.ok(await at('cropModeButton').isHidden() && await graph.isVisible());
  await at('pdfCancelButton').click();
  await at('cropModeButton').click();
  await page.evaluate(() => window.finishPdfRead());
  assert.ok(await at('pdfCard').isHidden() && await at('cropApplyButton').isVisible());
  assert.equal(await at('csvPreview').inputValue(), csv);
  await step('axis');
  assert.ok(await at('cropApplyButton').isHidden());
  await at('axisValueX1').fill('100');
  for (const axis of ['X1', 'X2']) {
    const field = at('axisValue' + axis);
    assert.equal(await field.getAttribute('aria-invalid'), 'true');
    assert.ok(await at(await field.getAttribute('aria-describedby')).isVisible());
  }
  await at('axisValueX1').fill('0');
  assert.equal(await at('axisValueX2').getAttribute('aria-invalid'), 'false');
  await step('extract');
  await graph.click({ position: { x: 440, y: 170 } });
  await at('toResultButton').click();
  await checkResults(page);
  await at('segmentSplitButton').click();
  await at('backExtractButton').click();
  assert.equal(await at('manualSegment').inputValue(), '2');
  await graph.click({ position: { x: 620, y: 200 } });
  await at('manualSegment').selectOption('new');
  await at('manualCoordinatesDetails').locator('summary').click();
  await at('manualPx').fill('710.5');
  await at('manualPy').fill('197');
  await at('manualAddButton').click();
  assert.deepEqual((await at('csvPreview').inputValue()).split('\n').slice(1).map(r => r.split(',')[1]), ['1','2','2','3']);
  await at('addSeriesButton').click();
  const names = page.locator('#seriesList input[type=text]');
  await names.nth(1).fill('系列 2');
  await names.nth(1).blur();
  await at('languageButton').click();
  await at('languageButton').click();
  assert.equal(await names.nth(1).inputValue(), '系列 2', 'a user name matching a translated default stays verbatim');
  await at('toResultButton').click();
  await checkResults(page);
  await at('outputFilename').fill('review-14');
  const download = page.waitForEvent('download');
  await at('downloadButton').click();
  const file = await download;
  assert.equal(file.suggestedFilename(), 'review-14.csv');
  const contents = await fs.readFile(await file.path(), 'utf8');
  assert.equal(contents, '\uFEFF' + (await at('csvPreview').inputValue()).replaceAll('\n','\r\n') + '\r\n');

  const saved = page.waitForEvent('download');
  await at('projectSaveResultButton').click();
  const project = JSON.parse(await fs.readFile(await (await saved).path(), 'utf8'));
  assert.deepEqual(project.defaultNames, { sample: true, seriesIds: ['s-1'] });
  await page.reload();
  await at('projectInput').setInputFiles({
    name: 'saved.graphdigitizer.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project))
  });
  await at('resultsPage').waitFor();
  await at('languageButton').click();
  assert.match(await at('imageMeta').textContent(), /^サンプルグラフ/);
  assert.match(await at('csvPreview').inputValue(), /\n系列 1,1,/);
  await at('languageButton').click();
  assert.equal(await names.nth(1).inputValue(), '系列 2');

  // Move the whole rectangle, then resize from its new bottom-right corner.
  await step('image');
  await at('cropModeButton').click();
  await drag(page, graph, .05, .07, .88, .90);
  await drag(page, graph, .45, .45, .47, .47);
  await drag(page, graph, .90, .92, .94, .95);
  await at('cropApplyButton').click();
  await at('appConfirmOk').click();
  const size = (await at('imageMeta').textContent()).match(/(\d+) × (\d+)/);
  assert.ok(Math.abs(Number(size[1]) - 783) <= 3 && Math.abs(Number(size[2]) - 464) <= 3);
  assert.equal(await at('resultPoints').textContent(), '4');
}

async function phone(page, width) {
  const at = id => page.locator('#' + id);
  const step = key => page.locator('[data-mobile-key="' + key + '"]').tap();
  const graph = at('graphCanvas');
  await at('imageInput').setInputFiles(fixture('T09-marker-line.png'));
  await graph.waitFor();
  async function tap(x, y) {
    const b = await graph.boundingBox();
    await graph.tap({ position: { x: x * b.width / 920, y: y * b.height / 520 } });
  }
  for (const [x, y, value] of [[120,455,'1'],[870,455,'12'],[120,455,'0'],[120,100,'250']]) {
    await tap(x, y);
    await at('touchAxisValue').fill(value);
    await page.getByRole('button', { name: '確定', exact: true }).tap();
  }
  await step('extract');
  await at('traceMarkerModeButton').tap();
  await at('tracePickColorButton').tap();
  await tap(463, 134);
  await at('traceAxisRangeButton').tap();
  await at('traceRunButton').tap();
  await at('traceApplyButton').waitFor();
  const exclude = at('traceMarkerDeleteButton');
  assert.match(await at('traceSummary').textContent(), /^12個/);
  assert.ok(await exclude.isDisabled());
  await tap(463, 134);
  await exclude.tap();
  assert.match(await at('traceSummary').textContent(), /^11個/);
  assert.equal(await at('resultPoints').textContent(), '0');
  await at('appToastAction').tap();
  assert.match(await at('traceSummary').textContent(), /^12個/);
  await exclude.tap();
  await at('traceApplyButton').tap();
  assert.equal(await at('resultPoints').textContent(), '11');
  assert.ok(await exclude.isHidden());
  await step('image');
  await at('cropModeButton').tap();
  await drag(page, graph, .08, .08, .95, .94);
  assert.ok((await at('cropApplyButton').boundingBox()).y + 44 < (await at('appMobileBottomBar').boundingBox()).y);
  await step('results');
  await checkResults(page);
  await step('extract');
  await tap(420, 375);
  await page.getByRole('button', { name: 'この位置に置く', exact: true }).tap();
  assert.equal(await at('resultPoints').textContent(), '12');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
}

async function main() {
  const files = process.argv.slice(2);
  if (!files.length) files.push('dist/index.html', 'dist/index.self-extract.html');
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH });
  try {
    for (const file of files) {
      for (const [width, height] of [[1360,900],[390,844],[320,568]]) {
        const mobile = width < 600;
        const context = await browser.newContext({ viewport: { width, height }, locale: 'ja-JP', offline: true,
          hasTouch: mobile, isMobile: mobile, deviceScaleFactor: mobile ? 2 : 1, reducedMotion: 'reduce' });
        try {
          const page = await context.newPage();
          page.setDefaultTimeout(12000);
          const errors = [], requests = [];
          page.on('pageerror', e => errors.push(e.message));
          page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
          context.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
          await page.goto(pathToFileURL(path.resolve(file)).href);
          await page.locator('#sampleButton').waitFor();
          if (mobile) await phone(page, width);
          else await desktop(page);
          assert.deepEqual(errors, []);
          assert.deepEqual(requests, []);
          console.log('PASS workflow', file, width, height);
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
