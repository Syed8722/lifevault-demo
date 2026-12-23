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
| `expenses` | Workspace-owned expense date, integer amount in paise, category, optional note, payment mode, optional reminder and import IDs, and soft-delete timestamps. A unique index allows one current expense per reminder. |
| `incomes` | The same structure for money received, with a source instead of a category and payment mode. |
| `vault_documents` | Workspace-owned file metadata including optional active-from/expiry dates and per-document reminder override, encrypted data-key envelope, storage object name, size, key reference, and soft-delete timestamps. File bytes are stored encrypted in local storage or a private GCS bucket, not in PostgreSQL. A check constraint prevents expiry dates earlier than active-from dates. A receipt links to one expense or one income entry, never both. |
| `family_profiles` | Workspace-owned household records; not login identities. |
| `reminders` | Workspace-owned tasks, bills and expected income, with an optional amount, repeat interval and link to the next occurrence. `CompletedAt` is a concurrency token, so only one request can complete a reminder. |
| `household_records` | What the household owns, owes or needs to find: type, title, optional owner, reference, contact, location of papers, notes, and an amount in paise. Loans also have a direction, interest in basis points and a monthly payment. Up to 500 per workspace. |
| `household_record_documents` | Links a record to vault documents. Both foreign keys include `WorkspaceId`. |
| `category_budgets` | Monthly limit per category, unique per workspace ignoring case. |

Expense and document APIs derive `WorkspaceId` from the authenticated session and never accept it
from the client. The `expenses` table has a positive-amount constraint, workspace/date and
workspace/category indexes, a workspace foreign key, an EF query filter, and a PostgreSQL RLS
policy. Monthly insights aggregate only the current workspace's non-deleted expenses. Document
metadata includes the user-provided title and original file name; those fields are currently
plaintext and must not be copied into logs.

Investments are household records with an estimated value; holdings and prices are not tracked. Reminder dates are calculated from the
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

Migrations include hand-written RLS DDL. A generated EF model snapshot is checked against them by a
PostgreSQL test. When the table owner applies a migration, forced RLS also hides existing rows from
it, so a data update must lift `FORCE ROW LEVEL SECURITY` first and restore it in the same transaction.

## Tests

EF Core InMemory tests check application behaviour but not relational constraints or RLS. The
PostgreSQL tests cover both, as described in the testing guide.
