# LifeVault demo

LifeVault is a private household app for money, documents and dates. This repository holds the public demo,
which runs entirely in the browser with invented data.

- [Open the demo](https://lifevault-demo.syed-yusuff298.workers.dev)
- [How it is designed](https://lifevault-demo.syed-yusuff298.workers.dev/architecture)
- [Case study](https://lifevault-demo.syed-yusuff298.workers.dev/case-study)

## What you can try

- Income, spending, budgets, repeating bills, and what is safe to spend this month
- Household records, such as property, loans and insurance, with their papers
- Receipts and spreadsheet import
- A password-protected PDF of chosen items to give to family

Nothing you enter is sent to a server, and closing or refreshing the tab clears it. Please don't enter real
personal or financial details.

## What is in this repository

- `site/`: the built demo, exactly as published. The files are generated, so they are not meant to be edited.
- `wrangler.jsonc`: the Cloudflare settings for hosting those files.
- `docs/`: the [high-level design](./docs/high-level-design.md) and more detailed architecture documents.

The full app has a .NET API, a PostgreSQL database and a Next.js web app. Its source is in a private repository.

## Run it locally

```bash
npx wrangler dev
```
