# 8. Project Implementation Roadmap

**Workflow Rule:** Build one phase at a time in OpenCode. Verify in the browser, run type/build checks on both folders, and commit to Git before moving to the next phase.

---

## Phase Overview

| Phase | Milestone | Exit Criteria |
| :--- | :--- | :--- |
| **Phase 0** | Workspace Split & Better Auth Smoke Test | `backend/` (ESM Express) + `frontend/` (Next.js) run locally; Google Sign-In works end-to-end; `SEED_ADMIN_EMAIL` lands as `ADMIN` / `APPROVED` |
| **Phase 1** | Public Editorial Website | Home, About, Events, Leadership, Gallery, Blog, Contact, Join CCS match `2. DESIGN.md` (`Instrument Sans` + `Inter`, cinema-blur modals, slideshows, zero slop) |
| **Phase 2** | Onboarding & Role-Based Database Wiring | All Mongoose models created; `/onboarding` & `/pending` flow enforced server-side; Cohort seed for Batch 01 & Batch 02 across 4 departments |
| **Phase 3** | Admin Console & CR Workspace | Admin manages Cohorts, CR handover, Club Apps, CMS, Audit Logs; CR strictly scoped to own `cohortId` (`403` on cross-cohort attempts) |
| **Phase 4** | Student Portal & 7-Day Routine Engine | Today + Tomorrow (`Asia/Dhaka`, all 7 days equal), 3 day states, full weekly grid, Copy for WhatsApp, monthly Campus Functions calendar |
| **Phase 5** | Notes & Previous Exam Questions (Drive Only) | Validated Drive/Docs links, visibility scopes, `#list`/`#grid` folder toggle, inline preview modal, Open in Drive fallback, Report Access Issue |
| **Phase 6** | QA, Security Audit & Production Launch | Pass all checklists in `14. Testing & QA.md`; swap env keys to club-owned production accounts; live deploy verified |

---

## Complete Page & Component Inventory

### Shared Global Shells
- **PublicShell:** Sticky hairline Navbar (Logo, Home, About, Events, Leadership, Blog, Contact, Portal, Join CCS), Mobile Drawer, Footer (with explicit BUTEX/STEC disambiguation).
- **PortalShell:** Desktop Sidebar / Mobile Bottom Nav, Cohort Badge, Live `Asia/Dhaka` Clock, conditional Jump Links (`CR Panel` / `Admin Console`).
- **CRShell:** Locked Cohort Banner ("Managing: [Dept] — [Batch]"), CR Nav Tabs (Overview, Routine, Overrides, Students, Resources, Notices/Events).
- **AdminShell:** Sidebar (Overview, Cohorts, Users & CRs, Club Apps, Routines, Resources, Content CMS, Audit Logs) + global search.

### Public Website Pages
- **`/` (Home):** Split Hero + Transparent-Crossfade Slideshow, Hairline Stats Strip, Who We Are Preview, Wings Index Preview, Featured/Upcoming Events Strip, Partners Logo Strip, Latest Blog Preview, Final Join CTA.
- **`/about`:** Editorial Header, Interactive One-by-One Story Deck (`01 Mission`, `02 Vision`, `03 Values`, `04 Identity & Affiliation`), Detailed Wings Index, 4-Stage Member-to-Leader Pipeline (`Member → Volunteer → Coordinator → EC`).
- **`/events` (+ `/events/[slug]` & Cinema-Blur Modal):** Filter tabs (All / Upcoming / Past + Category), Featured Next Event card, Event Poster Grid, Detail Modal (speaker bio, Sat–Fri schedule, venue, collaborators, RSVP link, Add-to-Calendar trigger).
- **`/leadership`:** Sliding-underline Role Tabs (Advisors / Executive Committee / Founders), Wing Filter Pills, 4:5 Portrait Carousel/Grid, Cinema-Blur Profile Modal.
- **`/gallery`:** Editorial Horizontal Slideshow + Asymmetric Grid, Cinema-Contrast Dark-Blur Lightbox (keyboard arrows, swipe, caption, Escape close).
- **`/blog` (+ `/blog/[slug]`):** Category Filters (All / Career Tips / Event Recaps / Research / Notices), Featured Article, Hairline-Ruled Post List, Clean Sanitized Markdown Reader, Share Buttons, Related Posts.
- **`/contact`:** Contact Info Cards, Social Bar, Rate-Limited Inquiry Form, Campus Location Reference Card (South Surma, Sylhet).
- **`/join`:** Benefits, Compact Pipeline, Logged-in Application Status Banner, Membership Application Form (optional payment Txn ID toggle controlled by `SiteSettings`).

### Auth & Onboarding Pages
- **`/login`:** Minimal centered editorial card with prominent solid `#111110` "Continue with Google" button.
- **`/onboarding`:** Department selector, Batch selector, Student ID input, short verification explanation.
- **`/pending`:** Approval status card (`PENDING` or `REJECTED` with optional reason), cohort-correction button (when pending/rejected), Sign Out button.

### Student Portal (`/portal/**`)
- **`/portal` (Dashboard):** Greeting + Live `Asia/Dhaka` Clock, Today & Tomorrow (`Today + 1`) cards with 3 explicit day states, Recent CR Updates Feed, Urgent Notices banner, Upcoming Campus Functions.
- **`/portal/routine`:** 7 Active Day Tabs (`SAT–FRI`) on mobile, Full 7-Day Grid on desktop, Theory/Lab/Override badges, Copy Tomorrow's Routine for WhatsApp/Messenger button.
- **`/portal/calendar`:** 7-column Month Calendar Grid with colored indicators for classes, extra classes, off-days, and campus functions + Day Slide-Over Drawer.
- **`/portal/notes`:** Filter Bar (Dept, Level/Term, Course, Search), Resource Cards, Cinema-Blur Drive Preview Modal (`#list`/`#grid` toggle for folders), Download, Open in Drive, Report Access Issue.
- **`/portal/questions`:** Filter Bar (+ Exam Type, Year, Batch), Question Cards, shared Cinema-Blur Drive Preview Modal & Report Access Issue.
- **`/portal/profile`:** Account details, Cohort/Role/Approval badges, Club Membership status or CTA to `/join`.

### CR Workspace (`/cr/**`)
- **`/cr`:** KPI Cards (Pending Students, Approved Students, Weekly Slots, Overrides, Broken Drive Links) + Quick Actions.
- **`/cr/routine`:** 7-Day Filter Bar, Slot Table, Add/Edit Slot Modal (free start/end time), Copy-Day Utility.
- **`/cr/overrides`:** Mark Any Date Off-Day Form, Add Extra/Makeup Class / Cancel / Room Swap Form, Active Overrides List with Revert.
- **`/cr/students`:** Status Tabs (Pending / Approved / Rejected), Student Table with Approve / Reject (with note) / Revoke actions.
- **`/cr/resources`:** Add/Edit Note or Exam Q Form (Drive URL live validation + "Anyone with the link → Viewer" reminder), Broken-Link Triage Badge, Delete.
- **`/cr/events`:** Instant Cohort Notice Form, Campus-Wide Event Proposal Form (`PENDING_ADMIN`), Submissions Status List.

### Admin Console (`/admin/**`)
- **`/admin`:** Global KPIs + Latest 10 Audit Log Entries.
- **`/admin/cohorts`:** Create Batch Modal, Cohort Cards, Active Level/Term editor, CR Assignment & Handover tool.
- **`/admin/users`:** Search/Filter directory, Approve/Reject Student, Promote/Demote CR, Reassign Cohort, Membership Flag toggle.
- **`/admin/memberships`:** Review pending club applications, optional Txn ID inspection, Approve (`isClubMember = true`) / Reject.
- **`/admin/routines`:** Cohort switcher reusing CR Routine & Override components for any department/batch.
- **`/admin/resources`:** Global Drive Resource manager across all cohorts + broken-link triage queue.
- **`/admin/content`:** Tabs for Events (including CR proposal approvals), Leadership, Blog, Partners, Gallery & Site Settings, Contact Inbox.
- **`/admin/audit-logs`:** Filterable accountability log (Actor, Cohort, Action, Date Range).

---

## Post-Launch Enhancements (Phase 2)
1. Installable PWA manifest, offline routine cache, home-screen icons.
2. Curated Textile Career & CV Resource Vault (downloadable Drive templates).
3. Public Certificate Verification Lookup (`/verify/[id]`).
4. Textile/RMG Internship & Management Trainee Opportunities Board.
5. Email notifications via Resend/SMTP + `.ics` calendar downloads.

---

## Git & Milestone Rhythm
- Initialize repo cleanly with root `.gitignore` plus per-folder `.gitignore`.
- Commit after every verified phase (`feat: phase-0 workspace and better auth`, `feat: phase-1 editorial public site`, etc.).
- Keep a live Vercel/preview branch once Phase 1 finishes so the founder can review early and send remaining assets faster.
