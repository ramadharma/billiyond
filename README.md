# Billiyond

Billiyond is a personal money tracker for wallets, transactions, savings goals, investments, debts, and recurring bills. It uses Jakarta time for transaction dates, reporting periods, and billing.

[Open Billiyond](https://billiyond.pages.dev)

## Features

- Track income, spending, and transfers across wallets in their original currencies.
- Attach a photo or PDF receipt to a transaction.
- Follow savings goals, debt repayments, investments, and upcoming bills.
- Spin a wheel for a daily date limit and track a weekly budget in IDR.
- Filter reports by date, wallet, and category, then export them to Excel.
- Open the same ledger across devices with a six-digit PIN.

## Run locally

Use Node.js 24 or newer.

```sh
npm ci
npm run dev
```

Vite prints the local address, usually [http://127.0.0.1:4173](http://127.0.0.1:4173). The demo uses sample data in memory. Changes reset when the server stops.

To use a persistent local ledger, set `BILLIYOND_PIN` to a six-digit PIN and `SESSION_KEY` to a random string of at least 32 characters in your shell environment before running `npm run dev`. SQLite and receipt files are stored in `.billiyond/`. Existing installations can still use the legacy `MOONY_PIN` variable and `.moony/` directory.

```sh
npm test       # Ledger and Worker API tests
npm run build  # Build the frontend into dist/
```

## Project layout

- `public/` contains the React UI, shadcn/ui components, and shared ledger logic.
- `server/` contains the Cloudflare Worker, exchange-rate logic, and Excel export.
- `migrations/` contains the Cloudflare D1 schema.
- `cloudflare-pages/` contains the Pages entry point. It forwards requests to the Worker through a service binding.

## Deploy on Cloudflare

The existing deployment serves [billiyond.pages.dev](https://billiyond.pages.dev). The Worker serves the app and API, stores the ledger in D1, and stores receipts in KV. From the repo root, `npm run deploy` builds and uploads the Worker. Redeploy the Pages project when its entry point or binding config changes.

### Set up a separate deployment

1. Sign in with `npx wrangler login`. Create a D1 database and a KV namespace with `npx wrangler d1 create billiyond` and `npx wrangler kv namespace create billiyond-receipts`.
2. Replace the database and namespace IDs in [wrangler.jsonc](wrangler.jsonc) with your own. Run `npx wrangler d1 migrations apply billiyond --remote`.
3. Put `BILLIYOND_PIN` and `SESSION_KEY` in an ignored `.dev.vars.production` file using the same requirements as local development. Optionally add `COINGECKO_KEY` for live Bitcoin pricing. Run `npm run deploy -- --secrets-file .dev.vars.production` to upload these as Worker secrets.
4. Create a Pages project with `main` as its production branch. Set its name in [cloudflare-pages/wrangler.jsonc](cloudflare-pages/wrangler.jsonc), then run the commands below. For a separate project in the same account, choose distinct resource names and update the Worker name and the Pages service binding together.

```sh
cd cloudflare-pages
npx wrangler pages project create YOUR_PAGES_PROJECT --production-branch main
npx wrangler pages deploy public --project-name YOUR_PAGES_PROJECT --branch main
```

The first deployment starts with an empty ledger and built-in categories. PINs, session keys, and API keys belong in environment variables or Worker secrets. [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

Pushes to `main` in [ramadharma/billiyond](https://github.com/ramadharma/billiyond) trigger a production deploy through Cloudflare Workers Builds. Cloudflare runs `npm test && npm run build` from the repository root before `npx wrangler deploy`. The Pages entry point serves the updated Worker at the same URL. Preview builds are disabled. [Cloudflare Workers Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/)

See the [product requirements](PRD.md) for ledger rules and acceptance scenarios.

## iPhone Back Tap

The [Catat Transaksi Billiyond v2.1 shortcut](shortcuts/Catat%20Transaksi%20Billiyond%20v2.1.shortcut) records Expense, Income, or Transfer with today's Jakarta date. It uses numeric input for amounts, asks for the amount received on transfers between currencies, and shows a notification after saving. Enter transfer fees in the source wallet's currency. Leave the default of 0 for a free transfer.

1. Deploy the Worker and generate an access key with `openssl rand -hex 32`. Set it as the Worker secret `BILLIYOND_SHORTCUT_KEY` with `npx wrangler secret put BILLIYOND_SHORTCUT_KEY`. For local testing, pass it as an environment variable to `npm run dev`.
2. Import the shortcut and replace the placeholder in its first Text action with the same key. The key can list active wallet and category choices and create transactions. Keep it in your personal copy of the shortcut.
3. On iPhone, select **Catat Transaksi Billiyond v2.1** in **Settings → Accessibility → Touch → Back Tap → Double Tap**. The existing key works with v2.1.

Version 2.2 also asks **Masuk date budget?** for expenses on days with a spin. Earlier versions keep working without that question. Build and sign it on a Mac, then share the signed file to your iPhone:

```sh
python3 shortcuts/build.py "/tmp/billiyond-unsigned.shortcut"
shortcuts sign --mode anyone --input "/tmp/billiyond-unsigned.shortcut" --output "shortcuts/Catat Transaksi Billiyond v2.2.shortcut"
```
