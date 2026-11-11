# TrustFind UI/UX redesign checklist

The redesign is delivered in phases. A route is complete only after its layout,
real-data states, responsive behaviour, keyboard access, and error/empty states
have been checked in the running application.

**Legend:** `[ ]` pending · `[~]` in progress · `[x]` complete

## Phase 1 — Foundation (shared shell)

- [x] Design tokens: deep navy, teal, white, light grey, Inter typography
- [x] Shared components: logo, badges, page header, breadcrumbs, empty state, skeleton, spinner, avatar, field, safe image
- [x] Toast notifications and accessible confirmation dialog
- [x] TrustFind logo, favicon, loading states
- [x] Navbar: active indicators, responsive mobile menu, profile menu, notification count, theme toggle
- [x] Footer: project information, trust/safety, account and policy links
- [x] Build and test Phase 1 (build passes; Vitest 5/5)

## Phase 2 — Public routes

- [x] `/` Home
- [x] `/browse` Browse
- [x] `/map` Map
- [x] `/items/:id` Item details
- [x] `/login` Sign in
- [x] `/register` Create account
- [x] `/forgot-password` Forgot password
- [x] `/reset-password` Reset password
- [x] `/verify-email` Verify email
- [x] `/help` Help and `/contact` Contact
- [x] `/privacy` Privacy and terms
- [x] `/qr/scan/:token` Public QR scan page

Phase 2 notes:

- Reviewed signed in and signed out, dark and light themes, at mobile (495–510 px), tablet (768 px) and desktop (1280 px).
- Browse search, status filter, empty state, retry state, and load-more pagination verified against the live API.
- Item details hides recovery records from non-parties; only the two recovery parties and moderators receive `hasRecovery`.
- `/contact` opens the Help page scrolled to the contact section.
- Console checked on every Phase 2 route; only React Router v6 future-flag warnings remain.

## Phase 3 — Member routes

- [x] `/dashboard` Dashboard
- [x] `/report/lost` Report lost item
- [x] `/report/found` Report found item
- [x] `/matches` AI match results
- [x] `/claims/:id` Claim detail
- [x] `/claim/:reportId` New claim from a report
- [x] `/claim` Claim landing/entry
- [x] `/notifications` Notifications
- [x] `/messages` Private messages
- [x] `/qr` QR registry
- [x] `/assistant` Hindi–English assistant

Phase 3 notes:

- Reviewed signed in as the demo member with live API data at mobile (510 px), tablet (834 px) and desktop (1280 px), light and dark themes. No horizontal overflow on any route after the `/claim` aside `min-width` fix.
- `/matches` filters (all/pending/accepted/rejected) and re-run matching verified; `/claims/:id` reviewed for an existing `needs_info` claim. New claims were not created during the review, so claim submission and evidence upload were not exercised end to end.
- Notifications: mark one read and mark all read update counts and the navbar bell immediately; empty, unread-empty and error states verified.
- Messages: real thread read and send, mobile master/detail with back navigation, desktop two-column and tablet thread strip verified. Only the signed-in user's threads are listed.
- QR: create, one-time preview, download, print, copy link, replace and disable with confirmations; the public scan page hides private notes and owner identity; invalid/disabled labels show a safe unavailable state.
- Assistant: Hindi example, local-rules fallback disclosed honestly when the AI service is unavailable, and "Use these fields" pre-fills `/report/lost`.
- Report forms: validation, focused errors, assistant prefill and layout verified. Photo selection/preview and upload were not exercised.
- Console checked on every Phase 3 route; only React Router v6 future-flag warnings remain.

## Phase 4 — Account and workspace

- [x] `/settings` Profile, privacy, security, notifications, account deletion
- [x] `/organizations` Organization workspaces
- [x] `/analytics` Analytics
- [x] `/admin` Admin and moderator dashboard

Phase 4 notes:

- Reviewed signed in as admin and moderator at desktop (1280 px), tablet (834 px) and mobile (510 px), light and dark. No horizontal overflow: the admin KPI grid steps 4 → 2 → 1 columns, the section nav wraps without clipping at ≤960 px, and tables become labelled cards at ≤760 px.
- `/admin` exercised against live data: 11 claims with open/closed filters and show-more, 100 duplicate flags (dismiss and reopen), the empty fraud-signal state, status-override validation and a confirmed workflow correction, user search plus role/verification/enable-disable changes with confirmation dialogs, the organization list, and the 200-entry audit log.
- Moderator view is limited to Overview, Claims, Duplicate flags, Fraud signals and Status override. `/admin/users`, `/admin/organizations` and `/admin/audit` return 403 and their sections stay hidden. Admin-only APIs also rejected the moderator token.
- Temporary QA records were cleaned up through supported paths: the test account was soft-deleted via `DELETE /auth/me` and no longer appears in the user list, and the test report was closed with an audit note.
- `user.login` audit attribution now uses the account that actually authenticated rather than a stale token context; verified after restarting the API (actor `admin@trustfind.local`). Backend tests pass 5/5; production build passes after the final Admin edits.
- Settings, Organizations and Analytics passed their Phase 4 live-data review (responsive layout, section navigation and non-destructive actions). Password change, OTP delivery and account deletion were deferred to the disposable-account lifecycle test in Phase 5.
- Console on the reviewed routes only shows Vite development messages and React Router v6 future-flag warnings. Screenshot capture reported the in-app browser surface hidden during the final Admin pass, so tablet/mobile theme and layout checks used live DOM geometry (computed columns, display modes, widths and overflow) instead of screenshots; the earlier dark desktop review was visual.

## Phase 5 — Delivery review

- [x] Every route reviewed in the browser with real backend data
- [x] Auth states: signed out, signed in, moderator/admin
- [x] Desktop, tablet, mobile widths without overflow or overlap
- [x] Keyboard navigation, visible focus, reduced motion, alt text, labels
- [x] Frontend tests and production build pass
- [x] Backend, AI, and end-to-end tests pass
- [x] Documentation updated with run and configuration notes

Phase 5 notes:

- Final sweep loaded all 28 routes in `App.jsx` with live API data as a signed-out visitor, a member, and staff (moderator and admin) at 1280, 834 and 510 px. The last layout defects (Dashboard intrinsic-width overflow at 510 px, heading order on Browse and Notifications) were fixed and rechecked. Light/dark behaviour was reviewed across the page groups. No route reported horizontal overflow, missing control labels or missing image alt text in the final pass.
- Auth lifecycle completed on disposable QA accounts: register → verify email from the console-mode link → forgot/reset password (including the 429 message) → wrong-password error → sign in with the new password and return to the originally requested page → OTP request/verify. Deleted accounts cannot sign in afterwards.
- Settings: profile, privacy and notification saves were verified against `GET /auth/me`, and a wrong current password is shown inline. Validation now focuses the first invalid profile, password, delete-password or OTP field. The delete dialog opened with focus on the confirm button, trapped Tab/Shift+Tab, closed on Escape/cancel with focus restored, and completed deletion with a toast and redirect to `/login`. Deletion now signs out locally instead of calling `/auth/logout` with the already-revoked token.
- Keyboard and shell: the theme toggle updates `data-theme` and `tf_theme`, changes the document colours, and relabels itself; the skip link moves focus to `main` (`tabIndex={-1}`); the profile menu closes on outside click or Escape and returns focus; the mobile menu opens at 495 px, exposes 10 links, closes on Escape or link activation, returns focus to the toggle, and does not overflow. Dialogs are focus-trapped. `:focus-visible` rings and reduced-motion rules are present in `styles.css`.
- QA cleanup: the accounts created in Phase 4 and Phase 5 were soft-deleted through the product's own deletion flow; no demo account was deleted.
- Final console/network: the last interactions returned successful 200/201 responses; the only error was one expected 401 from an in-flight notification poll sent with the just-revoked token after account deletion. Earlier deliberate 401/400/404/429 entries were test cases (signed-out guards, invalid QR, wrong password, rate-limit exercise); the temporary HMR 500 from an unclosed fragment was fixed and reloaded cleanly.
- Tests: frontend 5/5, backend 5/5, AI 11/11, end-to-end 123/123. Production build: 103.29 kB CSS and 435.63 kB main JS (23.02 / 120.48 kB gzip).
- Limitations: the embedded browser surface reported `visibilityState=hidden`, so screenshots and runtime `:focus-visible` / reduced-motion emulation were unavailable; those were verified from CSS and DOM state instead. Screen readers, Firefox and Safari were not tested. The final browser pass did not use the OS file picker for photo upload; the image pipeline was covered by the end-to-end test. IBM COS and SMTP were not configured (local storage and console email were used).
- Run notes: set a stable `JWT_SECRET` to keep sessions across API restarts, and raise `RATE_LIMIT_MAX` / `AUTH_RATE_LIMIT_MAX` for repeated end-to-end runs. Backend changes need an API restart because `npm start` does not watch files; see README for commands.

### Redesign files

New:

- `frontend/src/components/Logo.jsx`, `Toast.jsx`, `ConfirmDialog.jsx`, `ui.jsx`
- `frontend/public/favicon.svg`, `frontend/public/images/hero-lost-found.webp`, `frontend/public/images/auth-secure-claims.webp`
- `docs/REDESIGN_CHECKLIST.md`

Rewritten:

- `frontend/src/styles.css` (tokens, light/dark themes, components, responsive and reduced-motion rules)
- `frontend/src/components/Layout.jsx`, `frontend/index.html`
- `frontend/src/pages/` — Home, AuthPages, Dashboard, ReportForm, Browse, ItemDetails, Matches, Claim, Notifications, Messages, QrPages, Assistant, Organizations, Admin, Analytics, Settings, Help, Privacy, MapView
- `frontend/src/pages/*.test.jsx` (updated with the redesigned markup)

Modified:

- `frontend/src/AuthContext.jsx` — local-only sign-out option used after account deletion
- `backend/src/routes/auth.js` — `user.login` audit entries now name the account that authenticated
- `README.md` — complete route list, UI/accessibility review and run notes

No API shapes, database schema or AI-service behaviour changed for the redesign.
