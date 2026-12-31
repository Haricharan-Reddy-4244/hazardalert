# Code0 (`frigga.code0`) AI Development Experience Log

> **Important integrity notice**: This log records **only genuine activities** executed inside the `frigga.code0` (CodeZero) VS Code extension (`https://marketplace.visualstudio.com/items?itemName=frigga.code0`).  
> **5 of 5** activities are completed with genuine Code0 outputs, independent review notes, bug fixes, and verified test runs (exceeds Frigga Cloud's 3–5 activity requirement).

---

## Activity 1 — Legacy MySQL/JS → React/MERN Migration Comparison
- **Status**: COMPLETED (verified genuine Code0 session)
- **Development Task**: Compare the preserved legacy MySQL + Vanilla JS codebase (`backup/legacy-mysql`) against the migrated MERN implementation (`feat/mern-migration` / `HEAD`) to confirm security, schema, and modularization improvements and spot remaining cleanup items.
- **Prompt Given to Code0**:
  > "Compare the preserved legacy code on branch `backup/legacy-mysql` (using `git show` or `git diff --stat backup/legacy-mysql..HEAD`) against the current MERN structure in `backend/src/` and `frontend/src/`. Summarize the major improvements (security, MongoDB migration, modular React components) and any remaining cleanup items. Do not modify files."
- **Code0's Actual Contribution**: Compared `backup/legacy-mysql` with `HEAD` and summarized improvements across three areas: (1) **Security** (strict CORS allowlist shared by HTTP/Socket.IO, Helmet, NoSQL key sanitizer, `HS256` JWT + DB revalidation, Zod validation, rate limiters, `bcrypt`, magic-byte upload checks, ownership/RBAC), (2) **MongoDB migration** (`User`, `Hazard`, `Vote`, `Notification`, GeoJSON `2dsphere`, embedded `statusHistory`, aggregations, `mongodb-memory-server` tests, graceful shutdown), and (3) **React modularization** (pages, reusable components, Axios API clients, Auth/Socket/Toast contexts, custom hooks, route guards). Also proposed a cleanup checklist (CORS preflight/rate-limit tests, image-only PATCH, object storage, splitting large pages).
- **Files Affected**: Repository-wide read-only diff (`backup/legacy-mysql..HEAD`)
- **Problems Identified**: Valid future enhancements identified by Code0 include moving local `backend/uploads/` to object storage for Render restarts, adding explicit automated rate-limit/CORS-preflight tests, and decomposing larger pages (`ReportHazardPage.jsx`, `HazardDetailsPage.jsx`).
- **Changes Independently Reviewed / Modified**: Fact-checked Code0's cleanup list against the actual repository and caught **three outdated/inaccurate items**: (1) legacy screenshots/`banner.png` were **already removed** in commit `15ae1a1`, (2) orphan-cleanup test **already exists** in `backend/tests/api.test.js` (`b514b64`), and (3) `CitizenDashboardPage.jsx` **already implements** Previous/Next pagination controls.
- **Verification Performed**: Independently verified `git diff --shortstat backup/legacy-mysql..HEAD` (`138 files changed, 19940 insertions(+), 22824 deletions(-)`) and cross-checked `docs/screenshots/`, `backend/tests/api.test.js`, and `CitizenDashboardPage.jsx`.
- **Final Outcome**: Clear migration delta documented; confirmed genuine improvements over the legacy branch and prioritized real remaining items honestly.
- **Lessons Learned**: Diff-based AI reviews are great for high-level checklists, but you must verify every "missing item" against the current commit so you don't redo finished work.

---

## Activity 2 — MongoDB / Mongoose Schema Design & Indexing Review
- **Status**: COMPLETED (verified genuine Code0 session — `52s · 70k tokens · 5 tools`)
- **Development Task**: Review the 4 Mongoose schemas (`User`, `Hazard`, `Vote`, `Notification`) and verify constraints, `2dsphere` coordinate order (`[lng, lat]`), password protection, and query indexes.
- **Prompt Given to Code0**:
  > "Review `backend/src/models/User.js`, `Hazard.js`, `Vote.js`, and `Notification.js`. Check GeoJSON coordinate ordering, unique compound indexes, password exposure risks, and suggest any missing indexes for filtering/sorting by priorityScore and status. Do not modify files."
- **Code0's Actual Contribution**: Read all 4 model files and confirmed (1) `Hazard.js` enforces GeoJSON `[longitude, latitude]` with bounds validation (`[-180,180]`, `[-90,90]`), (2) `Vote.js` has the unique compound index `{ hazard: 1, user: 1 }`, (3) `User.js` hides `password` via `select: false` and `toJSON` deletion, (4) `Hazard.js` has `{ status: 1, priorityScore: -1, createdAt: -1 }` and `Notification.js` has `{ user: 1, isRead: 1, createdAt: -1 }`. Also suggested optional `{ email: 1, role: 1 }` on `User.js` and `{ type: 1, isRead: 1 }` on `Notification.js`.
- **Files Affected**: `backend/src/models/User.js`, `Hazard.js`, `Vote.js`, `Notification.js` (read-only review — no edits applied)
- **Problems Identified**: Confirmed no critical defects in the existing 4 models. During independent review of Code0's output, we spotted two nuances Code0 did not catch: (1) `{ email: 1, role: 1 }` is redundant because `email` already has global `unique: true`, and (2) unfiltered `GET /api/hazards?sort=priority_desc` queries cannot use the leading `status` key of `{ status: 1, priorityScore: -1, createdAt: -1 }`.
- **Changes Independently Reviewed / Modified**: Rejected Code0's redundant `{ email: 1, role: 1 }` suggestion to avoid unnecessary write overhead, and kept `{ type: 1, isRead: 1 }` out because notifications are always scoped by `user` first.
- **Verification Performed**: Cross-checked exact line definitions in all 4 models and confirmed existing suites pass (`npm test` in `backend/`: 21/21 passing).
- **Final Outcome**: Verified that schema constraints, coordinate validation, duplicate-vote protection, and password hiding are sound; learned to critically evaluate AI index suggestions against real query patterns (ESR rule).
- **Lessons Learned**: Always verify AI-suggested database indexes against actual query filters (`status`-filtered vs. unfiltered feeds) instead of adding redundant compound indexes.

---

## Activity 3 — REST API Validation, RBAC Middleware & Refactoring
- **Status**: COMPLETED (verified genuine Code0 session — `3m 1s · 167k tokens · 24 tools`)
- **Development Task**: Audit JWT authentication, role-based authorization, ownership checks, and Express-5-safe validation/sanitization across middleware and controllers.
- **Prompt Given to Code0**:
  > "Audit `backend/src/middleware/auth.js`, `role.js`, `sanitize.js`, `validate.js`, and `backend/src/controllers/hazardController.js`. Verify whether Express 5 read-only `req.query` issues, IDOR vulnerabilities, privilege escalation, or unvalidated updates exist. Do not modify files."
- **Code0's Actual Contribution**: Audited the 5 requested files plus `app.js`, routes, validators, `voteController.js`, `adminController.js`, and `notificationController.js`. Verified that (1) `validate.js` writes query parameters to `req.validatedQuery` (Express-5-safe), (2) `protect` + `authorize('admin')` protect admin routes, (3) `updateHazard` and `deleteHazard` enforce ownership and editable statuses, (4) `submitVote` blocks self-votes and terminal statuses, and (5) Zod validates create/update/list inputs.
- **Files Affected**: `backend/src/middleware/*.js`, `backend/src/controllers/hazardController.js`, `voteController.js`, `adminController.js`, `notificationController.js`, `backend/src/validators/*.js`, `backend/src/app.js` (read-only audit)
- **Problems Identified**: Confirmed no exploitable IDOR, privilege escalation, or Express 5 `req.query` mutation bugs. During **independent review**, we caught an **inaccuracy in Code0's summary**: Code0 stated that `getHazardById` calls `canUserManageHazard()`, which is **false** — `getHazardById` uses `optionalAuth` intentionally so citizens can read and verify public hazard reports; only `updateHazard` and `deleteHazard` enforce `canUserManageHazard()`. Also noted `authController.js` (which hardcodes `role: 'citizen'` on signup) was not read by Code0 during this check.
- **Changes Independently Reviewed / Modified**: Verified `hazardController.js` line-by-line rather than trusting Code0's summary; confirmed `updateHazardSchema` requires at least one body field (so image-only PATCH requires a body field, and `validate.js` safely cleans up orphaned uploads).
- **Verification Performed**: Cross-checked `hazardController.js` and `authController.js` directly; integration tests verify `403` on non-owner edit/delete, `403` on citizen admin access, `role: 'admin'` signup blocked, and `409` on locked edits/deletes/votes (`backend`: 21/21 passing).
- **Final Outcome**: Security architecture confirmed sound, with an AI hallucination caught and documented independently.
- **Lessons Learned**: Even capable AI tools can misstate which functions call a security helper — always verify claims against the actual source lines and automated tests.

---

## Activity 4 — Debugging & Improving the Hazard Priority Scoring Algorithm
- **Status**: COMPLETED (verified genuine Code0 session — `1m 25s · 43k tokens · 3 tools`)
- **Development Task**: Stress-test `priorityService.js` and `vulnerableZones.js` for edge cases, boundary thresholds, clock skew, fairness bias, and provenance transparency.
- **Prompt Given to Code0**:
  > "Inspect `backend/src/services/priorityService.js` and `backend/src/utils/vulnerableZones.js`. Test edge cases (negative votes, NaN coords, future dates, resolved hazards, scores exactly at 34/35/59/60/79/80) and identify any fairness, bias, or transparency issues. Do not modify files."
- **Code0's Actual Contribution**: Read `priorityService.js`, `vulnerableZones.js`, and `geo.js`. Verified defensive handling of negative votes (`toSafeNonNegativeInt`), `NaN` coordinates (`invalid_coordinates`), future dates (`Math.max(0, ...)`), terminal age freeze (`isTerminal`), and `>=` band boundaries. Highlighted three bias/fairness considerations: geographic bias (curated Hyderabad 300m bonus), community voting/account-farming risk (mitigated by clamping to `0–20`), and self-reported severity weight (`40` pts max).
- **Files Affected**: `backend/src/services/priorityService.js`, `backend/src/utils/vulnerableZones.js`, `backend/src/utils/geo.js` (read-only review)
- **Problems Identified**: (1) Real **geographic fairness limitation** — hazards outside the curated Hyderabad reference bounds can reach at most `85/100` (missing the 15-pt vulnerability bonus); (2) **Self-reported severity bias** — unverified `critical` reports start at `40` pts before community confirmation.
- **Changes Independently Reviewed / Modified**: Caught two imprecise claims in Code0's response: (a) Code0 said it "tested" edge cases, though it only used 3 read tools without running Vitest — actual runtime execution was performed separately in `backend/tests/priorityService.test.js`; (b) Code0 wrote "no scoring for resolved hazards", whereas resolved hazards actually only set `agePoints = 0` while preserving severity, verification, and vulnerability scores (for example, the seeded resolved LB Nagar grate scores `60`).
- **Verification Performed**: Executed `cd backend && npm test` (`tests/priorityService.test.js`: 7/7 passing against real assertions for boundaries, negative counts, `NaN` coords, future skew, caps, and terminal age freeze).
- **Final Outcome**: Algorithm edge cases verified dynamically and geographic/severity trade-offs documented honestly.
- **Lessons Learned**: Always distinguish static AI code reading from real test execution, and double-check nuance around terminal-state scoring semantics.

---

## Activity 5 — Automated Testing & Bug Fixing
- **Status**: COMPLETED (verified genuine Code0 session + real bug fix & new tests added)
- **Development Task**: Review test coverage across backend API suites and React component/guard tests, identify critical untested edge cases, implement targeted high-value tests, and fix any bugs discovered.
- **Prompt Given to Code0**:
  > "Review `backend/tests/api.test.js`, `frontend/src/tests/components.test.jsx`, and `frontend/src/tests/guards_and_views.test.jsx`. List critical untested edge cases (e.g., CORS preflight rejection, image-only PATCH, rate limiting, pagination bounds, and error banner retry) and suggest specific test cases. Do not modify files."
- **Code0's Actual Contribution**: Identified gaps across CORS preflight, rate limiters (skipped in test mode), pagination bounds (`0`, `-1`, `1001`, `1.5`, out-of-range), image-only PATCH, concurrent duplicate votes, `>1 MB` JSON `413` responses, deleted-user JWT invalidation, `LandingPage` error fallback, `ProtectedRoute` loading state, `ErrorBanner` retry, and `vi.clearAllMocks()` hygiene.
- **Files Affected**: `backend/src/middleware/errorHandler.js`, `backend/tests/api.test.js`, `frontend/src/tests/components.test.jsx`, `frontend/src/tests/guards_and_views.test.jsx`
- **Problems Identified**: While implementing Code0's `>1 MB` payload test, we caught a **real bug** in `backend/src/middleware/errorHandler.js`: it read only `err.statusCode`, whereas Express 5's `body-parser` sets `err.status = 413` — causing oversized JSON payloads to fall back to `500` instead of `413 PAYLOAD_TOO_LARGE`. Also flagged two overlapping items Code0 repeated that were already tested (`POST -> PUT -> DELETE -> re-POST` vote cycle and orphan cleanup on validation failure).
- **Changes Independently Reviewed / Modified**: Fixed `errorHandler.js` (`err.statusCode || err.status || 500` + `PAYLOAD_TOO_LARGE` code). Added targeted tests for pagination bounds, out-of-range page, CORS preflight, partial coordinates on `PATCH`, concurrent duplicate votes (`[201, 409]` + 1 DB record), `413` payload limit, deleted-user JWT invalidation, `vi.clearAllMocks()`, `LandingPage` offline fallback, `ProtectedRoute` loading state, and `ErrorBanner` retry button. Left rate-limiter integration tests & image-only `PATCH` as documented follow-ups to keep scope clean.
- **Verification Performed**:
  - `cd backend && npm run lint && npm test` → `0` lint errors, **3/3 files, 22/22 tests passed** (`20.21s`).
  - `cd frontend && npm test && npm run build` → **2/2 files, 12/12 tests passed** (`21.76s`), production build passed (`14.22s`, zero chunk warnings).
- **Final Outcome**: **34/34 total automated tests passing** and a real `500 → 413` error-handling bug fixed directly because of the Code0 review.
- **Lessons Learned**: Treating AI gap lists as prompts for selective, high-impact tests can uncover real runtime bugs (like Express's `err.status` vs. `err.statusCode`) that happy-path checks miss.

---

> **Post-log engineering update (no extra Code0 sessions claimed):** The follow-up items noted above were subsequently completed in commits `ea3bed5` (rate-limiter unit tests + image-only `PATCH` + page modularization), `d9a4a1e` (0/1 Knapsack DP dispatch optimizer + corridor route-safety checker), and `407b465` (closed-loop post-repair citizen verification). Current verified totals are **33/33 backend tests + 16/16 frontend tests (49/49 passing)** — the `34/34` count in Activity 5 remains preserved accurately as the state when Activity 5 was executed.
