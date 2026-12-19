# Database Design

## Current schema

All identifiers are application-generated UUIDs. Timestamps are UTC `DateTimeOffset` values stored
as PostgreSQL `timestamptz`.

| Table | Purpose and constraints |
|---|---|
| `app_users` | Optional Google `sub` (unique provider identity), email plus unique normalized email, display name, nullable password hash, email verification state, creation time. |
| `workspaces` | Private workspace, FK to owner, unique `OwnerUserId` so MVP has exactly one per user; stores the current fixed 30-day document reminder default for future settings support. |
| `app_sessions` | User/workspace FKs, unique SHA-256 token hash, expiry and revocation timestamps. Plain tokens are never stored. |
| `audit_events` | Actor, workspace, coarse action name, and timestamp. No tokens, credentials, or request payloads. |
| `expenses` | Workspace-owned expense date, integer amount in paise, category, optional note, payment mode, and soft-delete timestamps. |
| `vault_documents` | Workspace-owned file metadata including optional active-from/expiry dates and per-document reminder override, encrypted data-key envelope, storage object name, size, key reference, and soft-delete timestamps. File bytes are stored encrypted in local storage or a private GCS bucket, not in PostgreSQL. A check constraint prevents expiry dates earlier than active-from dates. |

Expense and document APIs derive `WorkspaceId` from the authenticated session and never accept it
from the client. The `expenses` table has a positive-amount constraint, workspace/date and
workspace/category indexes, a workspace foreign key, an EF query filter, and a PostgreSQL RLS
policy. Monthly insights aggregate only the current workspace's non-deleted expenses. Document
metadata includes the user-provided title and original file name; those fields are currently
plaintext and must not be copied into logs.

Investment and family profile tables are not implemented yet. Reminder dates are calculated from the
document expiry date and its override; no reminder delivery/job table exists. Future domain rows should
carry `WorkspaceId`, a foreign key to `workspaces`, indexes for tenant-scoped access, and constraints
that prevent linking records across workspaces. Family profiles are workspace-owned profile records,
not independent users.

## Access strategy

EF Core global query filters use the authenticated actor's `UserId` for users/workspaces and
`WorkspaceId` for workspace-owned records. API object lookups use those filters instead of loading
by ID and checking ownership after the fact. PostgreSQL RLS mirrors the boundaries and covers reads,
inserts, updates, and deletes.

RLS settings are installed with `set_config(..., true)` after a transaction begins. The `true`
argument scopes each setting to that transaction, preventing pooled-connection context leakage.
Login uses a verified `app.google_subject` transaction setting. Session lookup uses the hash of the
presented opaque token; the session table's policy permits only that exact hash or rows for the
authenticated user.

The runtime DB role must not bypass RLS. RLS does not protect against a superuser, a role with
`BYPASSRLS`, or a compromised application able to set arbitrary trusted context; it is defense in
depth rather than a replacement for least privilege and parameterized SQL.

## Transactions and migrations

Workspace provisioning, the session insert, and the login audit event are committed atomically.
Authenticated HTTP operations run in a transaction with the actor context set before business
queries. A production schema change is a reviewed migration, not `EnsureCreated`.

Migrations are hand-authored and include RLS DDL. The document reminder schema migration has been
applied to local PostgreSQL. This confirms the schema change applies but does not verify document
RLS behavior. Add a generated EF model snapshot and repeatable PostgreSQL isolation tests before
production changes.

## Tests and verification gaps

API tests use EF Core InMemory to verify that two authenticated principals cannot access each
other's workspace, expenses, or documents through object IDs; document tests also verify encrypted
storage and upload validation. This provider does not implement relational constraints or PostgreSQL
RLS. A local PostgreSQL smoke test has verified migration application, password registration,
expense persistence, per-workspace insights, and cross-user expense list/read/delete isolation using
the non-superuser application role. Add repeatable PostgreSQL integration tests that:

1. Connect using the same restricted runtime role as the API.
2. Apply migrations and create two users/workspaces.
3. Set transaction-local actor context for user A.
4. Assert direct SQL and API queries cannot select, insert, update, or delete user B's rows.
5. Roll back/switch pooled connections and prove transaction context does not leak.
6. Verify missing/invalid context denies access.
