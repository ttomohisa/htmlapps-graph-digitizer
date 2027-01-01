# Graph Digitizer

Find the version, licenses, and UTC build time in **How to use & limitations → About this app**. On desktop, the footer shows the version, MIT license, and GitHub link.

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-graph-digitizer/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-graph-digitizer/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-graph-digitizer/)

[日本語版 README](README.ja.md)

A single-HTML Browser Kitty app for extracting reusable XY values from graph images and PDF pages. Calibrate the axes, add points manually or detect a colored curve / visible data markers, review the result, and export CSV without uploading the selected files to a server.

## 🚀 Live demo

### [Open Graph Digitizer on GitHub Pages](https://ttomohisa.github.io/htmlapps-graph-digitizer/)

GitHub Pages delivers the initial HTML. After it loads, image/PDF decoding, PDF rendering, calibration, auto-tracing, project save/restore, review, and CSV generation are processed locally on your device. The files and extracted values you select are not uploaded by the app.

[![Graph Digitizer screenshot](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-graph-digitizer/)

## Features

- **Calibrate real graph axes** — Place X1, X2, Y1, and Y2, enter the corresponding values, and choose Linear or log10 independently for each axis. Reversed numerical directions and mildly rotated straight XY axes are supported.
- **Digitize by hand with precise repair tools** — Click the graph to add points, drag existing points, or open the selected-point repair view with a loupe, 1-pixel nudging, and exact image X/Y pixel inputs (including fractions). Multiple named/color-coded series and Undo/Redo are supported.
- **Trace colored curves before committing them** — Pick a curve color, use the calibrated axis area or a custom rectangle, optionally choose a start point, tune tolerance/continuity/sampling, and preview the detected result before applying it to a series.
- **Extract visible data markers as points** — Marker mode detects the centers of visible square/circle-style plot markers instead of sampling the connecting line. Remove false detections by touch or keyboard before applying the result.
- **Review rather than trust blindly** — Review-needed points and segment boundaries stay visible. The source overlay, redrawn numeric graph, review list, and coordinate table share the same selected point; points and segments can be repaired from Results.
- **Open graph images or PDF pages** — Load PNG/JPEG/WebP, paste an image, or open a PDF, select the page, and optionally crop the graph area before using it as the working image.
- **Resume long jobs later** — Save the current state as a versioned `.graphdigitizer.json` project containing the working image, calibration, series, segments, extracted points, tracing settings, and export settings. A project created from a PDF does not embed the original PDF.
- **Inspect CSV before saving** — Export standard `series,segment,x,y`, or simple `x,y` when the selected data is one series and one segment. Choose all series or one series and review/copy the actual CSV text first.
- **Single-file, local runtime** — PDF.js and required WASM assets are embedded in the generated HTML. Japanese/English UI, desktop/mobile layouts, readable standalone HTML, and a self-extracting HTML variant are included.

## Quick start

### Use the web demo

Choose **Try sample** to open a graph with its axes already set. Pick points in **Extract**, or switch to **Axes** to try calibration.

Just [open the demo](https://ttomohisa.github.io/htmlapps-graph-digitizer/). No installation or account is required.

### Download for offline use

Open [GitHub Releases](https://github.com/ttomohisa/htmlapps-graph-digitizer/releases/latest) and download either the regular HTML or the smaller self-extracting HTML. Open it in your browser. The ZIP includes both variants, documentation, and license notices.

### Build the standalone HTML

1. Download or clone this repository.
2. On Windows with PowerShell 7, run `build-standalone.bat` or `./build-standalone.ps1`.
3. The first build downloads the exact dependency versions pinned in `dependencies.json` / `dependencies.lock.json`.
4. Use the generated `dist/index.html`, or `dist/index.self-extract.html` when you prefer the smaller self-extracting wrapper.

The standalone build uses Windows PowerShell and the built-in `tar.exe`. Node.js is not required to build the app itself; Node/Python are used only by the optional test suites.

## Usage

1. Add a graph image or PDF from the **Image** step. You can also drag a supported file onto the preview or paste an image from the clipboard.
2. For a PDF, choose a page and use the whole page or select an area. On an image or PDF, drag inside the crop rectangle to move it, or drag an edge or corner to resize it. Confirm an image crop below the preview. Press `Esc` or leave **Image** to cancel an unfinished crop.
3. In **Axis**, choose Linear or log10 for each axis, then place X1, X2, Y1, and Y2 on known tick positions and enter their values.
4. In **Extract**, either click points manually or use Auto-trace. For marker-bearing line charts, switch Auto-trace to **Markers** so the visible plot markers become the data points.
5. Review the purple auto-trace preview. Tap or click an unwanted marker and choose **Exclude selected marker** below the graph, or press `Delete` / `Backspace`. Use **Undo** in the notification to restore it. Apply the preview to the series when ready.
6. Drag the working image to pan and use the mouse wheel to zoom. The percentage control returns the image to 100%, while the adjacent Fit icon shows the whole image.
7. Save a `.graphdigitizer.json` project whenever you want to resume later. Project files are validated before they replace current work.
8. In **Results**, inspect review-needed points and segment boundaries, repair them if necessary, choose the target series/CSV format, check the CSV preview, and save the CSV.

The app checks a replacement image before asking you to replace your work. If an image or PDF fails to load, the current graph, ticks and points stay visible.

Under **Add points to**, choose an existing segment or **Start a new segment**. By default, manual points join the selected point’s segment, or the last segment of the current series when no point is selected. On narrow screens, each row in Results shows the series, segment and status above X and Y.

Changing languages updates the sample name and default series names in the table and CSV. Custom names and names from older projects without this information stay as saved.

On a computer, clicking a tick selects its value field. Enter takes you back to the graph for the next tick. On a phone, tap each axis tick, fine-tune its position in the magnifier, and enter its value there before confirming. Use **Choose from files** if the image picker cannot open an image.

Help and confirmation dialogs keep the background page still. On a short screen, scroll inside the dialog content to reach its end or the confirmation actions; the Close button remains at the top. Closing the dialog restores normal page scrolling. The point-precision panel remains nonmodal.

### Repair an exact point position

Select a point and choose **Edit selected point** (or **Edit on image** in Results). Enter **Image X (px)** and **Image Y (px)** in the loupe panel, or use its nudge buttons. These are working-image pixels, not calibrated graph values. Both accept fractions and inclusive bounds from zero to the displayed image width/height. Invalid or blank fields keep Apply disabled until corrected.

Apply changes both coordinates in one Undo step, preserves the point/series/segment identity, and marks a moved point manual/reviewed. Cancel, an unchanged Apply, a drag back to its starting position, or an arrow blocked at an image edge does not change history, review status, or unsaved state. A stale edit closes after selection, source, target, or history changes. Use **Mark reviewed** to approve a point without moving it.

### Paste into a spreadsheet

In Results, choose the series and format, then click **Copy for spreadsheet** and paste into Excel or Google Sheets. The TSV includes every row in the same order as CSV, with four standard columns or two simple columns. Hidden series remain included when selected. If automatic copy fails (including local-file browser restrictions), a separate full-text field opens and selects all rows for manual copying.

Tabs, line breaks, and control characters inside series names become spaces. Names beginning with `=`, `+`, `-`, `@`, or a quote (after whitespace) receive an apostrophe prefix to keep them as text. Other names and internal quotes are preserved; numeric negatives and scientific notation are not prefixed. Some spreadsheet paste modes display the apostrophe, and number recognition depends on locale. Check the pasted columns/values. CSV and original names are unchanged; this normalization is specific to spreadsheet copying.

### Auto-trace modes

- **Curve** — Samples a colored curve across X. It is intended for ordinary line plots where each X position has approximately one Y value.
- **Markers** — Detects local thickness peaks and returns marker centers. This is useful for line charts where square/circle plot markers represent the actual observations.

Auto-trace does not silently bridge long missing runs. Gaps remain separate segments so they can be reviewed before export.

### Mouse and keyboard controls

| Control | Action |
| --- | --- |
| Drag empty image area | Pan the working image |
| Mouse wheel | Zoom in/out around the pointer |
| Click the percentage | Reset zoom to 100% |
| Arrow keys | Move the selected extracted point by 1 image pixel |
| `Shift` + Arrow keys | Move the selected point by 10 image pixels |
| `Ctrl` / `⌘` + `Z` | Undo |
| `Ctrl` / `⌘` + `Shift` + `Z` or `Ctrl` / `⌘` + `Y` | Redo |
| `Delete` / `Backspace` | Exclude the selected auto-trace marker preview, or delete the selected extracted point |

On touch devices, placing calibration or manual points uses tentative placement → loupe → 1-pixel nudge → Confirm, so the finger does not immediately commit an imprecise point.

## Publish with GitHub Pages

The repository includes a workflow that builds the embedded HTML and deploys `dist/` to GitHub Pages automatically.

1. Push the repository to GitHub as `htmlapps-graph-digitizer`.
2. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Push to `main`, or manually run **Deploy standalone app to GitHub Pages** from the Actions tab.
4. After a successful deployment, the demo is available at `https://ttomohisa.github.io/htmlapps-graph-digitizer/`.

Each push to `main` rebuilds the standalone files from pinned dependencies, runs the repository checks, verifies the standalone/self-extract outputs, and then publishes the result when Pages is enabled.

## Development and build layout

```text
.
├─ src/index.template.html       # Application source of truth
├─ app.config.json               # App metadata and standalone settings
├─ dependencies.json             # Pinned dependency declaration
├─ dependencies.lock.json        # Locked package/assets and hashes
├─ assets/favicon.svg            # Canonical favicon + header icon
├─ build-standalone.bat          # Windows build entry point
├─ build-standalone.ps1          # Standalone HTML builder
├─ schemas/project.schema.json   # .graphdigitizer.json format v1
├─ tests/                        # Core + Chromium regressions
├─ dist/index.html               # Generated readable standalone app
├─ dist/index.self-extract.html  # Generated compressed wrapper
└─ .github/workflows/
   ├─ build-standalone.yml       # Pull-request build validation
   ├─ dependency-updates.yml     # Dependency update check
   └─ deploy-pages.yml           # Automatic Pages deployment
```

Do not hand-edit `dist/`; edit `src/index.template.html` and rebuild.

### Build and verify

On Windows with PowerShell 7:

```powershell
./scripts/check-repository.ps1
```

This runs the template repository checks, builds the readable and self-extracting standalone files, and verifies the generated artifacts.

Additional core checks can be run with Node.js:

```sh
node tests/test-core.mjs
node tests/test-v020-core.mjs
node tests/test-v030-core.mjs
node tests/test-v040-core.mjs
node tests/test-v060-core.mjs
node tests/test-v070-core.mjs
node tests/test-spreadsheet-copy.mjs
node --test tests/test-point-editing.mjs
node --test tests/dialog-layout.test.cjs
node tests/test-standalone.mjs
```

With Playwright and Chromium installed, run `node scripts/workflow.browser.cjs` after the build to check both offline variants at desktop and phone widths.

The point-editing suite executes actual app functions/handlers with numerical fixtures and a small DOM seam; it does not verify native pointer capture, rendered loupe alignment, mobile keyboard/layout, or visual selection. Set `GD_HTML` to a generated HTML path to repeat it against that artifact.

The modal suite checks CSS/HTML contracts and existing confirmation/Help handlers. Set `APP_HTML` to a readable or self-extracting HTML file to test that artifact; `check-repository.ps1` runs it on source and both fresh build variants. It does not measure native layout or scrolling. Browser verification should include Japanese/English at 393×252px, narrow mobile, and desktop sizes, reaching the final Help item and both confirmation actions, outside wheel/touch gestures, closing, and reopening.

Chromium integration regressions are under `tests/test-*-browser.py` and use Python Playwright.

### Update dependencies

Dependency versions are declared in `dependencies.json` and locked in `dependencies.lock.json`. For example, to prepare an explicit PDF.js update:

```powershell
./scripts/update-dependency.ps1 -Id pdfjs -Version <version>
```

The dependency workflow also checks for updates according to the configured policy. Review upstream changes and rerun the PDF, standalone, CSP, Worker/WASM, and offline regressions before accepting an update.

## Privacy and runtime network protection

The generated HTML includes:

- a Content Security Policy containing `connect-src 'none'`
- no runtime CDN, analytics, telemetry, remote model, or AI API
- embedded PDF.js core, worker, and required WASM assets
- local Blob URLs / virtual asset loading for embedded runtime assets
- project and CSV downloads created only after explicit user actions

The GitHub Pages version requires an initial HTML request, but the image/PDF/project files selected by the user and the extracted coordinates are not transmitted by the app. For use with the network completely disconnected, build and open the standalone HTML locally after verifying it in your target browser.

See [VERIFY_OFFLINE.md](VERIFY_OFFLINE.md) for the offline and release verification procedure.

## Limitations

- Graph Digitizer is designed primarily for ordinary XY plots where each X position corresponds to approximately one Y value.
- Bar charts, histograms, polar/ternary/3D plots, filled-area interpretation, and general-purpose chart OCR are not supported.
- Perspective distortion, camera/lens distortion, curved paper, and non-straight axes are not corrected automatically.
- Marker mode extracts visible marker centers; category labels such as months are not OCRed into text values. Calibrate them numerically (for example, January–December as X = 1–12) when appropriate.
- Auto-trace depends on visible color/shape separation. Crossings, heavy grids, compression artifacts, low resolution, overlapping series, or indistinct colors can require manual repair.
- Missing curve sections are not silently interpolated; long gaps remain separate segments.
- Password-protected PDFs are not supported.
- Extracted numbers are estimates derived from image positions; the app cannot restore measurement precision that is not present in the source graphic.
- Image limit: **20 MiB / 16 million decoded pixels**.
- PDF limit: **80 MiB**; rasterized working pages are capped at **16 million pixels**.
- Project-file limit: **96 MiB**.
- Large images/PDFs can consume substantial device memory; the app provides low-memory guidance but cannot eliminate browser/device limits.

## Dependencies

| Library | Version | License | Purpose |
| --- | ---: | --- | --- |
| PDF.js / `pdfjs-dist` | 6.3.289 | Apache-2.0 | Local PDF parsing, page rendering, worker and support WASM |

Auto-tracing, calibration, project handling, CSV generation, and the application UI are implemented without additional runtime libraries. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for details.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE).

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.

## v1.0.4

Status messages stay clear of controls and allow clicks and taps through the message text.

## v1.0.5

Keep zoom, fit and calibration controls visible after loading an image. The brief confirmation uses the title area beside the app icon on narrow screens.

After building, run `node scripts/verify-ux.cjs` with Playwright available to check these interactions in Japanese and English.

## v1.0.6

Controls for the current step now have distinct names for assistive technology.
