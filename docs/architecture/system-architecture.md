# LifeVault System Architecture

## Scope and status

The product has a web client and one modular-monolith API. An Android client is planned; `app/` holds
a prototype that does not connect to the API. In the target design below, both clients use the same
backend, and Android keeps its encrypted Room database as its local source of truth
and synchronizes when connectivity returns. PostgreSQL on Cloud SQL is the shared server-side source
of truth. Google Sheets is not a primary database or a required synchronization dependency.

The working web app includes sign-in, expenses, income, budgets, reminders, family profiles, an
encrypted document vault with receipts, backup and restore, and CSV import. Android account isolation/offline sync, document key recovery, and
production GCP deployment are not complete.

## Context

```text
Android (Compose, Room + SQLCipher) ──┐
                                      ├── HTTPS ── .NET 10 modular-monolith API ── PostgreSQL
Next.js web client + BFF ─────────────┘                 │                 Cloud SQL target
                                                       └── encrypted blobs in local storage/GCS
                                                           DEKs wrapped locally/Cloud KMS
                                                           Cloud Run target
```

Email/password and optional Google login both establish a LifeVault account; the API issues a
separate LifeVault session in either case. Business authorization is performed by LifeVault, not by
trusting a Google email, a client-supplied user ID, or a workspace ID.

## Repository shape

```text
app/                                      Android prototype
backend/
  LifeVault.sln
  src/
    LifeVault.Domain/                     Identity, workspace, expense, document domain types
    LifeVault.Infrastructure/             EF Core, PostgreSQL, migrations, storage/encryption providers
    LifeVault.Api/                        HTTP endpoints, authentication, authorization context
  tests/LifeVault.Api.Tests/               API authorization and encryption tests
web/                                      Next.js UI and authenticated BFF routes
docs/architecture/                        Architecture/security decisions and roadmap
```

Keep the API a modular monolith. Split it into separately deployed services only if a proven scale,
ownership, or isolation requirement warrants that cost.

## Core boundaries

- **Android:** UI calls repositories/use cases; Room is the offline source of truth. No Google API
  calls or direct cloud database access from screens.
- **Web:** Next.js calls the same API through BFF routes. App tokens remain in server-managed,
  HttpOnly, Secure cookies rather than browser storage; multipart bodies are forwarded as bounded
  binary data.
- **API:** validates identity, establishes the actor context, enforces authorization, and owns
  business rules.
- **Domain:** independent of EF Core and HTTP. User and workspace rules belong here.
- **Infrastructure:** EF Core persistence, PostgreSQL RLS/migrations, Google token verification,
  per-document AES-GCM envelope encryption, local blob/key providers, and GCS/Cloud KMS providers.
- **Database:** PostgreSQL relationships and constraints are authoritative; RLS is an additional
  boundary behind application authorization.
- **Documents:** metadata is workspace-owned in PostgreSQL; bytes are encrypted before file/GCS
  storage. The API can decrypt documents, so this is not end-to-end encryption.

## Workspace model

MVP has one private workspace per authenticated person. Family member profiles are records inside
that workspace, not login identities and not workspace members. Invitations and shared workspaces
are excluded. The family copy is an encrypted PDF the owner makes in the browser and sends themselves.

The workspace is currently owned by one user, with a unique owner constraint. Future sharing should
introduce explicit membership/role records and derive access from server-side membership; it must
not weaken owner filtering or make client-supplied workspace IDs authoritative.

## Offline and synchronization direction

Android writes locally first and queues immutable, idempotent changes for API synchronization.
Server mutations need stable IDs, versions, tombstones, conflict detection, and a durable outbox.
Sync endpoints must authorize a user/workspace before applying a batch and commit data plus sync
cursor atomically. Conflict behavior and Android backup/restore have not yet been implemented or finalized.

## Hosting direction

Production target is one Cloud Run API service and one Cloud SQL for PostgreSQL instance. Google
Secret Manager supplies database credentials and OAuth configuration. Cloud Run/Cloud SQL
connectivity, network policy, backups, restore drills, and deployment automation are future work;
none is implied by the local development setup.
