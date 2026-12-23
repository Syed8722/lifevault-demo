# Data Isolation Strategy

## MVP invariant

Every authenticated user has exactly one private workspace. All workspace-owned data is reachable
only through a current LifeVault session for its owner. Family profiles are subrecords of that
workspace and do not authenticate independently. There are no invitations, shared workspaces, or
client-selected workspace context in MVP.

## Identity-to-scope chain

```text
Verified Google sub
  -> app_users.Id
  -> private workspaces.OwnerUserId
  -> app_sessions.UserId + WorkspaceId
  -> server-generated claims on each request
  -> EF query filters + transaction-local PostgreSQL settings
  -> PostgreSQL RLS
```

Neither a Google email nor a user/workspace ID from a client selects the actor. Google `sub` is
accepted only from a successfully verified ID token.

## Application layer

Session authentication hashes the bearer and reads its server-side session row. The session record
supplies the user and workspace claims. On every protected request, EF filters use the current actor
and resource lookups use those filters. Direct object references are therefore scoped in SQL rather
than authorized only after loading a row.

## Database layer

Migrations enable and force RLS on every application table. `set_config` with transaction-local scope installs actor context
after authentication and before endpoint execution. Password login and account recovery set only the
normalized email. Google login sets the verified Google subject and email;
session lookup sets only the hash derived from the presented token.

Vault APIs never accept a workspace ID from the caller. Document rows use EF workspace filters and
the database policy; blob object names are generated from the authenticated workspace ID and a new
document ID. Per-file AES-GCM additional authenticated data binds ciphertext and wrapped keys to
both IDs, so swapping document metadata or encrypted payloads across workspaces fails decryption.
Document list/download/delete tests exercise direct cross-workspace object references.

Every future tenant-owned table must:

1. Include a non-null `WorkspaceId` FK and tenant-appropriate indexes.
2. Enable and force RLS with matching read/write policies.
3. Use server-derived workspace context and preserve transaction scope.
4. Add API tests for cross-user read, create, update, delete, and cross-workspace references.
5. Add PostgreSQL tests using the deployed runtime role, not the migration owner.

The API's DB role must not be a superuser, table owner unless `FORCE ROW LEVEL SECURITY` is enabled,
or have `BYPASSRLS`. The migration role is separate from the runtime role.

## Household records and the family copy

Foreign keys ignore row-level security. Record owners and record-to-document links therefore use foreign
keys that include `WorkspaceId`, so PostgreSQL itself refuses a link between two accounts.

"Share with family" is not collaboration. The owner's browser builds an encrypted PDF from data the owner
can already read. It grants no access, creates no link, and nothing about it is stored on the server.

## Future collaboration

Do not reinterpret family profiles as workspace memberships. If sharing is approved later, add
workspace membership rows with explicit roles and revocation. The API must derive the user's allowed
workspace set from those records, while RLS uses a safe membership predicate. Tests must cover member
removal, role downgrade, stale sessions, and cross-workspace object references.

## Verification state

The PostgreSQL tests run the main API scenarios as a role without superuser or `BYPASSRLS` rights.
They also use direct SQL to attempt cross-workspace reads, updates, deletes and inserts, check that
context does not outlive its transaction, and fail if any table does not force RLS. They are skipped
unless a database is configured. They run in CI, but have not yet run against Cloud SQL.

In local development the application role applies migrations, so it owns the tables and could turn RLS
off. Production should apply migrations with a separate role, as described above.
