# Implementation Roadmap

> **Status, 23 December 2026.** Phase 1, the web client (Phase 4), income, budgets, repeating bills,
> receipts, family profiles, backup and restore, and CSV import are implemented, with PostgreSQL
> tests. The Android prototype now builds and its unit tests pass, but the rest of Phase 2 is open.
> Offline sync, live Google Cloud validation, distributed rate limiting, malware scanning, and
> document key recovery also remain open. The assessment below is the original baseline, kept for
> history; many of its statements are no longer current.

## Assessment summary

### Existing implementation

- Android Room entities/DAOs for categories, expenses, and sync logs; monetary values use paise as
  `Long`.
- SQLCipher database construction and Android Keystore wrapping for one app-level data key.
- Pure Kotlin sheet mapping and timestamp merge logic with unit tests.
- README documents the Android foundation as incomplete, with Android recovery and sync still
  missing.
- Root Gradle settings, Compose/Hilt startup, and a launcher placeholder were added during this
  foundation task; no Android build was run.
- New .NET 10 backend projects for Domain, Infrastructure, API, and API tests, including optional
  Google identity plus email/password registration and login.
- Workspace-scoped expense create/list/read/soft-delete APIs, current-month insights, and a web
  expense manager have been added. Exact monetary values remain integer paise.
- Vault document upload/list/download/delete is implemented for PDF, PNG, and JPEG files (10 MiB
  maximum), with per-file AES-GCM envelope encryption, local development storage, GCS/Cloud KMS
  production providers, optional active-from/expiry dates, inline preview, in-app expiry reminders
  with a fixed 30-day default and per-document overrides, metadata RLS, audit events, a web manager,
  and in-memory API tests.

### Reusable components

- Android expense/category Room models, DAO patterns, exact paise storage, and SQLCipher setup can
  support the offline Money Manager after account-scoped storage is designed.
- `MergeLogic` is a pure/testable starting point, but is not a sync protocol.
- Backend domain types, EF mappings, owner-scoped query filters, session authentication, workspace
  provisioning, and RLS migration form the identity foundation.

### Problems requiring correction

- Android currently has one static database singleton and a fixed database file. It cannot safely
  isolate multiple signed-in accounts or switch accounts.
- Android has no data recovery flow. Loss/reset of the Keystore-wrapped key makes the database
  unreadable; `allowBackup=false` prevents unsafe automatic copying but does not restore data.
- Android schema migration history and export schema configuration are not established.
- README's Google Sheets mirror direction must not become the server source of truth; new API and
  PostgreSQL are authoritative. Existing sheet mapping is legacy/interoperability code only.
- Sheet merge ties are ambiguous, duplicate IDs collapse in `associateBy`, and malformed numeric
  overflow can throw. Harden only when a supported migration/sync path is defined.
- Root Android build lacks a Gradle wrapper and Gradle was not available in the environment, so
  Compose/Hilt/Room/SQLCipher compatibility remains unverified.
- Backend RLS migrations are hand-authored; migrations through the document reminder settings still
  need live verification. There is no generated model snapshot or
  repeatable PostgreSQL integration suite.
- Backend automated tests use EF InMemory; they do not prove relational constraints or RLS behavior.
- Document key recovery/rotation, malware scanning, external expiry notifications, family profiles,
  and Android account synchronization remain unimplemented. Current document encryption is
  server-side, not end-to-end.

### Security risks identified

- Android key scope is application-wide rather than per account; existing data must not be reused
  across future accounts without an explicit migration plan.
- There is no Android recovery/key-rotation/logout-destruction design.
- Google Sheets may contain plaintext financial data if legacy sync is later enabled.
- Backend database RLS is not validated; current tests only prove application query-filter isolation.
- Production secret management, network policy, web token storage, rate limiting, Cloud SQL backups,
  audit retention, document encryption, and restore drills are not implemented.

## Proposed implementation order

### Phase 0 — Architecture and backend identity foundation (current)

- Record assessment and target boundaries.
- Build .NET 10 solution and private workspace provisioning.
- Add EF Core/Npgsql configuration, initial migration, session authentication, owner filters, and
  initial isolation tests.
- Add email/password login and registration as an alternative to Google; password recovery and
  email verification remain explicitly deferred.
- Exit gate: `dotnet test` passes; live Google + PostgreSQL path and RLS remain explicit gates.

### Phase 1 — Prove backend isolation

- Local PostgreSQL has applied both identity and expense migrations using a role with
  `rolsuper = false` and `rolbypassrls = false`.
- A live API smoke test verified password registration, expense persistence, workspace-scoped
  insights, and cross-user list/read/delete isolation.
- Add a repeatable PostgreSQL integration test environment; the live check is not yet part of the
  automated test suite.
- Test RLS reads/writes, absent context, transactions, pooling, session revocation, concurrent first
  login, and API direct-object references under the non-bypass runtime role.
- Add migration model snapshot, liveness/readiness distinction, request limits/rate limits, safe
  structured logging, and CI security scanning.
- Exit gate: PostgreSQL-backed isolation test suite passes.

### Phase 2 — Android local-account safety and recoverability

- Define per-account Room database paths and per-account key namespaces without deleting/moving
  existing user data automatically.
- Add account switching/logout boundaries, key recovery, encrypted backup/restore, schema
  migrations, and cross-device restore tests.
- Set up Android Gradle wrapper/build verification.
- Exit gate: account-switch and restore tests prove no cross-account local reads and recoverable
  data.

### Phase 3 — Money Manager API and offline sync

- Initial expense create/list/read/soft-delete endpoints, workspace authorization, PostgreSQL RLS,
  exact paise storage, and current-month/category insights are implemented and manually verified
  against local PostgreSQL.
- Add categories/budgets, idempotent sync mutations, cursors/outbox, tombstones, conflict rules, and
  Android repository/worker integration.
- Keep all local writes before network work; test retries, duplicates, partial failures, and restore.

### Phase 4 — Web client and session boundary

- The Next.js TypeScript sign-in page, password registration/login forms, demo workspace, and
  dashboard exist; expense entry/history and monthly spending insights are wired to authenticated
  API routes.
- Continue replacing dashboard placeholders with persisted, authorized feature views.
- Use HttpOnly/Secure/SameSite cookies with CSRF defenses; no bearer in local storage.
- Add browser login/logout and session revocation coverage.

### Phase 5 — Secure document vault

- Document metadata and RLS migration, private workspace CRUD/download endpoints, per-file
  AES-256-GCM encryption, local key wrapping, GCS/Cloud KMS providers, audit events, and the web
  upload/list/download/delete UI are implemented.
- Focused EF InMemory tests cover encrypted-at-rest round-trip, file type/size checks, and
  cross-workspace list/download/delete denials.
- The reminder schema migration is applied locally. Next add automated PostgreSQL RLS tests;
  validate GCS/KMS IAM/deployment, key recovery/rotation, metadata protection, and malware scanning
  before production use. Reminders are calculated in-app on access only.
- Exit gate: repeatable PostgreSQL tenant-isolation tests and a reviewed document key recovery plan.

### Phases 6+ — Family profiles and other modules

- Add one feature vertical at a time with migrations, tenant tests, audit policy, retention, backup,
  and offline behavior.
- Sharing a file is built: an encrypted PDF made in the owner's browser. Shared access remains out of MVP and requires explicit product approval plus a membership/RLS redesign.

## First runnable backend milestone

The solution builds and 16 API tests pass offline, including document encryption round-trip and
cross-workspace denial tests. Local PostgreSQL has applied identity/expense migrations, and password
registration plus expense/insight isolation were verified through the running API using the
restricted application role. The document reminder schema migration has also been applied locally.
Google sign-in additionally requires an OAuth client ID and real Google ID token; the GCS/KMS
provider still needs live validation. PostgreSQL RLS needs repeatable automated integration
coverage; InMemory tests are not a substitute.
