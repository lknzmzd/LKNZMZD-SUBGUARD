# SubGuard deployments from GitHub

The production source is [lknzmzd/LKNZMZD-SUBGUARD](https://github.com/lknzmzd/LKNZMZD-SUBGUARD) on `main`. Cloudflare serves only `dist/site`. The Worker name is `lknzmzd-subguard`. No DNS records are changed by the deployment command.

## GitHub Actions

1. Confirm that the target Worker name is available for this project in your Cloudflare account. Create a Cloudflare API token scoped to that account for deploying Workers. Follow [Cloudflare's GitHub Actions instructions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).
2. In [repository Actions secrets](https://github.com/lknzmzd/LKNZMZD-SUBGUARD/settings/secrets/actions), add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Use the secrets interface. Keep the values out of chat, commits, issues and logs.
3. Open [SubGuard checks and Cloudflare deployment](https://github.com/lknzmzd/LKNZMZD-SUBGUARD/actions/workflows/check.yml), select **Run workflow**, choose **main** and run it. Adding secrets alone does not trigger a push.
4. Check the production job for the URL printed by Wrangler. With either secret missing, the workflow reports a skipped publish step. A successful test job alone does not mean the site is live.

Future pushes to main run the checks and publish after they pass. Pull requests run checks only. The verification job retains the website preview, Cloudflare ZIP and extension ZIP as artifacts for 14 days. The production job rebuilds from the same commit using the dependency-free build script.

## Cloudflare Workers Builds

For Cloudflare-managed GitHub authorization, use this route instead of adding Actions secrets. Choose exactly one deployment owner to avoid duplicate releases. Connect only this repository in [Cloudflare Workers & Pages](https://dash.cloudflare.com/). Follow [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) and use these settings.

| Setting | Value |
| --- | --- |
| Worker | `lknzmzd-subguard` |
| Production branch | `main` |
| Root directory | Repository root |
| Node.js | 24 |
| Build command | `npm test && npm run build` |
| Deploy command | `npx --yes wrangler@4.176.0 deploy` |
| Static assets | `dist/site`, configured in wrangler.jsonc |

Cloudflare runs its own build on pushes. Its deployments do not wait for the GitHub Actions browser suite. The website and its ZIP download both come from the same build. Existing unpacked Chrome installations require a local file update.

## Connect the first-party domain

After the first successful publication, attach `subguard.lknzmzd.com` in the Worker's **Settings → Domains & Routes → Add → Custom Domain**. Check any existing route or DNS ownership before changing it. The selected origin must match site.config.json. Only the exact origin can open private extension views. The default Worker URL can serve the public demo and downloads. A change to the trusted domain requires a new extension build and an updated installation.

## Verify and roll back

Check the home page and Chrome download. Compare the downloaded ZIP's SHA-256 with the checksum at the same path suffixed with `.sha256`. Test the four launch buttons from the configured domain with the extension installed. Check the production deployment log and the active Worker version. If rollback is needed, revert the release commit on GitHub and let the chosen deployment run again. Avoid rewriting main history.

See [the full guide](Cloudflare.html) for installation instructions, manual fallback options and troubleshooting.
