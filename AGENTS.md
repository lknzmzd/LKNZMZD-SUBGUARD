# SubGuard development

This GitHub repository is the source of truth for LKNZMZD SubGuard. Start upgrades from the latest repository state and deliver the changes here. Keep changes to the Chrome extension, local MoneyGuard companion, website, tests and deployment configuration together where applicable.

- Use the existing test and build scripts in package.json. Run npm test and npm run build before delivery. Check affected browser flows with the Playwright suites.
- Configure the first-party website in site.config.json. Build the public site and Chrome package together. Use dist/site for Cloudflare assets.
- Preserve the local storage schema when upgrading the extension, or include a tested migration. Keep the website launch interface limited to explicit user navigation. Use synthetic data for testing.
- Keep secrets, receipts, financial statements, generated downloads and local tooling out of Git. See docs/DEPLOYMENT.md for release procedures.
