# Security Architecture

## Security boundaries

1. Password credentials or a validated Google identity authenticate the account; neither grants
   access to another workspace.
2. Application sessions are separate random credentials, persisted only as hashes.
3. The server derives user/workspace scope from a live session.
4. EF query filters enforce tenant scoping in normal application queries.
5. PostgreSQL RLS enforces tenant scoping in the database on every protected table.
6. Restricted database roles, secret management, network controls, auditing, and testing reduce
   impact if one layer fails.

## Implemented in this foundation

- Google token verification against configured allowed audiences; verified email required.
- Optional email/password sign-up and login with ASP.NET Core password hashes, 12-character minimum,
  generic login failures, and no password in logs.
- A unique Google subject, private workspace per user, opaque hashed sessions, expiry and revocation.
- Owner-scoped EF filters and transaction-scoped PostgreSQL context.
- PostgreSQL RLS policies for identity, workspaces, sessions, audits, expenses, and vault documents.
- Coarse audit events for login, session revocation, expense changes, and document create/download/
  delete; no tokens, file contents, or request-body fields in event details.
- Document bytes use a random per-file AES-256-GCM data key. Authenticated additional data binds both
  payload encryption and key wrapping to the workspace/document IDs. Local development wraps data
  keys with a 32-byte master key held in .NET user-secrets; the Google Cloud provider uses Cloud KMS
  and stores encrypted blobs in Google Cloud Storage.
- Document upload accepts only PDF, PNG, and JPEG files up to 10 MiB and checks file signatures;
  document operations are workspace-filtered and audited.
- No secret values in checked-in config; local configuration uses environment variables.
- Android manifest disables automatic backup; encrypted database key wrapping exists in the Android
  foundation, but recovery/account isolation is not complete.

These are implementation claims, not production assurance. The reminder migration has been applied
to local PostgreSQL; document encryption and reminder behavior have API tests, but automated API
tests use EF InMemory and do not exercise PostgreSQL RLS. Email
verification and password recovery are not implemented; password users are unverified and cannot
recover an account after losing its password.

## Required before production

- Use Secret Manager for Google OAuth configuration and database credentials; rotate and scope
  secrets. Never bake secrets into images or source.
- Use Cloud Run-to-Cloud SQL private connectivity, TLS at ingress, least-privilege service accounts,
  restricted ingress, and a non-superuser database runtime role without `BYPASSRLS`.
- Prove RLS with a real PostgreSQL integration suite, including direct SQL, writes, transaction
  rollback, pooling, and negative-context cases.
- Add rate limits on authentication, request/body limits, security headers, dependency scanning,
  vulnerability patching, and abuse monitoring.
- Replace the current process-local authentication limiter with production controls that use
  correctly trusted client identity and per-account throttling; the Next.js proxy makes naive source
  IP limits unsuitable for a multi-user deployment.
- Implement email verification and single-use password reset tokens before users rely on password
  accounts for important records. Do not store plaintext or reversible passwords.
- Ensure application, proxy, tracing, and database logs never capture Authorization headers, raw
  Google ID tokens, session tokens, document contents, filenames, or financial payloads.
- Add audit event retention/immutability controls and test audit coverage of all sensitive actions.
- Define web token delivery using a secure BFF cookie and CSRF controls.
- Define Android key/account separation, logout key destruction policy, recovery, backup, and
  restore before storing production personal data.
- Complete key rotation, recovery, access revocation, and key destruction procedures. Current
  envelope encryption is server-side: the API and its KMS identity can decrypt file contents; it is
  not client-side end-to-end encryption. The local master key must be backed up securely or local
  files become unreadable.
- Add malware scanning and a quarantine/review flow before allowing arbitrary documents to be
  downloaded or opened. Current type checks are not malware detection.
- Decide whether document titles and original file names need encryption; these metadata fields are
  currently stored in PostgreSQL as plaintext.
- Configure Cloud SQL backups/PITR and perform restore drills; backups are not a substitute for
  user-level encrypted recovery.

## Data handling

Do not use email addresses, names, document labels, or financial values as log dimensions. Audit
events should use stable actor/workspace IDs, coarse action names, timestamps, and a safe outcome
code. Error responses should not disclose stack traces or database details.
