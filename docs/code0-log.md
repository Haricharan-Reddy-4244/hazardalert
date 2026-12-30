# Code0 (`frigga.code0`) AI Development Experience Log

> **Important integrity notice**: This log must contain **only genuine activities** executed inside the `frigga.code0` VS Code extension (`https://marketplace.visualstudio.com/items?itemName=frigga.code0`).  
> Entries below are **ready-to-execute templates** — replace each `PENDING` field with your actual Code0 output, review notes, and verification results after running the prompt in VS Code.

---

## Activity 1 — Existing Application Understanding & React Migration Breakdown
- **Status**: PENDING (user execution required in VS Code Code0)
- **Development Task**: Audit the legacy MySQL + Vanilla JS `HazardAlert` code (`backup/legacy-mysql` branch) to identify bugs, duplicate routes, security gaps, and plan the React migration.
- **Exact Prompt to Run in Code0**:
  > "Review `backend/routes/intelligence.js` and `frontend/app.js` on the `backup/legacy-mysql` branch. List duplicate/shadowed API routes, authentication/authorization gaps, and suggest a clean React component breakdown (pages, reusable components, hooks, context, API services). Do not modify files."
- **Code0's Actual Contribution**: _[Paste summary of Code0's real response]_
- **Files Affected**: `backend/routes/intelligence.js`, `frontend/app.js`, `frontend/index.html`
- **Problems Identified**: _[Note what Code0 caught vs. missed]_
- **Changes Independently Reviewed / Modified**: _[Note how you adjusted the migration plan]_
- **Verification Performed**: _[e.g., compared route line numbers with `Select-String`]_
- **Final Outcome**: _[Fill after execution]_
- **Lessons Learned**: _[In your own words]_

---

## Activity 2 — MongoDB / Mongoose Schema Design & Indexing Review
- **Status**: PENDING
- **Development Task**: Review the 4 Mongoose schemas (`User`, `Hazard`, `Vote`, `Notification`) and verify constraints, `2dsphere` coordinate order (`[lng, lat]`), and duplicate-vote prevention.
- **Exact Prompt to Run in Code0**:
  > "Review `backend/src/models/User.js`, `Hazard.js`, `Vote.js`, and `Notification.js`. Check GeoJSON coordinate ordering, unique compound indexes, password exposure risks, and suggest any missing indexes for filtering/sorting by priorityScore and status."
- **Code0's Actual Contribution**: _[Paste summary]_
- **Files Affected**: `backend/src/models/*.js`
- **Problems Identified**: _[Fill after execution]_
- **Changes Independently Reviewed / Modified**: _[Fill after execution]_
- **Verification Performed**: _[Run `cd backend && npm test`]_
- **Final Outcome**: _[Fill after execution]_
- **Lessons Learned**: _[In your own words]_

---

## Activity 3 — REST API Validation, RBAC Middleware & Refactoring
- **Status**: PENDING
- **Development Task**: Audit JWT authentication, role-based authorization, ownership checks, and Express-5-safe validation/sanitization.
- **Exact Prompt to Run in Code0**:
  > "Audit `backend/src/middleware/auth.js`, `role.js`, `sanitize.js`, `validate.js`, and `backend/src/controllers/hazardController.js`. Verify whether Express 5 read-only `req.query` issues, IDOR vulnerabilities, privilege escalation, or unvalidated updates exist."
- **Code0's Actual Contribution**: _[Paste summary]_
- **Files Affected**: `backend/src/middleware/*.js`, `backend/src/controllers/*.js`
- **Problems Identified**: _[Fill after execution]_
- **Changes Independently Reviewed / Modified**: _[Fill after execution]_
- **Verification Performed**: _[Run `cd backend && npm run lint && npm test`]_
- **Final Outcome**: _[Fill after execution]_
- **Lessons Learned**: _[In your own words]_

---

## Activity 4 — Debugging & Improving the Hazard Priority Scoring Algorithm
- **Status**: PENDING
- **Development Task**: Stress-test `priorityService.js` for edge cases, boundary thresholds, clock skew, and transparency of location vulnerability data.
- **Exact Prompt to Run in Code0**:
  > "Inspect `backend/src/services/priorityService.js` and `backend/src/utils/vulnerableZones.js`. Test edge cases (negative votes, NaN coords, future dates, resolved hazards, scores exactly at 34/35/59/60/79/80) and identify any fairness, bias, or transparency issues."
- **Code0's Actual Contribution**: _[Paste summary]_
- **Files Affected**: `backend/src/services/priorityService.js`, `backend/src/utils/vulnerableZones.js`
- **Problems Identified**: _[Fill after execution]_
- **Changes Independently Reviewed / Modified**: _[Fill after execution]_
- **Verification Performed**: _[Run `npx vitest run tests/priorityService.test.js`]_
- **Final Outcome**: _[Fill after execution]_
- **Lessons Learned**: _[In your own words]_

---

## Activity 5 — Automated Testing & Bug Fixing
- **Status**: PENDING
- **Development Task**: Review test coverage across backend API suites and React component tests, and add any missing edge-case tests.
- **Exact Prompt to Run in Code0**:
  > "Review `backend/tests/api.test.js` and `frontend/src/tests/components.test.jsx`. List critical untested edge cases (e.g., vote change/withdraw, editing a resolved hazard, unauthorized delete, malformed JSON, pagination bounds) and write targeted test cases."
- **Code0's Actual Contribution**: _[Paste summary]_
- **Files Affected**: `backend/tests/*.js`, `frontend/src/tests/*.jsx`
- **Problems Identified**: _[Fill after execution]_
- **Changes Independently Reviewed / Modified**: _[Fill after execution]_
- **Verification Performed**: _[Paste real terminal output after running tests]_
- **Final Outcome**: _[Fill after execution]_
- **Lessons Learned**: _[In your own words]_
