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

Migrations enable and force RLS on `app_users`, `workspaces`, `app_sessions`, `audit_events`,
`expenses`, and `vault_documents`. `set_config` with transaction-local scope installs actor context
after authentication and before endpoint execution. Login sets only the verified Google subject;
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

## Future collaboration

Do not reinterpret family profiles as workspace memberships. If sharing is approved later, add
workspace membership rows with explicit roles and revocation. The API must derive the user's allowed
workspace set from those records, while RLS uses a safe membership predicate. Tests must cover member
removal, role downgrade, stale sessions, and cross-workspace object references.

## Verification state

The API suite verifies owner isolation through EF filters and document encryption behavior using
EF InMemory. Identity/expense RLS was previously verified manually against the local non-bypass
PostgreSQL role; the newer document RLS migration still needs live verification. Treat database
isolation as incomplete until repeatable RLS integration and pooled-connection tests pass.
