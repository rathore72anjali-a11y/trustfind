# TrustFind API

Base URL (local): `http://localhost:5000/api`

All authenticated calls send `Authorization: Bearer <token>`. Tokens are issued by
`/auth/register` and `/auth/login` and stay valid until they expire **or** the
account logs out (logout bumps `users.token_version`, which invalidates every
token issued earlier).

Errors use a plain JSON body: `{ "error": "Human readable message." }`.
Validation failures return `400`, missing/invalid tokens `401`, insufficient role
`403`, missing records `404`, conflicts `409` and rate limiting `429`.

Roles: `user`, `moderator`, `admin`. Moderators and admins can review claims,
resolve flags, override report status and read the audit log; admins can also
manage users and organizations.

Rate limits: `RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_MS` across the API,
and a tighter `AUTH_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_WINDOW_MS` on login,
registration, password reset and OTP endpoints.

## Health

`GET /health` → storage driver, email mode, whether IBM COS is configured, AI URL.

## Auth

| Method | Path | Body |
| --- | --- | --- |
| POST | `/auth/register` | `{ email, password, fullName, phone?, locale? }` |
| POST | `/auth/login` | `{ email, password }` |
| POST | `/auth/logout` | – (bumps the token version) |
| GET | `/auth/me` | – → `{ user, preferences, otpVerifiedRecently }` |
| PATCH | `/auth/me` | profile fields, `password` + `currentPassword`, `preferences`, `privacyHideEmail`, `privacyHidePhone` |
| DELETE | `/auth/me` | `{ password }` soft-deletes the account and anonymises personal fields |
| POST | `/auth/forgot-password` | `{ email }` |
| POST | `/auth/reset-password` | `{ token, password }` |
| POST | `/auth/verify-email` | `{ token }` |
| POST | `/auth/otp/request` | – sends a 6-digit code |
| POST | `/auth/otp/verify` | `{ code }` |

OTP and email verification prove control of an inbox or phone number. They are
**not** proof of ownership of an item, and the UI says so.

## Reports

- `GET /reports` — query: `type` (`lost|found`), `category`, `status`, `q`,
  `from`, `to`, `orgId`, `mine=1`, `sort` (`newest|oldest|date|status`), `limit`
  (max 100), `offset`.
  Public listings mask reporter names and never include private notes.
- `GET /reports/categories` — the allowed category list.
- `GET /reports/map` — approximate coordinates only (rounded), never a home address.
- `GET /reports/:publicId` — item detail, status history, images. Private
  verification notes are returned only to the reporter, moderators and admins.
- `POST /reports` — `multipart/form-data`; fields: `reportType, title, category,
  description, color, distinguishingFeatures, privateVerificationNotes,
  incidentDate (YYYY-MM-DD), locationName, latitude, longitude, organizationId`,
  plus up to 6 `photos`. Matching runs in the background after the response.
- `PATCH /reports/:publicId` — same fields, owner or moderator/admin.
- `POST /reports/:publicId/close` — `{ recovered: boolean, note }`; the owner
  closes the report, optionally recording recovery.

Report statuses: `reported → potential_match → claim_submitted → under_review →
return_arranged → recovered`, plus `closed`. Transitions are recorded in
`status_history` with the actor and timestamp.

Coordinates are accepted as numbers but stored, returned and mapped rounded to
three decimal places (about 110 m). The API never exposes a doorstep, and the
item page labels the position as approximate. Distance scoring for matching uses
the same coarse values, which is deliberate.

## Matching

- `GET /matches` — ranked candidates, per-signal scores and a plain-language
  explanation. Owners see their own pairs; staff see all.
- `POST /matches/:id/decision` — `{ status: "accepted" | "rejected" }`.
- `POST /matches/refresh/:publicId` — rescores against current candidates and
  returns `{ evaluated, newMatches, updatedMatches }`.

Combined score = weighted image + category + text + colour + location + date,
weights configurable via `MATCH_*_WEIGHT`. The explanation always ends with the
reminder that similarity is not proof of ownership.

Duplicate detection runs on the same pass. Same-type reports from any reporter
that share wording, category and date are written to `duplicate_flags` for a
human moderator; they are never auto-deleted or auto-accused.

## Claims and recovery

- `GET /claims/questions` — the private verification questions.
- `POST /claims` — `multipart/form-data`; `reportId`, `answers` (JSON array of
  `{ question, answer }`; a JSON string is also accepted), `additionalDetails`,
  `matchId`, up to 5 `evidence` files.
- `GET /claims/mine` — claims the caller submitted.
- `GET /claims/:publicId` — the claimant, the report owner and staff can read
  answers and evidence; anybody else gets `403`.
- `POST /claims/:publicId/review` — moderator/admin; `{ status:
  "approved" | "rejected" | "needs_info" | "disputed", notes }`. Approving creates
  the recovery record and moves the report to `return_arranged`.
- `GET /recovery/:reportPublicId` — recovery record and handover confirmations.
- `POST /recovery/:reportPublicId/confirm` — `{ notes? }`; both parties (or staff)
  confirm. When both confirm, the report becomes `recovered` and the two parties
  are notified.
- `POST /recovery/:reportPublicId/dispute` — `{ reason }`; the two parties or
  staff reopen the report as `under_review`.

## Notifications

- `GET /notifications` — list plus unread count.
- `POST /notifications/:id/read`
- `POST /notifications/read-all`

Preferences (`in_app`, `email_matches`, `email_claims`, `email_recovery`) are read
and written through `GET/PATCH /auth/me`. A daily job creates recovery reminders
for handovers that have been waiting more than two days.

## QR registry

- `GET /qr` — the caller's codes.
- `POST /qr` — `{ itemName, itemNotes? }` → id, token and a data-URL QR image.
- `POST /qr/:publicId/disable`
- `POST /qr/:publicId/replace`
- `GET /qr/scan/:token` — privacy-safe scan page. Returns the item label only;
  never the owner's identity, contact details or private hint.

## Privacy-protecting messages

- `POST /messages/threads` — `{ reportId, body }`; opens or reuses a thread.
- `GET /messages/threads`
- `GET /messages/threads/:id` — participants only.
- `POST /messages/threads/:id` — `{ body }`.

Messages never include email addresses or phone numbers.

## Organizations

- `GET /organizations` — list with membership counts and the caller's membership.
- `POST /organizations` — `{ name, slug, orgType, description?, city? }`. The
  creator becomes `org_admin`.
- `POST /organizations/:id/join` — joins as `member`.
- `GET /organizations/:id/members` — members only; emails are hidden from
  ordinary members and whenever the member enabled `privacyHideEmail`.
- `POST /organizations/:id/members/:userPublicId/role` — org admin or site admin;
  `{ orgRole: "member" | "org_admin" }`.

Reports can be scoped with `organizationId`; listings filtered by `orgId` only
return that workspace's reports.

## Analytics

`GET /analytics` — totals (reports, lost, found, recovered, pending, claims,
matches, average recovery hours), category breakdown and a 30-day trend series,
all computed from live database queries, not hard-coded numbers.

## Hindi–English assistant

`POST /assistant/parse` — `{ text }` → suggested `reportType`, `category`,
`color`, `locationName`, `incidentDate`, `language` and `needsReview: true`.
Suggestions are editable and are never saved without the user confirming.

## Admin

All admin endpoints require a moderator or admin token; the audit-log endpoint
and user management require admin. Every mutation writes an `audit_logs` row.

- `GET /admin/users`, `PATCH /admin/users/:publicId` — `{ role?, isActive?, emailVerified? }`
- `GET /admin/claims`
- `GET /admin/flags`
- `POST /admin/flags/:kind/:id` — `kind` is `fraud` or `duplicate`, `{ status }`
- `POST /admin/reports/:publicId/status` — `{ status, note }`
- `GET /admin/audit` — admin only
- `GET /admin/organizations` — admin only

## Files

`GET /files/:token` — short-lived, HMAC-signed access to a stored image. The
token encodes the object key and expiry (`SIGNED_URL_TTL_SECONDS`, default 300).
No public bucket URLs are handed out. With IBM COS configured, the API returns a
COS pre-signed URL instead.

## AI service (port 8001)

- `GET /health` → `{ ok, heavy_requested, heavy_models, image_backend, text_backend }`.
  Reports the model actually loaded (`histogram`/`jaccard` locally, `clip`/
  `sentence-transformers` when heavy models are enabled).
- `POST /compare-images` — `{ images_a: [base64], images_b: [base64] }`
- `POST /compare-text` — `{ text_a, text_b }`
- `POST /parse-report` — `{ text }`
