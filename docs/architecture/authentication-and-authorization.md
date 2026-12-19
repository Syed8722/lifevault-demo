# Authentication and Authorization

## Email and password

`POST /api/auth/password/register` accepts an email, display name, and a 12-128 character password.
Email is trimmed and normalized case-insensitively; a unique database index prevents duplicate
accounts. Passwords are hashed with ASP.NET Core's versioned `PasswordHasher` configured to 220,000
PBKDF2 iterations. Only the encoded hash is persisted; plaintext passwords are never stored or
logged. Registration atomically creates the account, its private workspace, a hashed session token,
and a coarse audit event.

`POST /api/auth/password/login` verifies the stored hash and returns the same generic 401 for a
missing account or wrong password. Unknown users follow a dummy password-hash verification path.
Passwords must be at least 12 characters and no more than 128 characters.

Email verification and password reset are intentionally deferred. Password accounts are marked
unverified; if a user forgets their password, there is no recovery path in this milestone. Do not
store irreplaceable production data in an account until verification and recovery are implemented.

## Optional Google login

The client obtains a Google ID token and posts it to `POST /api/auth/google`. The backend validates
signature, issuer, expiry, and audience using Google's verifier and the configured allowlist of OAuth
client IDs for approved web/Android clients. It requires a verified email and uses the immutable
Google `sub` as the provider identity key.

A Google identity whose normalized email is already owned by a password account is not silently
linked; sign-in fails until an explicit, authenticated account-linking workflow is designed. A Google
ID token is not accepted as a LifeVault API session token.

## Session lifecycle

- Session lifetime: 30 days in this foundation.
- The raw application token is returned once and never persisted or logged by the API.
- Every request checks hash, expiry, and revocation against the database; no long-lived cache delays
  revocation.
- Logout marks only the authenticated session revoked. Later requests fail authentication.
- Auth routes are limited to 20 attempts per minute per observed client address in this initial
  in-process limiter. Behind a shared proxy this is not a suitable production identity/rate-limit
  strategy; use trusted client identity and distributed/per-account throttling.
- No refresh-token rotation, device/session management UI, account deletion, or global revocation
  workflow is implemented yet. Password reset and email verification are also unimplemented.
- Android must store the token using platform-protected storage. A web client must use a server-side
  session/BFF with HttpOnly, Secure, SameSite cookies; do not put bearer tokens in local storage.

## Authorization

The server creates claims only from the looked-up session record. `UserId`, `WorkspaceId`, and
`SessionId` in the session are internal server data. The API never accepts those values to choose an
actor or workspace scope. Route object IDs remain untrusted references; EF owner filters and RLS
must both constrain the lookup, returning 404 for inaccessible objects.

MVP has no role claims, invitations, sharing, or client-selected workspace. Future collaboration
must add server-managed membership/role records and authorize every operation using membership,
with equivalent RLS policy tests.

## Failure behavior

Invalid password credentials and invalid, expired, wrong-audience, or unverified Google identities
receive 401. Duplicate email registration receives 409. Missing or invalid application sessions
receive 401. Cross-workspace resource references receive 404 to avoid confirming another user's
object existence. Database/provider failures are not converted into a successful or empty response.

## Outstanding hardening

Add email verification, password reset with short-lived single-use tokens, stronger distributed
rate-limiting, Google token abuse controls, client-specific web cookie/CSRF handling, session
revocation screens, and end-to-end tests against PostgreSQL and Google's production verifier before
launch.
