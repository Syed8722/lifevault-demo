# LifeVault high-level design

LifeVault keeps one household's money, documents and important dates in a private workspace. This page
summarises how it is put together and why. The
[illustrated version](https://lifevault-demo.syed-yusuff298.workers.dev/architecture) is part of the demo.

## Goals

- One person can only reach their own workspace, even if one layer of the software has a bug.
- A copy of the file storage, by itself, reveals nothing.
- Money adds up exactly. Amounts are whole paise, never decimals that can drift.
- The system stays small enough for one person to run.

Shared accounts are out of scope. Family members are records, not logins.

## System

```mermaid
flowchart LR
    browser[Browser] -->|session cookie| web[Next.js server]
    web -->|session token| api[.NET API]
    api --> db[(PostgreSQL)]
    api --> files[(Encrypted files)]
    api --> keys[Master key]
```

The browser talks only to the Next.js server. That server keeps the session token in a cookie that page scripts
can't read, and passes requests to the API. The API owns every business and access rule.

The API is one modular application, not a set of services. One codebase and one database transaction are easier to
reason about and cheaper to run at this size.

## Keeping households apart

Every request passes these checks in order:

1. **Session.** The API looks up a hash of the token. Expired and signed-out sessions fail immediately.
2. **Identity.** The user and workspace come from that session, never from anything the client sends.
3. **Query filters.** The data layer adds the workspace to every query.
4. **Row-level security.** PostgreSQL checks the workspace again on every read and write.

The last two work independently, so a forgotten filter is not enough to expose someone's records. More detail:
[data isolation](./architecture/data-isolation-strategy.md).

## Protecting documents

Each file is encrypted with its own random key, and that key is protected by a master key. The file and workspace
IDs are bound into the encryption, so an encrypted file can't be swapped into another workspace.

This is encryption on the server, not end to end. The API can decrypt a file to show it to its owner. File names
and titles are not encrypted. More detail: [security](./architecture/security-architecture.md) and
[threat model](./architecture/threat-model.md).

## Main flows

**Paying a bill.** The bill, its expense and its next occurrence are saved in one transaction. The expected amount
and the amount paid are kept apart. If two requests pay the same bill at once, only one succeeds.

**Sharing with family.** The owner chooses records and papers, and the browser builds one PDF protected with
AES-256. The server never receives the password or the PDF.

**Backup and restore.** A backup is one ZIP holding records and, if chosen, files. Restoring needs an empty
account, and checks every record and file before saving anything. The ZIP itself is not encrypted.

**Spreadsheet import.** The person sees the total, unreadable rows and possible duplicates before confirming. The
API then saves every row or none, and the latest import can be undone.

## The public demo

The demo is the same web screens built as static files and served by Cloudflare. It has invented data and no API,
database or accounts. Everything entered stays in the browser tab, and refreshing or closing it clears the data.

## Decisions and trade-offs

| Decision | Why | Cost |
| --- | --- | --- |
| One API, not microservices | Simpler to reason about and cheaper to run | Everything scales and deploys together |
| Sessions stored in the database | Signing out takes effect on the next request | One extra lookup per request |
| Two layers of isolation | One mistake should not expose records | Each new table needs a security policy |
| Encryption on the server | A forgotten password does not lose every document | Users must trust the server |
| Family PDF made in the browser | The server can't leak a password it never receives | Large files need memory on the device |

## What is built

Built and tested: the web app and API, email sign-in and recovery, income, expenses and budgets, reminders and
repeating bills, encrypted documents and receipts, household records, the family PDF, backup, restore and import.

Not done yet: the full app is not hosted anywhere. It is designed for Google Cloud, but that setup is untested, as
are Google sign-in and email through a real provider. The Android app is a prototype. There are no email or push
reminders.

## More documents

- [System architecture](./architecture/system-architecture.md)
- [Backend architecture](./architecture/backend-architecture.md)
- [Database design](./architecture/database-design.md)
- [Authentication and authorization](./architecture/authentication-and-authorization.md)
- [Implementation roadmap](./architecture/implementation-roadmap.md)
