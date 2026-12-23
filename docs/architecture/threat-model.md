# Threat Model

## Assets and trust boundaries

Assets include Google identities, LifeVault session tokens, user profiles, private workspaces,
financial records, document contents and metadata, database credentials, encryption keys, and audit
records. The main boundaries are client-to-API HTTPS, API-to-PostgreSQL, API-to-local/GCS blob
storage, Cloud KMS, Google token validation, and Cloud Run/Cloud SQL operations.

## Threats and controls

| Threat | Impact | Current controls | Remaining work |
|---|---|---|---|
| Password database leak | Offline password cracking and account takeover | ASP.NET Core PBKDF2 password hashes with unique salts; no plaintext password storage | Monitor/upgrade hash work factor, breach response, independent credential-stuffing controls |
| Password guessing or account enumeration | Account takeover or privacy leak | Generic login errors, dummy-hash path for unknown users, 20/minute process-local auth limiter | Distributed per-account throttling, trusted client-IP handling behind proxies, generic/verified registration behavior |
| Client forges user/workspace ID | Cross-user disclosure or mutation | Actor comes from live session; no user selector; EF owner filters; RLS context from claims | Coverage of all future endpoints |
| IDOR with guessed workspace UUID | Another user's data exposed | Lookup uses owner filter/RLS and returns 404 | Add tests for every resource family and write verbs |
| Forged/replayed Google ID token | Account takeover | Google signature/audience/expiry validation; verified email and subject key | Live OAuth integration, rate limiting, monitoring, token abuse limits |
| Stolen LifeVault bearer token | Account access until expiry/revocation | Random 32-byte token, only hash stored, 30-day expiry, DB revocation checked each request | Secure client storage, rotation/device list, short configurable TTL, anomaly response |
| RLS context leaks through pooled connection | Cross-tenant query | `set_config(..., true)` within a transaction; middleware owns transaction | Direct SQL tests check that context ends with its transaction; repeat against Cloud SQL |
| App bug omits ownership predicate | Data disclosure | EF global filters plus RLS | Confirm every query/table is covered; restricted runtime DB role |
| Attacker guesses another user's document ID | Private file disclosure or deletion | Workspace query filter, PostgreSQL RLS, and workspace/document-bound AEAD; cross-user list/download/delete tests | Repeat the PostgreSQL tests against the deployed database |
| Storage bucket or local blob files are copied | Document contents disclosed | Per-document AES-256-GCM DEK; DEK wrapped locally or by Cloud KMS; GCS objects contain ciphertext | Test KMS/IAM deployment, key recovery/rotation, and backup restore |
| Malicious file uploaded to vault | Malware execution when user opens/downloads it | 10 MiB size cap, PDF/PNG/JPEG allowlist, file signature check, opaque blob storage | Malware scanning/quarantine and user warnings are not implemented |
| Document metadata leak | Titles/file names reveal sensitive information | Metadata isolated by workspace filters/RLS; no file content or filename in audit events | Titles/file names remain plaintext in PostgreSQL; decide on metadata encryption |
| Missed document expiry | User fails to renew a time-limited document | In-app reminders use a fixed 30-day default and optional per-document overrides | No email, push, or background delivery; users must open LifeVault to see reminders |
| SQL injection or compromised API | Broad data access | Parameterized EF queries and least-privilege DB role planned | RLS cannot protect a trusted API that can set arbitrary context; penetration tests |
| Credential/config leakage | Database or OAuth compromise | No secrets in committed appsettings; required environment configuration | Secret Manager integration, rotation, CI scanning, prevent env dumps |
| Sensitive data in logs/traces | Privacy breach | Audit records contain coarse actions only; no request logging configured | Verify deployed proxy/APM settings and redact exceptions |
| Local device loss or account switch | Permanent loss or another user's local data visible | SQLCipher and Keystore wrapping foundations; Android auto-backup disabled | Per-account DB/key namespace, recovery phrase, encrypted backup/restore tests |
| Malicious/compromised dependency | API or data compromise | NuGet audit warnings treated as build errors | SBOM, continuous dependency updates, image scans, pinned release process |
| Database loss/ransomware | Data loss | Users can export everything and restore it into an empty account | Cloud SQL backups/PITR, least privilege, restore exercise |
| Exported backup is copied | Financial records and documents disclosed | The download page warns that the ZIP is not encrypted | Optional password-protected backups |
| Crafted backup or CSV | Resource exhaustion, invalid records, or spreadsheet formulas | Size and row limits, full validation before saving, SHA-256 checks, formula-safe CSV export | Malware scanning; hashes detect damage, not deliberate tampering |

## Abuse cases required in tests

- User A requests User B's workspace UUID through a route and gets no data.
- User A substitutes User B's user ID in any future route/body/query field and still acts only as A.
- A session token for A is revoked; the next request fails without cache delay.
- Missing, expired, wrong-audience, malformed, and unverified Google identity tokens fail closed.
- A request without tenant context sees no protected rows and cannot write them.
- Context is reset after rollback and after a pooled connection is reused by another user.
- Session issuance and workspace creation are atomic under concurrent first login.

## Current evidence

API tests cover cross-user access, document encryption, invalid files, session revocation, receipts,
settling bills, backup and restore, and import. The main scenarios also run on PostgreSQL with a
restricted role, alongside direct SQL isolation checks. Nothing here exercises Google's real token
verification, Google Cloud storage and keys, or a deployed environment.
