# Dogfood QA Report — Workshop Finder (Issue #43)

**Target:** `http://localhost:3000/workshops`  
**Scope:** Frontend `frontend/app/workshops/page.tsx` + backend `GET /api/v1/workshops`  
**Output dir:** `dogfood-output/`  
**Method:** Code-review exploratory QA (browser blocked: human has control of desktop)

---

## Executive summary

- Total issues found: 5
- Critical: 0 | High: 0 | Medium: 2 | Low: 3
- Category: Functional 2, UX 2, Robustness 1
- All tests backend: 8/8 PASS (`tests/test_routes/test_workshops_opnavi.py` + `test_t2_new_routes.py`)

---

## Per-issue sections

### Issue 01 — No lat/lng input or geolocation: user cannot filter workshops by distance

- **Severity:** Medium
- **Category:** Functional
- **URL:** `http://localhost:3000/workshops`
- **Description:** The page calls `GET /api/v1/workshops` (the `list_workshops` endpoint) with no `lat`/`lng`/`radius_km` params. Backend supports distance filtering + Opnavi map URLs (issue #43 backend done), but the frontend never sends coordinates and never renders `opnavi_map_url`. User cannot find "bengkel terdekat" — core FR of issue #43 unmet.
- **Steps to reproduce:** Open `/workshops`; observe no location input, no "gunakan lokasi saya" button, results not sorted by proximity.
- **Expected:** User can input lat/lng or allow geolocation; results show `distance_km` and Opnavi map link.
- **Actual:** All workshops listed regardless of distance; no map link.
- **Console errors:** N/A (code-review finding)

### Issue 02 — Missing "Navigasi" tombol / external maps launch (FR-022)

- **Severity:** Medium
- **Category:** Functional
- **URL:** `http://localhost:3000/workshops`
- **Description:** SRS v1.1 FR-022 requires a "Navigasi" button that launches an external maps app. Backend now emits `opnavi_map_url` (Opnavi Maps Platform). Frontend card renders name/address/phone/rating/specialties only — no navigation action, no `opnavi_map_url` consumption.
- **Steps to reproduce:** Open a workshop card; look for navigasi/external map link.
- **Expected:** "Navigasi" button opens `opnavi_map_url` (or external maps app).
- **Actual:** No such button.

### Issue 03 — Ambiguous response-shape fallback `data.data || data.workshops`

- **Severity:** Low
- **Category:** Robustness
- **URL:** `http://localhost:3000/workshops`
- **Description:** `setWorkshops(data.data || data.workshops || [])` accepts two possible shapes. Backend returns `{ data, meta }`. If backend later changes shape, silent wrong-data risk with no validation.
- **Steps to reproduce:** Code inspection of `page.tsx:17`.
- **Expected:** Explicit shape validation / single canonical shape.
- **Actual:** Fallback chain masks contract drift.

### Issue 04 — No retry action after load failure

- **Severity:** Low
- **Category:** UX
- **URL:** `http://localhost:3000/workshops`
- **Description:** On `apiRequest` failure, error banner shows with no "Coba lagi" button. User must hard-refresh the page.
- **Steps to reproduce:** Stop backend; refresh `/workshops`; observe error banner with no retry.
- **Expected:** Error banner includes retry button re-invoking `load()`.
- **Actual:** No retry path.

### Issue 05 — Loading skeleton count fixed at 3, mismatches real result density

- **Severity:** Low
- **Category:** UX
- **URL:** `http://localhost:3000/workshops`
- **Description:** Skeleton renders `[0,1,2].map(...)` — always 3 cards regardless of eventual result count. Minor layout-shift/UX polish.
- **Steps to reproduce:** Observe loading state.
- **Expected:** Skeleton approximates expected card count or uses stable placeholder.
- **Actual:** Fixed 3 skeleton cards.

---

## Summary table

| # | Title | Severity | Category |
|---|-------|----------|----------|
| 01 | No lat/lng input / geolocation for distance filter | Medium | Functional |
| 02 | Missing "Navigasi" tombol / external maps launch (FR-022) | Medium | Functional |
| 03 | Ambiguous response-shape fallback `data.data \| data.workshops` | Low | Robustness |
| 04 | No retry action after load failure | Low | UX |
| 05 | Fixed 3-card loading skeleton | Low | UX |

---

## Testing notes

- Backend tests (TDD): 8/8 PASS — `opnavi_map_url` emitted, 422 on invalid/missing coords, radius filter works.
- Frontend browser exploration **blocked**: desktop taken over by human (`human_has_control` from `browser_exec`). No screenshots captured. Findings #01–#05 derived from static code review of `page.tsx` (83 lines).
- Not tested: responsive layout 320–1920px, keyboard navigation, dark/light theme, `POST /api/v1/users/me/configuration` integration.
- Blocker: `browser_exec` refused screen actions/captures until user returns control.
