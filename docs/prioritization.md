# HazardAlert — Explainable Priority Scoring Methodology

`backend/src/services/priorityService.js` computes a deterministic, unit-tested priority score from **0 to 100** so municipal teams and citizens can inspect *why* every report is ranked where it is.

## Formula Summary

$$\text{Score} = \operatorname{clamp}\big(\operatorname{round}(S + V + A + L),\ 0,\ 100\big)$$

| Component | Symbol | Weight | Rule |
| --- | --- | --- | --- |
| Reported Severity | $S$ | `0–40` | `critical = 40`, `high = 30`, `medium = 18`, `low = 8` (unknown defaults safely to `8`) |
| Community Verification | $V$ | `0–25` | `clamp(confirmVotes * 5 - disputeVotes * 4, 0, 20)` + `+5` when status is `verified` or `in_progress` |
| Hazard Age | $A$ | `0–20` | `min(20, floor(ageDays) * 2)` for active hazards; **`0`** when status is `resolved` or `rejected` |
| Location Vulnerability | $L$ | `0–15` | `+15` if within `300m` of a school or hospital in the **curated static Hyderabad reference dataset**; otherwise `0` |

## Priority Bands

| Band | Score Range | Intended Response |
| --- | --- | --- |
| **Critical** | `80–100` | Immediate dispatch / emergency barrier |
| **High** | `60–79` | Urgent inspection and repair scheduling |
| **Medium** | `35–59` | Standard municipal maintenance queue |
| **Low** | `0–34` | Routine monitoring or minor fix |

## Worked Example Calculations

### Example 1 — Verified Critical Open Manhole Near Gandhi Hospital
- Severity (`critical`): `40`
- Verification (`3 confirm`, `0 dispute`, status `verified`): `min(20, 15) + 5 = 20`
- Age (`3 days` active): `3 × 2 = 6`
- Vulnerability (`~100m` from Gandhi Hospital in curated dataset): `15`
- **Total**: `40 + 20 + 6 + 15 = 81` → **Critical**

### Example 2 — Disputed Medium Pothole
- Severity (`medium`): `18`
- Verification (`1 confirm`, `3 dispute`, status `disputed`): `clamp(5 - 12, 0, 20) + 0 = 0`
- Age (`2 days` active): `2 × 2 = 4`
- Vulnerability (none within `300m`): `0`
- **Total**: `18 + 0 + 4 + 0 = 22` → **Low**

### Example 3 — Fresh Low-Severity Hazard Outside Hyderabad
- Severity (`low`): `8`
- Verification (`0` votes, `reported`): `0`
- Age (`0 days`): `0`
- Vulnerability (`12.9716, 77.5946` → `status: "not_covered"`): `0`
- **Total**: `8` → **Low**

## Edge Cases Handled
- Negative, `NaN`, or string vote counts are coerced to `0`.
- Future `createdAt` timestamps (clock skew) clamp `ageDays` to `0`.
- Invalid coordinates return `vulnerability.status = "invalid_coordinates"` and contribute `0` points.
- Terminal statuses (`resolved`, `rejected`) freeze age escalation at `0`.
- Extreme vote spam (e.g., 999 confirms) is capped at `25` points.

## Data Provenance & Transparency
Location vulnerability is evaluated against a **curated static subset** of Hyderabad schools and hospitals (`backend/src/utils/vulnerableZones.js`). It is **not** a live government or OpenStreetMap API feed. Every API response includes `source: "curated_hyderabad_reference"` and `isLiveVerified: false`, and coordinates outside Hyderabad bounds are labeled `"not_covered"`.
