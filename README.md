# HazardAlert — Smart Road Hazard Prioritization System (MERN)

[![CI — HazardAlert Tests & Build](https://github.com/Haricharan-Reddy-4244/hazardalert/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Haricharan-Reddy-4244/hazardalert/actions/workflows/ci.yml)

**HazardAlert** is a full-stack civic road-safety web application built on the **MERN stack** (MongoDB, Express.js, React.js, Node.js). Citizens can report road hazards with map coordinates and supporting photos, verify each other's reports without duplicate voting, and help administrators prioritize repairs using a transparent, explainable `0–100` scoring engine.

> **Branch note**: This v2.0 MERN implementation is live on `main` (and mirrored on `feat/mern-migration`). The legacy MySQL + Vanilla JS implementation is preserved on `backup/legacy-mysql` for comparison.

---

## Problem Statement

Urban roads frequently suffer from potholes, open manholes, waterlogging, fallen trees, and road damage. Informal reporting channels suffer from:
- Scattered complaints with no structured coordinates or lifecycle tracking
- No duplicate prevention or community verification against false reports
- No transparent ranking system to help maintenance teams fix critical hazards first
- Limited accountability once a complaint is submitted

## Proposed Solution

HazardAlert replaces ad-hoc reporting with a role-protected MERN workflow:
1. **Structured Citizen Intake** — 8 practical categories, severity selection, OpenStreetMap click-to-pin coordinates, nearby duplicate warning (`2dsphere`), and magic-byte-validated image upload.
2. **Community Verification** — Authenticated `confirm` / `dispute` voting enforced with a MongoDB unique compound index (`{ hazard, user }`). Self-voting is blocked server-side.
3. **Explainable Priority Engine** — Deterministic, unit-tested `0–100` score broken down into severity, community verification, hazard age, and curated Hyderabad location vulnerability.
4. **Admin Triage & Audit Trail** — Validated state transitions (`reported → pending_verification → verified → in_progress → resolved`, plus `disputed` / `rejected`), timestamped status history, notifications, and live MongoDB charts.
5. **Real-Time Proximity Alerts** — Socket.IO 3×3 grid-zone rooms (`~1.1 km` cells) broadcast newly reported hazards to nearby connected clients.
6. **0/1 Knapsack DP Crew Dispatch Optimizer** — Exact Dynamic Programming (`O(n × capacity)`) inside the Admin Console selects the optimal repair batch for a daily crew budget (`1–12` units) and proves its gain live against **FIFO** and **Greedy** baselines.
7. **Commute Corridor Route-Safety Checker** — Citizens pick **A → B** on the Leaflet map; local equirectangular point-to-segment geometry detects active hazards within `350m` and grades the corridor **`A–F` (`0–100`)**.
8. **Closed-Loop Post-Repair Citizen Verification** — Prevents "paper closures." After a hazard is marked `resolved`, citizens (including the original reporter) can verify it as `confirmed_fixed` or `still_broken` (`POST /api/hazards/:id/repair-check`, scoped per `resolutionRound`). If **`2+`** citizens report `still_broken` and outnumber `confirmed_fixed`, the backend automatically reopens the hazard to `pending_verification`, resumes age scoring, logs `statusHistory`, emits Socket.IO `hazard:updated`, and notifies the reporter + all admins.

---

## Key Features

### Authentication & Authorization
- Citizen registration and login with `bcrypt` password hashing (10 salt rounds)
- Signed JWT authentication (`HS256`) with explicit expiry and invalid-token handling
- Public registration strictly assigns `role: "citizen"` (privilege escalation blocked)
- Protected frontend routes (`ProtectedRoute`, `AdminRoute`) and backend middleware (`protect`, `authorize`)

### Citizen Workflows
- Interactive OpenStreetMap explorer with color-coded priority pins, filters, and **A → B Corridor Route-Safety Checker** (`350m` point-to-segment hazard scan, grade `A–F`)
- Hazard reporting form with GPS/map picker, 250m duplicate-proximity check, and optional photo upload (JPEG/PNG/WebP, max 5 MB)
- Search, filter (category, severity, status, priority band), sort, and paginate community reports or personal **My Reports**
- Edit and delete own eligible reports (ownership validated on backend)
- Community confirm/dispute voting with vote change/withdraw and anti-manipulation rules
- **Closed-loop post-repair verification** on resolved reports (`Confirm Fixed` / `Still Broken — Reopen`) with automatic reopening when `2+` citizens report `still_broken` outnumbering `confirmed_fixed`
- In-app notifications when your report status changes

### Administrator Workflows
- Protected command dashboard with real MongoDB aggregation KPIs and Recharts visualizations
- Priority-ranked triage queue with search/status filtering and quick action buttons
- **0/1 Knapsack DP Dispatch Optimizer** (`GET /api/admin/dispatch-plan`) selecting the highest-impact repair batch within daily crew capacity (compared live vs. FIFO & Greedy baselines)
- Backend-validated lifecycle state transitions (rejection requires a reason)
- Timestamped resolution & status audit history on every hazard
- User directory exposing safe fields only (password hashes never returned)

### Supported Categories
`Pothole` · `Waterlogging` · `Open Manhole` · `Road Damage` · `Fallen Tree` · `Accident` · `Road Obstruction` · `Other`

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, Tailwind CSS 3, React Router 6, Axios, React Leaflet + OpenStreetMap, Recharts, Lucide React, Socket.IO Client |
| **Backend** | Node.js (≥18), Express 5, Mongoose 8, Socket.IO 4, JWT (`jsonwebtoken`), `bcrypt`, `zod`, `multer`, `helmet`, `cors`, `express-rate-limit`, `morgan`, Swagger UI |
| **Database** | MongoDB (Atlas M0 or local MongoDB Community) |
| **Testing & Quality** | Vitest, Supertest, `mongodb-memory-server`, React Testing Library, ESLint 9 |
| **CI / Deployment Config** | GitHub Actions (`.github/workflows/ci.yml`), Render (`render.yaml`), Vercel (`frontend/vercel.json`) |

---

## Application Architecture

```mermaid
flowchart LR
  subgraph Client["React + Vite Frontend"]
    UI["Pages & Components\nTailwind • React Leaflet • Recharts"]
    AX["Axios Client (JWT)"]
    SIO_C["Socket.IO Client"]
  end

  subgraph Server["Node.js + Express 5 Backend"]
    MW["Helmet • CORS • Rate Limit • Sanitizer\nJWT Auth • RBAC • Zod • Multer"]
    CTRL["Controllers\nAuth • Hazard • Vote • RepairCheck • Admin • Notification"]
    SVC["Services\nPriority Engine • 0/1 Knapsack DP • Lifecycle & Reopen • Socket 3x3"]
  end

  subgraph DB["MongoDB"]
    C[("users • hazards • votes • repairchecks • notifications")]
  end

  UI --> AX --> MW --> CTRL --> SVC --> C
  UI <--> SIO_C <--> SVC
```

See [docs/architecture.md](docs/architecture.md) for the database index strategy and full lifecycle state diagram.

---

## Project Folder Structure

```text
hazardalert/
├── backend/
│   ├── src/
│   │   ├── config/          # env.js, db.js, cors.js, swagger.js
│   │   ├── models/          # User.js, Hazard.js, Vote.js, RepairCheck.js, Notification.js
│   │   ├── controllers/     # auth, hazard, vote, repairCheck, admin, notification
│   │   ├── routes/          # authRoutes, hazardRoutes, adminRoutes, notificationRoutes
│   │   ├── middleware/      # auth, role, validate, sanitize, upload, rateLimiter, errorHandler
│   │   ├── services/        # priorityService, dispatchService, lifecycleService, socketService
│   │   ├── validators/      # authValidator, hazardValidator, voteValidator
│   │   ├── utils/           # ApiError, asyncHandler, constants, geo, vulnerableZones
│   │   ├── seeds/           # seed.js (idempotent demo data), devDb.js (local persistent MongoDB)
│   │   ├── app.js           # Express app exported for Supertest
│   │   └── server.js        # HTTP server + MongoDB connect + Socket.IO + graceful shutdown
│   ├── tests/               # Unit + Supertest/MongoDB integration suites
│   ├── uploads/             # Validated uploaded images (gitignored)
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/             # axiosClient + resource API clients
│   │   ├── components/      # ui, layout, guards, hazards, admin, map, charts
│   │   ├── context/         # AuthContext, SocketContext, ToastContext
│   │   ├── hooks/           # useHazards, useDebounce
│   │   ├── pages/           # Landing, Login, Register, MapExplorer, Dashboard, Report, Details, Admin, NotFound
│   │   ├── routes/          # AppRoutes.jsx
│   │   ├── styles/          # index.css (Tailwind)
│   │   ├── utils/           # constants, formatters, priority styles
│   │   └── tests/           # Vitest + React Testing Library tests
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
├── docs/
│   ├── architecture.md
│   ├── prioritization.md
│   ├── deployment.md
│   ├── code0-log.md
│   └── postman_collection.json
├── .github/workflows/ci.yml
├── render.yaml
└── README.md
```

---

## Database Schema Overview

- **`users`**: `name`, `email` (unique lowercase index), `password` (bcrypt hash, `select: false`), `role` (`citizen` | `admin`), `phone`, `civicPoints`.
- **`hazards`**: `title`, `description`, `category`, `severity`, `status`, GeoJSON `location` (`2dsphere` index, `[lng, lat]`), `address`, `imageUrl`, `reportedBy`, `confirmCount`, `disputeCount`, `priorityScore` (indexed both unfiltered `{ priorityScore: -1, createdAt: -1 }` and filtered `{ status: 1, priorityScore: -1, createdAt: -1 }`), `priorityBand`, `priorityBreakdown`, `statusHistory[]`, `resolvedAt`, `resolutionRound`, `repairConfirmedCount`, `repairBrokenCount`, `reopenCount`.
- **`votes`**: `hazard`, `user`, `voteType` (`confirm` | `dispute`), `note`. **Unique compound index `{ hazard: 1, user: 1 }`** guarantees one vote per user per hazard even under concurrent requests.
- **`repairchecks`**: `hazard`, `user`, `resolutionRound`, `verdict` (`confirmed_fixed` | `still_broken`), `note`. **Unique compound index `{ hazard: 1, user: 1, resolutionRound: 1 }`** prevents duplicate post-repair checks within the same repair cycle while isolating old round-1 votes from new round-2 fixes.
- **`notifications`**: `user`, `hazard`, `type`, `message`, `isRead`. Compound index `{ user: 1, isRead: 1, createdAt: -1 }`.

---

## Hazard Prioritization Methodology

Scores range from `0–100` (`Critical: 80–100`, `High: 60–79`, `Medium: 35–59`, `Low: 0–34`):
- **Reported Severity (`0–40`)**: `critical = 40`, `high = 30`, `medium = 18`, `low = 8`
- **Community Verification (`0–25`)**: `clamp(confirm * 5 - dispute * 4, 0, 20)` + `5` bonus when `verified` or `in_progress`
- **Hazard Age (`0–20`)**: `min(20, floor(ageDays) * 2)` for active hazards (`0` once `resolved`/`rejected`)
- **Location Vulnerability (`0–15`)**: `+15` if within `300m` of a school/hospital in the **curated static Hyderabad reference subset** (honestly labeled `isLiveVerified: false`; outside Hyderabad returns `not_covered`)

Full formula, boundary rules, and worked examples: [docs/prioritization.md](docs/prioritization.md).

---

## API Documentation

- **Interactive Swagger UI**: `http://localhost:5000/api/docs` (when backend is running)
- **Postman Collection**: Import [docs/postman_collection.json](docs/postman_collection.json)
- **Key Routes**:
  - System: `GET /api/health`, `GET /api/meta`
  - Auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
  - Hazards: `GET /api/hazards`, `GET /api/hazards/map`, `GET /api/hazards/nearby`, `GET /api/hazards/corridor-safety`, `GET /api/hazards/stats/public`, `GET /api/hazards/:id`, `POST /api/hazards`, `PATCH /api/hazards/:id`, `DELETE /api/hazards/:id`
  - Voting: `GET /api/hazards/:id/votes`, `POST /api/hazards/:id/vote`, `PUT /api/hazards/:id/vote`, `DELETE /api/hazards/:id/vote`
  - Post-Repair Verification: `GET /api/hazards/:id/repair-checks`, `POST /api/hazards/:id/repair-check`
  - Admin (`role: admin`): `GET /api/admin/dashboard`, `GET /api/admin/dispatch-plan?crewUnits=5`, `PATCH /api/admin/hazards/:id/status`, `GET /api/admin/users`
  - Notifications: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`

---

## Local Setup & Installation

### Prerequisites
- Node.js `>= 18`
- MongoDB Atlas M0 free cluster **or** local MongoDB Community Server

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env with your MONGODB_URI and a long random JWT_SECRET

# Optional: if you don't have local mongod or Atlas yet, run a real local persistent MongoDB 7.0:
npm run dev:db

# In another terminal, seed demo accounts & 14 realistic Hyderabad hazards (idempotent):
npm run seed
npm run dev           # Starts API + Socket.IO on http://localhost:5000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev           # Starts Vite dev server on http://localhost:5173
```

### 3. Quick One-Click Launch (Windows)
After creating `.env` files and running `npm install` + `npm run seed`, you can run `run.bat` from the repo root to launch MongoDB, Express (`http://localhost:5000`), and Vite (`http://localhost:5173`) together.

### 4. Default Seeded Demo Accounts (Local/Dev Only)
Override these via `backend/.env` before seeding or deploying:
- **Admin**: `admin@hazardalert.local` / `ChangeMe@Admin123` (or `SEED_ADMIN_*`)
- **Citizen**: `citizen@hazardalert.local` / `ChangeMe@Citizen123` (or `SEED_CITIZEN_*`)

---

## Environment Variables

| File | Variable | Purpose |
| --- | --- | --- |
| `backend/.env` | `PORT` | Server port (default `5000`) |
| `backend/.env` | `NODE_ENV` | `development` / `production` / `test` |
| `backend/.env` | `MONGODB_URI` | MongoDB connection string |
| `backend/.env` | `JWT_SECRET` | Strong random signing secret (≥16 chars; 64+ recommended) |
| `backend/.env` | `JWT_EXPIRES_IN` | Token lifetime (default `1d`) |
| `backend/.env` | `ALLOWED_ORIGINS` | Comma-separated CORS origin allowlist |
| `backend/.env` | `MAX_UPLOAD_MB` | Upload size limit (default `5`, capped at `10`) |
| `frontend/.env` | `VITE_API_URL` | Backend REST API base URL (e.g., `http://localhost:5000/api`) |
| `frontend/.env` | `VITE_SOCKET_URL` | Backend Socket.IO origin (e.g., `http://localhost:5000`) |

---

## Automated Testing

```bash
# Backend lint + unit + MongoDB integration tests
cd backend
npm run lint
npm test

# Frontend unit/component tests + production build
cd frontend
npm test
npm run build
```

### Verified Test Results (Actual Local Runs — Node `v24.15.0`)

| Suite | Command | Result |
| --- | --- | --- |
| Backend ESLint | `cd backend && npm run lint` | Passed (`0` errors) |
| Backend Unit + Real MongoDB Integration | `cd backend && npm test` | **5/5 files, 33/33 tests passed** (`api` 14, `priority` 7, `lifecycle` 6, `dispatch` 4, `rateLimiter` 2) |
| Socket.IO 3×3 Grid + Strict Prod CORS Probe | Inline Node verification against live HTTP server | Passed (`NEAR_GOT_ALERT: true`, `FAR_GOT_ALERT: false`, evil/prefix/localhost blocked in prod) |
| Frontend Unit & Component Tests | `cd frontend && npm test` | **2/2 files, 16/16 tests passed** (Vitest + RTL) |
| Frontend Production Build | `cd frontend && npm run build` | Passed (`dist/` built cleanly, zero chunk warnings) |
| Live Feature & Browser Diagnostics | Headless Edge CDP on DP Dispatch (`crewUnits=5`), Corridor Check & Post-Repair Verification | **0 console errors, 0 page exceptions, 0 failed requests, 0px mobile overflow**; DP `342` vs `FIFO=216` (`+58%`) vs `Greedy=309`; live `still_broken ×2` auto-reopen + `Reopened ×1` badge verified |
| GitHub Actions CI (`main` @ `407b465`) | Remote workflow run on Ubuntu (`Node 22`) | **Passed** ([CI run #52895935024](https://github.com/Haricharan-Reddy-4244/hazardalert/actions/runs/52895935024)) |

Covered scenarios include: registration & duplicate email (`409`), privilege escalation blocked (`role: "admin"` forced to `"citizen"`), weak password rejection, invalid login (`401`), missing/expired JWT (`401 TOKEN_EXPIRED`), deleted-user JWT invalidation (`401 USER_NOT_FOUND`), hazard CRUD & ownership enforcement (`403`), invalid/partial coordinates (`400`), geospatial nearby query (`2dsphere`), **0/1 Knapsack DP optimality vs. FIFO & Greedy baselines + capacity clamping**, **point-to-segment corridor safety math & `A–F` grading**, **closed-loop post-repair verification (`409 NOT_RESOLVED`, `409 DUPLICATE_REPAIR_CHECK`, `2+` `still_broken` auto-reopen to `pending_verification`, `resolutionRound` isolation, reporter+admin notifications, delete cleanup)**, self-vote block (`403`), duplicate & **concurrent** vote prevention (`[201, 409]`, 1 DB doc), vote update/withdraw lifecycle & post-resolution vote lock (`409 VOTING_CLOSED`), auto-verification threshold, admin-only RBAC (`403`), invalid lifecycle transition blocking (`400`), rejection reason bounds (`<5` and `>400` chars), exact `criticalActive` KPI aggregation (`>10` docs), pagination bounds (`0`, `1001`, `1.5`, out-of-range), CORS preflight headers, rate limiting (`429 RATE_LIMITED`, standard `RateLimit-*` headers, per-IP isolation), timestamped audit history, notification creation & `read-all`, malformed ObjectIds (`400`) across hazard/vote/notification routes, malformed JSON (`400 INVALID_JSON`), oversized JSON (`413 PAYLOAD_TOO_LARGE`), spoofed PNG magic-byte rejection (`400`), valid PNG upload + `nosniff` serving + orphan cleanup + **image-only `PATCH` replacement & `removeImage` disk cleanup** + empty `PATCH` rejection (`400`), NoSQL `$ne` login sanitization, priority scoring boundaries/edge cases, Socket.IO 3×3 proximity room isolation, strict production CORS, React auth form validation, route guards & loading state (`ProtectedRoute`/`AdminRoute`), `CitizenDashboardPage` Retry recovery, `ErrorBanner` retry, `HazardCard`, `PriorityBreakdownCard` missing/`not_covered` states, `PostRepairCheckCard` counts/reopened badge/submission, `DispatchPlannerCard` baseline comparison, and `LandingPage` live stats + offline fallback.

---

## Screenshots (Real Captures From Running MERN v2.0 App)

| Landing Page (Live MongoDB Snapshot) | Interactive Map (Priority Pins) |
| --- | --- |
| ![Landing Page](docs/screenshots/01-landing.png) | ![Interactive Map](docs/screenshots/02-map-explorer.png) |

| Hazard Details & Score Breakdown | Citizen Dashboard |
| --- | --- |
| ![Hazard Details](docs/screenshots/03-hazard-details.png) | ![Citizen Dashboard](docs/screenshots/04-citizen-dashboard.png) |

| Report Hazard Form (Map Picker) | Admin Dashboard (Charts & KPIs) |
| --- | --- |
| ![Report Hazard Form](docs/screenshots/05-report-form.png) | ![Admin Dashboard](docs/screenshots/06-admin-dashboard.png) |

| Admin Priority Queue & Actions | Mobile Responsive Map (`390×844`) |
| --- | --- |
| ![Admin Queue](docs/screenshots/06b-admin-queue.png) | ![Mobile Map](docs/screenshots/07-mobile-map.png) |

| 0/1 Knapsack DP Dispatch Optimizer | Commute Corridor Route-Safety Checker |
| --- | --- |
| ![Dispatch Optimizer](docs/screenshots/08-dispatch-optimizer.png) | ![Corridor Route Safety](docs/screenshots/09-corridor-safety.png) |

| Closed-Loop Post-Repair Citizen Verification |
| --- |
| ![Closed-Loop Post-Repair Verification](docs/screenshots/10-post-repair-check.png) |

---

## Deployment & Demonstration

- Cloud deployment blueprint and checklist: [docs/deployment.md](docs/deployment.md) (`render.yaml` + `frontend/vercel.json`)
- **Live Cloud URL**: _Not yet deployed — add verified Render/Vercel URLs after cloud deployment._
- **Local Launcher**: Run `run.bat` on Windows to start persistent local MongoDB, Express + Socket.IO, and Vite in separate windows.

---

## Code0 (`frigga.code0`) AI Development Experience

**5 of 5 genuine, independently reviewed Code0 (`CodeZero`) activities** are documented in full inside [docs/code0-log.md](docs/code0-log.md):

1. **Legacy MySQL/JS → MERN Migration Comparison** (`138 files changed, +19,940 / -22,824`) — Verified security, MongoDB, and React modularization deltas; flagged outdated checklist items (legacy screenshots were already removed, orphan-cleanup tests and pagination UI already existed).
2. **MongoDB / Mongoose Schema & Indexing Review** (`52s · 70k tokens`) — Confirmed GeoJSON `[lng, lat]` order, unique `{ hazard, user }` vote index, and `select: false` password hiding; rejected a redundant `{ email, role }` compound index suggestion.
3. **REST API Security, RBAC & Express 5 Audit** (`3m 1s · 167k tokens`) — Confirmed Express-5-safe `req.validatedQuery`, JWT/RBAC, and Zod validation; independently caught a hallucinated claim (`getHazardById` does *not* call `canUserManageHazard()` — it is intentionally public).
4. **Priority Scoring Edge Cases & Fairness Audit** (`1m 25s · 43k tokens`) — Highlighted geographic bias from the curated Hyderabad `300m` bonus; caught two imprecise statements (static reading vs. actual Vitest execution, and terminal age freeze vs. "no scoring").
5. **Automated Testing Gaps & Bug Fixing** — Implemented high-value suggested tests (concurrent duplicate votes, pagination bounds, CORS preflight, deleted-user JWT invalidation, `413` limit, `ErrorBanner` retry, `ProtectedRoute` loading, `LandingPage` offline fallback) and fixed a real `500 → 413` Express 5 error-handler bug (`err.status` vs. `err.statusCode`).

---

## Security Considerations
- Passwords hashed with `bcrypt` and excluded from queries (`select: false`) and JSON transforms.
- Real JWT verification (`HS256`) with database re-lookup on protected endpoints and clean expiry codes (`TOKEN_EXPIRED`).
- Public registration hardcodes `role: 'citizen'`; all `/api/admin/*` routes enforce `protect` + `authorize('admin')`.
- Express-5-safe NoSQL injection sanitizer strips `$`/`.`/`__proto__` keys from request bodies; all params/queries/bodies validated with Zod.
- Uploaded images checked by MIME allowlist, size limit, and **binary magic bytes**; served with `X-Content-Type-Options: nosniff` and randomized UUID filenames.
- Helmet headers, strict production CORS allowlist, and rate limiting on `/api`, `/api/auth`, and `POST /api/hazards`.
- Regex special characters escaped in hazard search queries.

## Known Limitations
- Local `uploads/` storage is ephemeral on free Render instances; production persistence requires object storage (e.g., Cloudinary/S3).
- Location vulnerability relies on a curated static Hyderabad reference subset, not a live municipal/GIS API.
- Dispatch optimizer effort weights per category are configurable planning heuristics (`estimateSource: "planning_heuristic"`, not contractor quotes).
- Corridor route-safety scores a straight-line segment (`A → B`) against reported hazards (not turn-by-turn road navigation).
- Rate-limiter enforcement is tested directly via `makeLimiter(..., { forceEnable: true })` while skipped on full integration routes under `NODE_ENV=test`.
- No email-based password reset or refresh-token rotation yet.

## Future Improvements
- Persistent cloud object storage (S3 / Cloudinary) for hazard evidence photos
- Live OpenStreetMap/municipal GIS caching for pan-India vulnerable-zone scoring
- Refresh tokens & email verification / password reset flow
- PWA offline report queueing synced to MongoDB on reconnect
- Playwright end-to-end browser tests in CI
