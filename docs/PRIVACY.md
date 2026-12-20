# SubGuard privacy and data handling

SubGuard 1.1.0 keeps plan and statement analysis local. The packaged extension uses no backend for financial data, analytics, remote fonts or third-party scripts. It has a dedicated content script restricted to the configured SubGuard site.

| Permission | Purpose |
| --- | --- |
| activeTab | Temporary access to the tab when the user invokes the extension |
| scripting | Read text in the top frame after the user selects Scan current page |
| storage | Save the reviewed plan fields in the current Chrome profile |
| alarms | Check upcoming saved dates every 30 minutes and update the toolbar badge |
| First-party site access | An isolated content script on the configured HTTPS host enables launch buttons on its root page. Chrome may request site access at install or upgrade. |

## Website

The website is a public static site. Loading it or downloading the extension generates ordinary HTTP requests to its host, which may log network metadata such as IP addresses. The extension does not send records or page contents to the site. Its presence and launch success can be detected on the first-party page. The default origin is https://subguard.lknzmzd.com. No permanent access to merchant domains is requested.

The extension handles only trusted clicks and four predefined navigation actions from the first-party root. It opens a local extension tab, with no arbitrary URL, payment, record retrieval, automatic scan or cancellation request. The **Website** link returns to the fixed product homepage without record details. The separate portfolio link is a user-initiated external navigation. The hosted demo uses fictional statement data and has no access to the installed plans. Do not paste private text into a website demo.

## Information used

- **Confirmation scan.** The reader processes a bounded portion of the current page locally. It skips common form controls, frames, editable areas and obvious sensitive patterns. It can still encounter private information in ordinary visible text. Only scan appropriate confirmations. The parser does not save raw receipts, URLs, or browsing history. Review extracted values before saving.
- **Pasted text.** Paste only the relevant terms for one service. Avoid account identifiers, personal data and payment details. The editor clears the input when its dialog closes.
- **Saved plans.** The extension keeps a random ID, service name, active or trial status, price in minor units, currency, billing cycle, charge date, trial end, cancellation date and whether cancellation is required before that date. These records remain in chrome.storage.local between sessions. There is no application-level encryption, password lock, or synchronization. Use a private, trusted Chrome profile.
- **Statement comparison.** MoneyGuard reads files explicitly selected by the user. The statement and results stay in page memory until cleared or reloaded. Returning to Overview preserves the current statement. No bank credentials or automated financial actions are involved.
- **Calendar exports.** The date, service name, event type and event identifier leave the extension in a file when the user requests it. A calendar provider may synchronize imported events according to its settings. Review those settings before import.

## Controls

Select a plan and choose **Remove → Confirm removal** to delete its saved entry. Use **Clear data** in MoneyGuard to discard the current import. Delete any downloads and imported calendar events separately. Local deletion cannot guarantee secure erasure from system backups or browser caches.

The standalone demo uses only page memory and sample entries by default. It has no Chrome extension privileges. Use fictional information when testing.
