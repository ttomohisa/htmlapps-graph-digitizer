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
      for (const [width, height, language] of [[320, 568, 'ja'], [393, 720, 'en'], [393, 252, 'ja'], [1024, 640, 'ja'], [1360, 900, 'en']]) {
        const mobile = width <= 600;
        const context = await browser.newContext({
          viewport: { width, height }, locale: language, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce',
          offline: !file.startsWith('http')
        });
        const page = await context.newPage();
        page.setDefaultTimeout(5500);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        try {
          await page.goto(file.startsWith('http') ? file : pathToFileURL(path.resolve(file)).href);
          await page.waitForFunction(() => /^\d+\.\d+\.\d+$/.test(document.querySelector('#buildVersion').textContent));
          if (await page.locator('html').getAttribute('lang') !== language) await page.locator('#languageButton').click();
          const at = id => page.locator('#' + id);
          const inputHelp = page.locator('[data-i18n="pasteHint"]');
          assert.equal(await inputHelp.isVisible(), !mobile);
          assert.equal(await at('dropPrompt').isVisible(), !mobile);
          if (!mobile) {
            assert.ok(!await page.locator('.input-source-group > .control-group-label').isVisible(), 'image pickers have no redundant input heading');
            assert.ok(!await page.locator('.view-toolbar').isVisible(), 'empty desktop preview does not show unavailable zoom controls');
          }
          assert.equal(await at('fileFallbackButton').isVisible(), mobile);
          for (const id of ['chooseImageButton','choosePdfButton','projectOpenButton','sampleButton']) assert.ok(await at(id).isVisible());
          if (mobile) {
            const row = await Promise.all(['chooseImageButton','choosePdfButton'].map(id => at(id).boundingBox()));
            assert.equal(row[0].y, row[1].y, 'image and PDF are side by side');
            const chooser = page.waitForEvent('filechooser');
            await at('fileFallbackButton').tap();
            const fallback = await chooser;
            assert.equal(await fallback.element().getAttribute('id'), 'fileFallbackInput');
            if (width === 320) {
              await fallback.setFiles(path.resolve('tests/fixtures/sample-2pages.pdf'));
              await at('pdfCanvas').waitFor();
              await page.waitForFunction(() => !document.querySelector('#pdfUseButton').disabled);
              assert.equal(await at('pdfPageSelect').locator('option').count(), 2);
              await at('pdfCancelButton').tap();
              assert.equal(await at('pdfCanvas').isVisible(), false);
            }
          }
          await at('imageInput').setInputFiles(path.resolve('tests/fixtures/T01-linear.png'));
          await at('previewCanvasWrap').waitFor();
          if (!await at('axisPage').isVisible()) await at('toAxisButton').click();
          const canvas = at('graphCanvas');
          async function place(x, y) {
            await canvas.scrollIntoViewIfNeeded();
            const box = await canvas.boundingBox();
            const position = { x: box.width * x, y: box.height * y };
            await (mobile ? canvas.tap({ position }) : canvas.click({ position }));
          }
          const draft = at('touchAxisValue'), apply = at('touchPrecisionApply');
          const x1 = at('axisValueX1'), x2 = at('axisValueX2');
          if (!mobile) {
            await place(.14,.57);
            assert.equal(await page.evaluate(() => document.activeElement.id), 'axisValueX1', 'clicking X1 puts focus in its value field');
            assert.deepEqual(await x1.evaluate(e => [e.selectionStart,e.selectionEnd]), [0,1]);
            assert.match(await at('canvasHint').textContent(), /X1.*Enter/);
            assert.equal(await at('touchPrecision').isVisible(), false);
            await x1.fill('-2.5');
            await x1.dispatchEvent('keydown', {key:'Enter',isComposing:true,bubbles:true,cancelable:true});
            assert.equal(await page.evaluate(() => document.activeElement.id), 'axisValueX1', 'IME confirmation is not treated as navigation');
            await x1.press('Enter');
            assert.equal(await page.evaluate(() => document.activeElement.id), 'graphCanvas');
            assert.equal(await x1.inputValue(), '-2.5');
            assert.match(await at('canvasHint').textContent(), /X2/);
            await place(.87,.57);
            assert.equal(await page.evaluate(() => document.activeElement.id), 'axisValueX2');
            await x2.fill('22.5');
            await x2.press('Enter');
            await place(.21,.8);
            await at('axisValueY1').fill('0');
            await at('axisValueY1').press('Enter');
            await place(.21,.2);
            await at('axisValueY2').fill('55');
            await at('axisValueY2').press('Enter');
            assert.equal(await page.evaluate(() => document.activeElement.id), 'toExtractButton');
            assert.ok(await at('toExtractButton').isEnabled());
            assert.equal(await at('previewPanel').evaluate(el => getComputedStyle(el).position), height>=720?'sticky':'static');
            if (height>=720) {
              await at('toExtractButton').press('Enter');
              const bounds = await page.evaluate(() => {
                const p = document.getElementById('previewPanel');
                const h = document.querySelector('.app-header').getBoundingClientRect().bottom;
                const editor = document.querySelector('.editor-layout').getBoundingClientRect();
                const scroller = document.scrollingElement;
                // Scroll into a long set of extraction controls, leaving content after the preview.
                const max = Math.min(scroller.scrollHeight-innerHeight, editor.bottom+scrollY-p.offsetHeight-h-22);
                window.scrollTo({top:Math.max(0,max),behavior:'instant'});
                return {top:p.getBoundingClientRect().top,header:h,scroll:scrollY};
              });
              assert.ok(bounds.scroll>0 && bounds.top>=bounds.header-1, 'preview stays below the header as extraction controls scroll');
            }
          } else {
            await place(.14,.57);
            await draft.waitFor();
            assert.equal(await at('touchAxisValueLabel').textContent(), language === 'ja' ? 'X1の値' : 'X1 value');
            assert.equal(await draft.inputValue(), '0');
            assert.ok(await at('touchMagnifier').evaluate(c => {
              const p = c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data;
              return p[3] === 255 && p[1] > p[0] && p[1] < 155;
            }), 'the magnifier draws a visible green crosshair');
            await draft.fill('42');
            await at('touchPrecisionCancel').tap();
            assert.equal(await x1.inputValue(), '0', 'cancel leaves the original value');
            assert.equal(await draft.isVisible(), false);
            await place(.14,.57);
            await draft.fill(' ');
            assert.ok(await apply.isDisabled());
            assert.equal(await draft.getAttribute('aria-invalid'), 'true');
            await draft.fill('-2.5');
            assert.ok(await apply.isEnabled());
            await page.locator('[data-nudge="1,0"]').tap();
            assert.equal(await draft.inputValue(), '-2.5', 'nudging preserves the tick value');
            if (width === 393 && height === 720 && files[0] === file && process.env.GD_SCREENSHOT) {
              await page.screenshot({path: process.env.GD_SCREENSHOT});
            }
            await draft.press('Enter');
            assert.equal(await x1.inputValue(), '-2.5');
            assert.equal(await draft.isVisible(), false);
            await place(.87,.57);
            assert.equal(await at('touchAxisValueLabel').textContent(), language === 'ja' ? 'X2の値' : 'X2 value');
            await draft.fill('-2.5');
            assert.ok(await apply.isDisabled(), 'cannot repeat the tick already set on this axis');
            await draft.fill('22.5');
            await apply.tap();
            assert.equal(await x2.inputValue(), '22.5');
            // New step discards a pending calibration draft, not committed values.
            await place(.21,.80);
            await draft.fill('9');
            await page.locator('[data-mobile-key="image"]').tap();
            assert.equal(await draft.isVisible(), false);
            assert.equal(await at('axisValueY1').inputValue(), '0');
            await page.locator('[data-mobile-key="axis"]').tap();
            await place(.21,.8);
            await draft.fill('0');
            await apply.tap();
            await place(.21,.2);
            await draft.fill('55');
            await apply.tap();
            assert.equal(await at('axisValueY2').inputValue(), '55');
            assert.ok(await at('toExtractButton').isEnabled(), 'four placements are ready for extraction');
            await at('toExtractButton').tap();
            await place(.50,.48);
            assert.ok(await at('touchPrecision').isVisible());
            assert.equal(await draft.isVisible(), false, 'ordinary point placement does not show an axis field');
            await apply.tap();
            assert.ok(await at('toResultButton').isEnabled());
            await at('undoButton').tap(); // Undo the point, then the last calibration placement.
            await at('undoButton').tap();
            await page.locator('[data-mobile-key="axis"]').tap();
            assert.ok(await at('toExtractButton').isDisabled());
            assert.equal(await at('axisValueY2').inputValue(), '50', 'undo restores the value and position together');
          }
          assert.deepEqual(errors, []);
          console.log('PASS', file, width + 'x' + height, language);
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
