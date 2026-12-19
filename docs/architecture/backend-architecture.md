# Backend Architecture

## Current solution

`backend/LifeVault.sln` targets .NET 10:

- `LifeVault.Domain`: user, workspace, session and audit entities plus identity interfaces.
- `LifeVault.Infrastructure`: EF Core `AppDbContext`, Npgsql configuration, Google ID-token
  validation, PostgreSQL migration/RLS policies, encrypted document storage abstractions, local
  AES-GCM key wrapping, Cloud KMS, and private GCS providers.
- `LifeVault.Api`: minimal HTTP API, password registration/login and optional Google login, opaque
  bearer session authentication, request actor, owner-scoped expense/document endpoints, and
  transaction-scoped PostgreSQL context.
- `LifeVault.Api.Tests`: WebApplicationFactory tests with a deterministic fake Google validator and
  EF in-memory persistence.

The API references Infrastructure and Domain; Infrastructure references Domain. Domain does not
depend on HTTP or EF Core.

## Implemented routes

| Route | Access | Behavior |
|---|---|---|
| `GET /health/live` | Anonymous | Process liveness only; does not prove database readiness. |
| `POST /api/auth/google` | Anonymous | Validates Google ID token, upserts user, creates/reuses private workspace, and issues a session. |
| `POST /api/auth/password/register` | Anonymous | Creates an email/password account and private workspace; duplicate email returns 409. |
| `POST /api/auth/password/login` | Anonymous | Verifies password and issues a revocable application session. |
| `POST /api/auth/logout` | Session | Revokes only the caller's session and writes an audit event. |
| `GET /api/me` | Session | Returns the authenticated user's profile. |
| `GET /api/me/workspace` | Session | Resolves the workspace from the authenticated session. |
| `GET /api/workspaces/{workspaceId}` | Session | Resolves an untrusted object ID through owner-scoped EF/RLS access; another user's ID returns 404. |
| `GET /api/vault/documents` | Session | Lists metadata in the authenticated workspace. |
| `POST /api/vault/documents` | Session | Accepts a PDF, PNG, or JPEG up to 10 MiB, optional active-from/expiry dates, encrypts bytes before storage, and records an audit event. |
| `GET /api/vault/documents/{documentId}/content` | Session | Checks workspace ownership, decrypts, audits, and downloads the document. |
| `GET /api/vault/documents/{documentId}/view` | Session | Checks workspace ownership, decrypts, audits, and serves the supported document inline for preview. |
| `PUT /api/vault/documents/{documentId}/reminder-settings` | Session | Sets, clears, or disables that document's reminder override. Blank inherits the fixed 30-day default. |
| `DELETE /api/vault/documents/{documentId}` | Session | Soft-deletes the workspace record, removes its encrypted blob, and records an audit event. |

No endpoint accepts a user ID to select the actor. A workspace ID in a resource URL is only an
object reference; it does not grant access.

## Request pipeline

1. The session authentication handler hashes a supplied opaque bearer and resolves its live,
   unexpired, non-revoked database session.
2. The handler emits server-derived user, workspace, and session claims.
3. For authenticated requests, tenant middleware starts a transaction and sets PostgreSQL
   transaction-local `app.user_id` and `app.workspace_id`.
4. EF query filters constrain users, workspaces, and audit events. PostgreSQL RLS independently
   enforces matching row conditions.
5. Requests returning server errors or throwing roll back; other responses commit.

Google login validates the ID token first and sets transaction-local Google subject and normalized
email context. Password login/registration sets transaction-local normalized email context, then
sets the selected user ID before creating or reading the private workspace. These authentication
contexts are set only by server code inside the transaction.

Password hashes use ASP.NET Core's versioned `PasswordHasher` with a 220,000-iteration PBKDF2
configuration. Login errors are generic, an unknown account follows a dummy-hash verification path,
and authentication routes have an in-process fixed-window rate limit. Rate limiting is not
distributed and must be replaced or complemented with trusted client-IP and per-account controls
before multi-instance production deployment.

## Local configuration

Configuration is supplied through environment variables/user secrets, not committed settings:

- `ConnectionStrings__LifeVault`
- Optional `GoogleAuth__AllowedClientIds__0`, `GoogleAuth__AllowedClientIds__1`, ... for approved
  web and Android OAuth audiences
- `Database__ApplyMigrationsOnStartup` (enabled by the Development profile only)
- `Documents__Provider` (`Local` for development; `GoogleCloud` required in Production)
- `Documents__LocalMasterKey` and optional `Documents__LocalStoragePath` for local storage
- `Documents__GcsBucketName` and `Documents__KmsKeyName` for Google Cloud storage
- Document expiry reminder default: 30 days before expiry; a per-document override can be `-1` (off) or `0`-`365` days

The API fails explicitly if the database connection is missing. Without configured OAuth audiences,
Google login fails closed while password authentication remains available.
`backend/docker-compose.yml` runs only a local PostgreSQL container; no GCP services are needed for
development or tests.

## Migrations and deployment

Migrations create identity/workspace/session/audit, expense, and vault-document tables with RLS
policies, plus the fixed workspace default and per-document reminder override. Startup migration execution is enabled only in Development. Production migrations must
run as a controlled deployment step with a migration-capable role. The API runtime role must be a
non-superuser, non-table-owner role without `BYPASSRLS`.

Identity, expense, document, validity-date, and reminder migrations are applied to local PostgreSQL.
Document encryption uses local storage in development; GCS/KMS providers still require live
verification. A model snapshot and a
PostgreSQL-backed CI integration test are required before production changes to the schema.

## First runnable milestone

The foundation builds and the API test suite covers password auth, expense isolation, encrypted
document round-trip, upload validation, the 30-day expiry reminder default and document overrides,
and cross-workspace document access using EF InMemory. Reminders are calculated in-app when the user
loads the Reminders section; no push, email, or background scheduler is configured. To
run the API end-to-end, use local PostgreSQL, create a local document encryption key in user-secrets,
and use the web sign-up form. To enable Google sign-in, additionally set a real OAuth client ID and
test with a real Google ID token. PostgreSQL RLS and cloud-provider paths are not yet live-validated.
