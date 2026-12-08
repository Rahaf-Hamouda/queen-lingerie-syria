# Queen Lingerie Syria - Arabic scroll presentation

Static RTL presentation: `index.html`, `styles.css`, `app.js` (deployed on Vercel).

## Browserless remote browser check

`scripts/browserless-check.mjs` runs the deck in a managed Browserless Chromium
over CDP instead of a local browser, so the check behaves the same on CI and on
machines without Chrome installed. It loads the page at phone size, prints the
HTTP status, title and slide count, then scrolls to the end and reads the
progress bar.

### Setup

1. Create/sign in at <https://browserless.io> and copy the API key from the
   [dashboard](https://browserless.io/account/).
2. Copy the example env file and paste the token after `BROWSERLESS_TOKEN=`:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   `.env.local` is git-ignored - keep the token there, never in tracked files.
   (Any other way of exporting `BROWSERLESS_TOKEN` in the shell also works.)
3. Install dependencies (once): `npm install`
4. Run the check:

   ```powershell
   npm run browserless:check
   npm run browserless:check -- https://queen-lingerie-syria.vercel.app/
   ```

   With no argument it loads `https://www.example.com/` as the minimal example.

Node 22.9+ is required, because the npm script loads `.env.local` with
`--env-file-if-exists`. The endpoint is `wss://production-sfo.browserless.io`
(US West); switch to a European host in `ENDPOINT` if your target site is
closer to Europe.