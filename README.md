# LKNZMZD SubGuard 1.1.0

A Chrome Manifest V3 companion to MoneyGuard. Scan one subscription confirmation, review the suggested terms and track saved dates on this device. The included MoneyGuard view lets you compare plans with approved statement debits.

## GitHub and continuous deployment

Develop and release SubGuard from [this repository](https://github.com/lknzmzd/LKNZMZD-SUBGUARD). See [deployment setup](docs/DEPLOYMENT.md) for Cloudflare authorization, the main branch workflow, release checks and rollback. [View GitHub Actions](https://github.com/lknzmzd/LKNZMZD-SUBGUARD/actions).

## Website and Cloudflare

Open [the Cloudflare deployment guide](docs/Cloudflare.html) in your browser. The proposed production origin is `https://subguard.lknzmzd.com`. It must be provisioned separately. Edit `site.config.json` before building to change it. Use a dedicated hostname you control.

- Run `npm test` and `npm run build` on Node.js 22 or 24. Upload the generated Cloudflare ZIP to Pages or use the included Worker assets configuration. Only `dist/site` is public.
- The standalone Website HTML is the offline preview with a demo and embedded Chrome ZIP. The public demo uses sample statements. Import real statements only in the installed extension.
- The website can open the installed dashboard, private text scanner, plan editor or MoneyGuard in a fresh tab. Only the exact production hostname can use this integration. The website has no record access. Scanning the current merchant page still requires the toolbar.
- The Chrome popup and workspace footer include a **Website** link. Before deployment the link will point at the configured address even if the hostname is not yet active. The extension's local tools remain usable offline.
- When upgrading an unpacked installation, retain the original installation folder path, back up the program files, replace the contents and use **Reload** in Chrome. Check the first-party permission and reload the website. Do not remove the extension if you need to preserve local plans.

## Install from the Chrome ZIP

1. Extract the entire archive into a permanent folder.
2. Open Chrome and enter `chrome://extensions` in the address bar. Enable **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`. Pin SubGuard from the extensions menu if you want to see the date badge.
4. Open SubGuard on a confirmation page and select **Scan current page**. Check the service, amount, billing cycle, charge date, trial end and cancellation terms. Save only after reviewing them.
5. Choose **Manage subscriptions** to edit plans and open **MoneyGuard**.

Chrome 120 or later is targeted. This is a local testing build. No Web Store listing or account is required to load it locally.

## Try it without real information

- Open the standalone demo HTML in a browser. Select **Scan text → Use example → Review details**. Changes last until the page reloads. The demo cannot read another browser tab.
- Open **MoneyGuard → Try sample statement → Analyze approved rows**. In the seeded demo, Soundline has a matching latest debit and Cloudnest has a different price.
- To try a toolbar scan, serve the synthetic page in `tests/` from the source directory with `python -m http.server 8765 --bind 127.0.0.1 --directory tests`. Open http://127.0.0.1:8765/confirmation.html and select **Scan current page** from the extension. Expect Orbit Pro, a free trial, EUR 14.99 monthly and a “cancel before” date two calendar days ahead.
- Keep personal receipts, exported calendars and bank statements outside the project and any served directory.

## Supported inputs

The scanner recognizes common English and German wording in the top document of an HTTP or HTTPS confirmation. It is a rule-based reader for one plan at a time. Provider-specific coverage has not been certified.

| Field | Examples |
| --- | --- |
| Service | Service, Provider, Merchant, Plan, Anbieter, Tarif |
| Billing | Weekly, monthly, quarterly, yearly and common German equivalents |
| Price | EUR, USD, GBP, PLN or AZN with at most two fraction digits and no grouping. A bare dollar sign requires currency confirmation. |
| Dates | 2027-01-25, 25.01.2027, 25 January 2027, January 25, 2027, 25. Januar 2027 |
| Trial end | Free trial ends, Testphase endet |
| Next charge | Next payment, Renews on, Nächste Zahlung |
| Cancellation | Cancel by, Cancel before, Cancellation deadline, Kündigen bis |

The reader skips forms, input controls, frames and editable text. It may miss documents, images, translated pages, complex layouts, dynamically hidden content and payment widgets. Use **Paste text** or **Add plan** if needed. Numeric slash dates, relative notice periods, promotional price changes, unsupported currencies and ambiguous terms require manual review. Text parsing can misread negations or associate unrelated values. The user must confirm the terms with the provider.

## Dates and estimates

- **Cancel before** preserves an exclusive cutoff. **Cancel by** records the supplied date. No grace period, time of day or contractual deadline is calculated. Confirm the provider's time zone.
- Dates remain as saved until edited. Update the record after each renewal or trial conversion. Past dates are flagged. The toolbar badge counts distinct plans with a date today or within the following three local calendar days. Chrome can delay updates, including while asleep.
- Open a saved plan to download an all-day calendar event with a requested two-day reminder. Import the ICS file into a calendar and verify its alert settings. Revisions and removals do not update previously exported events.
- Removing a plan stops local tracking. Only the provider can confirm cancellation.
- Monthly estimates use 52 weekly, 12 monthly, four quarterly or one yearly charge divided by 12. The selector keeps currencies separate. Trials and missing amounts or billing cycles are excluded. This is an estimate based on saved active plans.

## MoneyGuard

The packaged integration uses the import and analysis code from [LKNZMZD MoneyGuard v0.2.0](https://github.com/lknzmzd/LKNZMZD-MONEYGUARD/tree/af6bbec265ab071987dc9ae2a2c370c3517452f1). It runs in the dashboard. No remote API, login or sync is configured. The original repository is unaffected.

1. Choose one UTF-8 CSV or TSV with a header, up to 2 MB or 10,000 rows. Use one account and currency. Confirm the suggested column mapping, including currency when available, date order, decimal separator and expense sign.
2. **Validate & preview**, then inspect possible duplicate records. Choose which copies to exclude.
3. **Analyze approved rows** to compare each saved service with matching debit descriptions, ignoring case and repeated spaces. The statement currency must match. The comparison uses the latest approved debit and ignores credits. Different bank descriptions can prevent matches, and shared merchant names can cause false matches. An unmapped currency is a user assumption.
4. **Clear data** discards the statement from the page. Saved plans remain until removed. Switching views retains the current statement in memory. A reload also clears it.

A plan never becomes a bank transaction. No debit or income history is synthesized from future charges. See [privacy](docs/PRIVACY.md) and [implementation notes](docs/DEVELOPMENT.md).
