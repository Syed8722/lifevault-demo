# LifeVault Demo — High-Level Design

## Purpose and boundary

This repository is a stand-alone product demonstration, not the LifeVault production application.
It reuses the current web presentation components but deliberately removes the API routes,
authentication BFF, and backend configuration from the demo deployment.

## Runtime shape

```text
Visitor browser
  ├─ Static Next.js-compatible UI (App Router via vinext)
  ├─ Temporary income, expense, and insight state (React memory)
  ├─ Temporary family profiles and photo blob URLs (browser memory)
  └─ Temporary document File objects + blob preview URLs (browser memory)
             │
             └─ Cloudflare Workers + Workers Static Assets
```

The deployed Worker serves the demo UI only. It has no database, storage binding, identity provider,
backend URL, or secrets. Expense and document operations in the demo are local state updates; uploads
do not make a network request.

## Main components

- `src/app/page.tsx`: demo entry route.
- `src/components/demo-app.tsx`: visitor entry and anonymous demo workspace wrapper.
- `src/components/dashboard-home.tsx`: shared dashboard presentation.
- `src/components/expense-manager.tsx`: browser-only income, expense, and summary state in demo mode.
- `src/components/dashboard-home.tsx`: temporary family profile creation and photo previews.
- `src/components/vault-document-manager.tsx`: ephemeral local file selection, metadata, preview,
  download, and removal.
- `cloudflare.config.ts` and `vite.config.ts`: Cloudflare Workers build/runtime configuration.

## State and privacy

- No application state is written to cookies, local storage, IndexedDB, or the server.
- Income and expense records stay in React memory; only expenses are supported by the separate
  authenticated product API today.
- Family profile details stay in React memory. Selected photos use temporary blob URLs and are never
  uploaded.
- Selected files are held as browser `File` objects and exposed to preview/download using temporary
  blob URLs; URLs are revoked when removed or when the component unmounts.
- Refresh/close clears all demo state.
- Browser memory is not an encrypted vault. The UI must keep warning against using sensitive files.
- The presentation still contains authenticated-product paths for non-demo use, but the demo entry
  always supplies the demo identity. No API route handlers are included in this repository.

## Hosting and security

- Cloudflare Workers runs the Next.js-compatible app using vinext and the Cloudflare Vite plugin.
- Static build assets are served through Workers Static Assets.
- No custom domain, API origin, Cloudflare account ID, or secret is committed.
- Response security headers are defined in `next.config.ts`; verify effective headers on the deployed
  hostname before sharing it publicly.
- Cloudflare enforces HTTPS at the edge; configure a custom domain only after account access and
  DNS ownership are confirmed.

## Explicitly out of scope

Production account/login, persistence, API connectivity, encrypted document storage, real
notifications, PostgreSQL, GCS/KMS, Cloud Run, and Cloud SQL are not part of this demo. Those remain
in the separate product source repository and require independent deployment and verification.
