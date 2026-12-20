# Build and verification

Use Node.js 20+ from the source directory. No dependency installation is needed for the build or unit tests.

```sh
npm test
npm run build
```

Load the generated `dist/extension` directory in Chrome. The standalone HTML demo is generated alongside it. The Chrome ZIP contains the contents of that extension directory, with manifest.json at the root.

For browser tests, use a development copy with Playwright and its matching Chromium distribution.

```sh
npm install --no-save --no-package-lock playwright@1.62.1
npx playwright install chromium
npm run test:browser
npm run test:website
npm run test:extension
```

Set CHROMIUM_PATH to an installed executable if needed. The browser test exercises the demo and the packaged HTML under the manifest CSP using simulated Chrome APIs. The separate extension smoke test requires full Chromium with unpacked-extension support. It creates a disposable browser profile, opens the packaged popup document, verifies a stored plan and the registered alarm, runs a MoneyGuard comparison and opens the four views from a test page served by Playwright at the configured origin. It does not simulate a human toolbar click granting activeTab. Use the sample confirmation instructions in the README for that check. GitHub Actions runs checks and uploads release artifacts. Main branch deployments use the credentials described in [deployment setup](DEPLOYMENT.md).

## Structure

| File | Responsibility |
| --- | --- |
| chrome/scan.mjs | Top-frame text extraction and English/German matching |
| chrome/core.mjs | Validation, calendar dates, estimates, matching and ICS output |
| chrome/storage.mjs | One record per key, Web Lock serialization and stale-edit checks |
| chrome/worker.mjs | Alarm registration and date badge |
| chrome/app.mjs | Shared popup, dashboard, editor and MoneyGuard views |
| chrome/moneyguard/src/ | Bundled MoneyGuard importer, analysis and UI controller |
| scripts/layout.html, scripts/moneyguard.html | UI markup |
| scripts/build.mjs | Build the packaged extension and offline HTML demo |
| site.config.json | Exact production origin and portfolio homepage |
| scripts/config.mjs | Inject the first-party content script into the built manifest |
| chrome/portal.js, chrome/launch.mjs | Trusted button events and validation of fixed routes |
| site/ | Public landing page, demo controls, 404 page and Cloudflare headers |
| scripts/site.mjs, scripts/zip.mjs | Package allowlisted public assets and reproducible downloads |
| tests/ | Synthetic fixtures and automated checks |

MoneyGuard's analysis engine and importer use the upstream v0.2.0 implementation. The controller is wrapped in startMoneyGuard and publishes approved rows and statement currency to a local callback. Clearing results invalidates the comparison. The synthetic merchant names, two sample amounts and presentation were adapted for the companion workflow. The comparison never mutates imported rows or sends records to another service. Merge upstream updates in a development branch and rerun the tests before upgrading the bundled engine.

## Verification in the build environment

- 27 automated Node checks covered parsing, calendar arithmetic, validation, storage, badges, permissions and the MoneyGuard integration.
- Chromium Headless Shell exercised the offline demo, a synthetic confirmation DOM, the packaged popup and dashboard modules with a simulated extension boundary, CSV upload, calendar downloads and layouts from 320 to 1440 pixels. No remote requests occurred in the demo run.
- The website passed eight responsive widths, local and hosted download checks, demo routing and simulated button launches under a locally served CSP. No Cloudflare deployment or DNS change was made.
- Full Chrome for Testing could not initialize its process socket in the build environment. Native toolbar permissions, worker startup, real profile persistence, browser-specific alarm delivery and live provider pages remain unverified. Run the full Chromium test and a manual toolbar check before distribution.

## Release checks

1. Build from a clean directory and run all browser suites. Confirm the Chrome extensions page shows no manifest or worker errors.
2. Scan the supplied synthetic confirmation with the actual toolbar button. Inspect terms, save, reopen the browser, and verify persistence and the badge.
3. Check rejection on a restricted tab, then use paste input. Confirm that duplicate service names prompt review and removal clears the badge.
4. Verify the calendar event and alert on the target calendar app. Review statement currency handling and excluded duplicate debit copies.
5. Confirm the privacy disclosures and support contact before publishing. The provided build is for local evaluation.
