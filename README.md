# TrustFind — Smart Lost & Found

TrustFind is a full-stack lost-and-found platform for campuses, offices, hostels
and events. People report what they lost or found, a matching service ranks
candidates by photo and description similarity, and a human moderator verifies
ownership before anything is handed over.

The application is not a prototype: reports, images, claims, evidence,
notifications, recovery records, QR codes, flags and audit entries are all
persisted in MySQL, and every score shown in the UI comes from a real comparison.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 5, React Router 6, Leaflet + OpenStreetMap, Recharts, plain CSS |
| Backend | Node.js, Express 4, mysql2, JWT, bcrypt, Helmet, express-rate-limit, node-cron |
| Database | MySQL 8 (InnoDB, foreign keys, indexes, FULLTEXT search) |
| AI service | Python 3, FastAPI, NumPy, Pillow; optional CLIP / MiniLM |
| Storage | IBM Cloud Object Storage when configured, local filesystem otherwise |
| Tests | node:test, Vitest + Testing Library, pytest, a full HTTP smoke test |

## Folder structure

```
frontend/          React UI (Vite)
backend/           Express API, auth, reports, claims, matching, storage
  src/routes/      one router per resource
  src/services/    matching, storage, notifications, fraud, audit, status
  src/jobs/        scheduled recovery reminders
  src/scripts/     bootstrapDevDb.js, initDb.js, seed.js
  tests/           validation unit tests + e2e-smoke.mjs
ai-service/        FastAPI image/text similarity and Hindi–English parser
database/          schema.sql, seed.sql, migrations/
docs/              API.md, IBM_CLOUD.md, LOCAL_MYSQL.md
docker-compose.yml MySQL 8 for local development
```

## Features

- **Accounts** — register, login, logout, email verification, password reset,
  profile and password changes, privacy toggles, account deletion, `user` /
  `moderator` / `admin` roles.
- **Reports** — lost and found reports with up to six photos, category, colour,
  distinguishing features, private verification notes, date, approximate
  location, unique public ID (`TFL-…` / `TFF-…`), edit, search, filters, sort,
  close and a status timeline.
- **AI matching** — image, category, text, colour, location and date signals are
  combined into a ranked score with a plain-language explanation and a visible
  reminder that similarity is not proof of ownership. Accept or reject matches.
- **Duplicate and fraud detection** — near-duplicate reports are flagged for
  moderators; unusual claim patterns create fraud flags and alert staff in-app.
  Nothing is auto-deleted or auto-banned.
- **Claims** — private distinguishing-feature questions, evidence uploads,
  moderator review (approve, reject, request info, dispute) and a six-step
  recovery workflow ending with a recovery record after both sides confirm the
  handover.
- **Privacy-protecting contact** — in-app message threads and masked contact
  details; no public addresses or live location.
- **Notifications** — in-app with read/unread state, optional email, per-type
  preferences and a daily recovery-reminder job.
- **QR registry** — printable QR labels that open a safe found-item form and
  can be disabled or replaced.
- **Hindi–English assistant** — natural-language descriptions become editable
  field suggestions; nothing is saved without confirmation.
- **Organizations** — multiple workspaces with members, org admins and
  organization-scoped reports.
- **Analytics and admin** — live totals, category breakdown and 30-day trend;
  admin views for users, claims, flags, report status and the audit log.
- **Design** — deep navy / teal / white / light-grey palette, Inter typography,
  card-based layouts, light and dark themes, responsive layouts, visible
  keyboard focus, reduced-motion support, skeletons and empty/error states.

All 28 routes in `frontend/src/App.jsx` were reviewed for the redesign:

- Public: `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`,
  `/verify-email`, `/browse`, `/map`, `/items/:id`, `/qr/scan/:token`,
  `/privacy`, `/help`, `/contact`
- Signed in: `/dashboard`, `/report/lost`, `/report/found`, `/matches`,
  `/claims/:id`, `/claim/:reportId`, `/claim`, `/notifications`, `/messages`,
  `/qr`, `/assistant`, `/analytics`, `/organizations`, `/settings`
- Staff: `/admin` (admin and moderator)

The route-by-route review record is in
[`docs/REDESIGN_CHECKLIST.md`](docs/REDESIGN_CHECKLIST.md).

## Quick start

### Prerequisites

- Node.js 18+ (developed on Node 22/24)
- Python 3.10+ (developed on 3.14)
- MySQL 8 — either Docker or a local server (see `docs/LOCAL_MYSQL.md`)

### 1. Database

**Option A — Docker** (documented, not exercised in this environment):

```bash
docker compose up -d mysql
```

The container creates the `trustfind` database and user and applies
`database/schema.sql` and `database/seed.sql` automatically.

**Option B — existing MySQL server:** follow
[`docs/LOCAL_MYSQL.md`](docs/LOCAL_MYSQL.md). In short, from `backend/`:

```bash
DB_ADMIN_USER=root DB_ADMIN_PASSWORD= DB_HOST=127.0.0.1 DB_PORT=3307 \
  node src/scripts/bootstrapDevDb.js
```

### 2. Environment files

```bash
cp .env.example backend/.env
printf 'VITE_API_URL=http://localhost:5000/api\nVITE_APP_NAME=TrustFind\n' > frontend/.env
```

Generate a real JWT secret for `backend/.env` (never commit it):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Set `DB_PORT=3306` for Docker or `3307` for the isolated local instance.
`backend/.env` is read automatically; no other file is required.

> If `JWT_SECRET` is missing or weak, the API logs a warning and uses a random
> secret for that process only, so every restart signs all users out. Set a
> stable secret if you need sessions to survive an API restart.

### 3. Backend API

```bash
cd backend
npm install
npm run seed     # demo users, reports, organizations, QR codes
npm run dev      # http://localhost:5000/api/health
```

### 4. AI service

```bash
cd ai-service
python -m venv .venv
.venv/Scripts/activate        # Windows; use source .venv/bin/activate elsewhere
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Without this service the API still accepts reports and falls back to local text
and colour scoring for matching. The fallback is documented under
[AI matching](#ai-matching).

Optional heavier models: install `sentence-transformers` and `torch`, then put
`USE_HEAVY_MODELS=true` (plus optional `TEXT_MODEL` / `IMAGE_MODEL`) in
`ai-service/.env`. The service loads that file at startup, and `/health` reports
the backend actually in use.

### 5. Frontend

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
```

### Demo accounts (created by `npm run seed`)

| Email | Password | Role |
| --- | --- | --- |
| admin@trustfind.local | Admin@123 | admin |
| moderator@trustfind.local | Mod@123 | moderator |
| user@trustfind.local | User@123 | user |
| finder@trustfind.local | Finder@123 | user |

## AI matching

`backend/src/services/matching.js` scores every eligible opposite-type report
against the one being refreshed:

| Signal | Default weight | Source |
| --- | --- | --- |
| Image | 0.40 | FastAPI `/compare-images` |
| Category | 0.15 | exact category match |
| Text | 0.20 | FastAPI `/compare-text` blended with local token overlap |
| Colour | 0.10 | normalised colour strings |
| Location | 0.10 | distance between approximate coordinates |
| Date | 0.05 | gap between incident dates |

Weights are configurable with `MATCH_*_WEIGHT`. Pairs scoring at least **0.35**
are stored in `potential_matches`; new pairs notify both reporters and move open
reports to `potential_match` (never backwards from a later stage).

**Local fallback, stated honestly.** The AI service ships with a documented
local implementation: a colour-histogram image vector and Jaccard text overlap
(`ai-service/app/embeddings.py`). `GET /health` reports which backend is actually
loaded (`histogram` / `jaccard` by default, `clip` / `sentence-transformers` when
`USE_HEAVY_MODELS=true` and the optional packages are installed). If the service
is unreachable, image scoring uses a neutral 0.3 and text scoring uses local
token overlap, so matching still works without pretending a model ran.

Duplicate detection uses the same pass: same-type reports from any reporter with
high wording, category and date similarity (≥ 0.72) are written to
`duplicate_flags`. It runs when a report is created, edited or manually
refreshed; there is no periodic full-database re-scan.

## Tests

```bash
# Backend unit tests (validation and scoring helpers)
cd backend && npm test

# Frontend component tests (Vitest + Testing Library)
cd frontend && npm test

# AI service tests
cd ai-service && .venv/Scripts/python -m pytest

# End-to-end HTTP smoke test — requires the API and database to be running
cd backend && node tests/e2e-smoke.mjs
```

Both limiters keep counters in memory and are keyed by client IP. The smoke test
makes a few hundred requests and registers several users, so running it several
times within `RATE_LIMIT_WINDOW_MS` will legitimately get `429` responses.
Restart the API (which clears the counters) or raise `RATE_LIMIT_MAX` /
`AUTH_RATE_LIMIT_MAX` in a local `.env` for a long test session, for example:

```bash
RATE_LIMIT_MAX=5000 AUTH_RATE_LIMIT_MAX=500 npm start
```

The smoke test walks register → email verification → report with photo →
matching → refresh idempotency → claim with private answers → moderator review →
handover → recovery, plus search, map, notifications, messages, organizations,
QR, the Hindi assistant, analytics, admin actions, fraud/duplicate flags,
session revocation, account deletion and authorization guards. It prints one
line per check.

Results observed on **2026-10-23** in this workspace:

| Suite | Result |
| --- | --- |
| Backend unit (`npm test`) | 5 passed |
| Frontend (`vitest run`) | 5 passed |
| AI service (`pytest`) | 11 passed |
| End-to-end (`e2e-smoke.mjs`) | 123 passed, 0 failed |

### UI review and accessibility

Every route was loaded against the live API at 1280 px, 834 px and 510 px in
the final sweep; each page group was also reviewed in light and dark themes. No
horizontal overflow or overlapping controls remained. Loading, empty, error and
toast states were exercised on the routes that use them, and the checklist in
`docs/REDESIGN_CHECKLIST.md` records the per-phase evidence.

Keyboard and assistive checks:

- The skip link appears on focus and moves focus into `main` (`tabIndex={-1}`).
- Confirmation dialogs use `role="dialog"` / `aria-modal`, focus the confirm
  action, loop Tab and Shift+Tab, close on Escape or backdrop click, and restore
  focus to the trigger.
- The profile menu closes on outside click or Escape, and Escape returns focus
  to the trigger. The mobile menu closes on Escape or link activation and also
  returns focus to its toggle.
- Validation moves focus to the first invalid field, including Settings profile,
  password, delete-account and OTP errors.
- Global `:focus-visible` rings and reduced-motion rules remove transitions,
  animations and smooth scrolling when the OS asks for reduced motion.
- User images render through `SafeImage` with alt text; icon-only controls have
  `aria-label`s and status messages use `role="status"` or `role="alert"`.

Limitations: the embedded browser surface reported `visibilityState=hidden`, so
final screenshots were unavailable and focus styling was verified from the
stylesheet instead of visually. OS-level reduced-motion and screen-reader
behaviour were not emulated; Firefox and Safari were not tested.

## Tested vs not tested

**Exercised for real**

- MySQL 8.0.44, schema and seed, through the API and direct queries
- Local filesystem storage and short-lived signed image URLs
- The full claim, review, handover and recovery flow
- Role checks, rate limiting, JWT revocation on logout, account deletion
- Browser pass in Chromium: registration, report form validation, matching
  view, claims, settings, OTP, account deletion, admin dashboard, analytics,
  Leaflet map, dark mode and mobile navigation
- Console email fallback (verification and reset links printed to the API log)

**Not tested here**

- A live IBM Cloud account, COS bucket or Code Engine deployment — no
  credentials were available. `STORAGE_DRIVER=local` was used throughout.
- Real SMTP delivery (everything ran in console mode)
- CLIP / MiniLM heavy models (`USE_HEAVY_MODELS=true` was never enabled)
- The Docker Compose MySQL path
- The browser file picker and drag-and-drop photo selection (the image upload,
  validation and signed-URL pipeline is covered by the end-to-end test)
- Firefox, Safari and screen-reader testing

**Reserved but not implemented**

- Avatar uploads (`users.avatar_key`)
- Automatic enforcement of `users.data_retention_days` (the column exists; the
  account-deletion and privacy tools are the retention controls that work)
- A claim-withdrawal endpoint (`withdrawn` is in the status enum but not exposed)
- QR scan analytics (scans are recorded in `qr_scans` but not charted)
- IBM Log Analysis shipping (`IBM_LOGDNA_INGESTION_KEY` is reserved; the app
  writes structured operational logs to stdout for the platform to collect)

## Configuration

The full list lives in `.env.example`. The important ones:

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Must be ≥ 32 random characters; production refuses to start without it |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | MySQL connection |
| `STORAGE_DRIVER` | `local` (default) or `ibm` |
| `IBM_COS_*` | Object Storage endpoint, key, CRN, bucket, region |
| `SIGNED_URL_TTL_SECONDS` | Lifetime of image tokens (default 300) |
| `SMTP_*` | Real email delivery; when empty, mail is logged to the console |
| `AI_SERVICE_URL` | FastAPI base URL |
| `MATCH_*_WEIGHT` | Matching signal weights |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS` | Global API rate limit |
| `AUTH_RATE_LIMIT_MAX` / `AUTH_RATE_LIMIT_WINDOW_MS` | Tighter limit for auth endpoints |
| `OTP_TTL_MINUTES` | Verification code lifetime (default 10) |

## Security and privacy

- bcrypt password hashing, JWT with a `token_version` counter so logout revokes
  every earlier token, role and ownership checks on every mutating route
- Parameterised SQL everywhere, input validation and magic-byte image checks
- Helmet, CORS allowlist, global and auth-specific rate limits, body-size limits
- Private verification answers and claim evidence are visible only to the
  claimant, the report owner and staff — never on public pages
- Coordinates are rounded to three decimal places (~110 m) before storage and
  display, so the map shows an area rather than a doorstep
- Images are private by default and served through expiring HMAC-signed URLs
  (or COS pre-signed URLs)
- OTP proves control of an inbox or phone, **not ownership of an item**
- Fraud and duplicate flags are advisory; a human decides, and there are no
  automatic bans
- Account deletion anonymises the user and invalidates their tokens
- Sensitive actions (claims, reviews, recovery, admin changes, org changes) are
  written to `audit_logs`

## Documentation

- [`docs/API.md`](docs/API.md) — every endpoint, payload and status value
- [`docs/IBM_CLOUD.md`](docs/IBM_CLOUD.md) — COS bucket setup, hosting options,
  logging, secrets and cost notes
- [`docs/LOCAL_MYSQL.md`](docs/LOCAL_MYSQL.md) — running MySQL 8 without Docker
