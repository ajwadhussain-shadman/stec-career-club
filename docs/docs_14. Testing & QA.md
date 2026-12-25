# 14. Testing & QA Plan

Execute this complete verification checklist before launching Career Club STEC (CCS) to students.

---

## 1. Mandatory 4-Account Test Setup

Prepare **four separate Google accounts** so real RBAC boundaries are proven—not assumed:

| Test Account | Assigned Role / Cohort | Purpose |
| :--- | :--- | :--- |
| **Account A** | `ADMIN` (`APPROVED`, matches `SEED_ADMIN_EMAIL`) | Tests bootstrap promotion, cohorts, CR handover, CMS, audit logs |
| **Account B** | `CR` (`APPROVED`, **Yarn Engineering — Batch 01**) | Tests cohort editing, student approval, Drive links, and cross-cohort blocking |
| **Account C** | `STUDENT` (`APPROVED`, **Fabric Engineering — Batch 01**) | Tests cross-department isolation & visibility scopes (`COHORT` vs `DEPARTMENT` vs `ALL_STUDENTS`) |
| **Account D** | `STUDENT` (`PENDING`, **Yarn Engineering — Batch 01**) | Tests Onboarding, Pending Gate denial, and approval by Account B |

---

## 2. Functional & Security Test Matrix

### A. Auth, Onboarding & Privilege Locking
- [ ] First sign-in with Account A lands as `ADMIN` / `APPROVED` automatically.
- [ ] First sign-in with Account D opens Google account chooser (`select_account`), redirects to `/onboarding`, then holds on `/pending`.
- [ ] Account D calling `/api/portal/dashboard`, `/api/portal/routines/weekly`, or `/api/portal/resources` directly receives **`403 Forbidden`**.
- [ ] Sending tampered `role: "ADMIN"` or `status: "APPROVED"` inside `/api/onboarding`, `/api/me/profile`, or Better Auth profile payload is **rejected or ignored**.
- [ ] Sign Out clears session completely; hitting Browser Back does not expose cached private portal data.

### B. Strict Cohort Isolation & CR Handover
- [ ] Account B (Yarn B1 CR) sees and approves Account D (Yarn B1 Pending) — succeeds; Account D unlocks `/portal`.
- [ ] Account B attempting to approve/reject/revoke Account C (Fabric B1) via direct API call returns **`403 Forbidden`**.
- [ ] Account B attempting to create/edit/delete a `RoutineSlot`, `ScheduleOverride`, or `StudyResource` belonging to Fabric B1 returns **`403 Forbidden`**.
- [ ] Account B attempting to call any `/api/admin/*` endpoint returns **`403 Forbidden`**.
- [ ] Account B submitting a campus-wide event lands as `PENDING_ADMIN` (hidden from public `/events` until Account A publishes).
- [ ] Account A swapping Yarn B1's CR to another user preserves **all** existing Yarn B1 routines, overrides, Drive links, and approved students.
- [ ] Audit Log records every role change, approval, off-day mark, routine delete, and event publish.

### C. 7-Day Equal Scheduling Engine (`SAT–FRI`, `Asia/Dhaka`)
- [ ] Routine Editor, Mobile Day Tabs, Desktop Grid, and Calendar all expose **all 7 days (`SAT`–`FRI`)** equally—Friday and Saturday are fully schedulable.
- [ ] Verify literal `Today + 1` Tomorrow behavior in `Asia/Dhaka` (simulate or test clock values):
  - [ ] Thursday → Tomorrow displays **Friday**
  - [ ] Friday → Tomorrow displays **Saturday**
  - [ ] Saturday → Tomorrow displays **Sunday**
  - [ ] Late night check around **11:55 PM vs 12:05 AM BST** (17:55 vs 18:05 UTC) rolls over on Bangladesh midnight, NOT UTC midnight.
- [ ] State 1 (`SCHEDULED`): Regular slot + `ROOM_SWAP` + `CANCELLED` + `EXTRA_CLASS` merge in exact time order.
- [ ] State 2 (`OFF_DAY`): Explicit Off-Day banner displays stated reason prominently on both Today/Tomorrow cards and Calendar drawer.
- [ ] State 3 (`EMPTY`): Unscheduled day shows *"No classes or events scheduled"* + accurate next scheduled slot hint.
- [ ] Copy-for-WhatsApp outputs clean formatted plain text matching the active cohort & date.

### D. Notes & Previous Exam Questions (Google Drive Only)
- [ ] Rejects `http://` links, shortened links (`bit.ly`), random domains, and malformed URLs with clear validation error.
- [ ] Accepts valid `FILE`, `FOLDER`, `DOC`, `SLIDES`, `SHEET`, and URLs containing `resourcekey`.
- [ ] Folder preview modal switches smoothly between **`#list`** and **`#grid`** views.
- [ ] Sheet link skips broken iframe and displays crisp **Open in Drive** + `.xlsx` export buttons.
- [ ] Visibility scoping verified:
  - [ ] Yarn B1 `COHORT` Note is **hidden** from Fabric B1 (Account C) even via direct ID lookup (`403`/`404`).
  - [ ] Yarn B1 `DEPARTMENT` Exam Q is visible to Yarn B2, hidden from Fabric B1.
  - [ ] `ALL_STUDENTS` Common Exam Q is visible to all approved students across all 4 departments.
- [ ] Account C tapping **Report Access Issue** flags `needsCheck: true` and floats the resource to top of Account B / A's review table; editing the URL resets the flag.

### E. Public Website, Content & Forms
- [ ] Explicit **Sylhet Textile Engineering College (BUTEX-affiliated)** disambiguation visible on About/Footer/SEO meta.
- [ ] Zero fabricated member names or unverified UK phone numbers anywhere.
- [ ] Contact form and Join CCS form persist cleanly to MongoDB and rate-limit rapid duplicate spam.
- [ ] Event & Blog filters, search, pagination, and Markdown sanitization (test injecting harmless script tag—must not execute).

---

## 3. Design, Motion & Mobile QA Checklist

- [ ] **Typography:** Confirm **`Instrument Sans`** loads on headings and **`Inter`** on body/UI/tables; verify tabular numerals line up straight on clocks, times, and counters.
- [ ] **Palette & Contrast:** Verify `#FFFFFF` / `#FAFAF9` alternating surfaces, `#111110` black buttons, readable `#52524E` / `#73736E` secondary/muted text, and portal-only semantic colors.
- [ ] **Anti-Slop Audit:** Zero purple/blue gradients, zero glowing blobs, zero repetitive 3-column icon boxes, zero heavy drop shadows, zero emojis/sparkles on public pages.
- [ ] **Higher-Contrast Cinema Blur Modals:** Smooth open/exit on desktop AND budget Android phone (no frame stutter); Escape, scrim click, and X button all close cleanly; body scroll locked while open; focus trapped & returned.
- [ ] **Slideshows:** Hero, About Story Deck, Leaders, and Gallery smoothly crossfade; autoplay pauses on hover/focus; keyboard arrows work.
- [ ] **Reduced Motion:** Enabling OS `prefers-reduced-motion` softens transitions and stops autoplay.
- [ ] **Responsive Breakpoints:** Test `360px` (compact Android), `390px` (iPhone), `768px` (tablet), `1280px` (laptop), and `1440px` (desktop)—zero horizontal scrollbars, legible buttons, tappable 44px touch targets.

---

## 4. Production Go / No-Go Gate
Do not share the live URL with STEC batches until **every** Security/RBAC, 7-Day Timezone, and Google Consent Screen ("In Production") check passes 100%, and production env vars point to the **club-owned** accounts.
