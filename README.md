# LifeVault Cloudflare Demo

This is a separate, browser-only demo project for Cloudflare Workers. The actual LifeVault product
source remains in the `lifetracker` project. This demo intentionally has no backend, account system,
database, or persistent file storage.

## What the demo does

- Lets visitors enter an interactive sample workspace without signing in.
- Supports temporary income and expense creation with monthly totals, net balance, and expense
  category summaries.
- Supports temporary family profiles with optional PNG/JPEG photos.
- Supports temporary PDF, PNG, and JPEG selection, preview, download, expiry metadata, and deletion.
- Keeps state in page memory only. Refreshing, closing the tab, or leaving the demo clears it.
- Sends no selected documents or demo records to an API.
- Income entries and family profiles are demo-only; the current product API does not persist income
  or family photos.

Demo files and family photos are not encrypted. The UI warns visitors to use sample, non-sensitive
files only. Do not use this project to store real personal or financial information.

## Local development and verification

Requires Node.js 24 and npm.

```powershell
npm ci
npm run dev
npm run lint
npm run build
npm run preview
```

The local Vite development server uses port 3001. `npm run preview` runs the built output locally
using the Cloudflare Vite plugin.

## Cloudflare Workers preparation

The project is initialized for Cloudflare Workers using vinext and Cloudflare's Vite plugin. No
Cloudflare account, paid service, or deployment is activated by these files.

When ready to deploy:

1. Authenticate with `npx cf auth login`.
2. Set `CLOUDFLARE_ACCOUNT_ID` or add the account ID to `cloudflare.config.ts`.
3. Review the Worker name, compatibility date, and account settings.
4. Run `npm run deploy:vinext`.
5. Add a custom domain and enforce HTTPS in Cloudflare.

Cloudflare deployment requires an account and may be subject to plan limits or charges. It has not
been performed or live-verified in this repository.

## Repositories

- `lifetracker-demo` contains this deployable demo and architecture/HLD documentation.
- `lifetracker` remains the product implementation and source for actual backend behavior.

Changes made only here are demo-specific. Product functionality must be implemented and tested in
the actual source project separately.

## Documentation

- [High-Level Design](./docs/high-level-design.md)
- [System architecture](./docs/architecture/system-architecture.md)
- [Backend architecture](./docs/architecture/backend-architecture.md)
- [Security architecture](./docs/architecture/security-architecture.md)
- [Threat model](./docs/architecture/threat-model.md)
- [Database design](./docs/architecture/database-design.md)
- [Authentication and authorization](./docs/architecture/authentication-and-authorization.md)
- [Data isolation strategy](./docs/architecture/data-isolation-strategy.md)
- [Implementation roadmap](./docs/architecture/implementation-roadmap.md)
