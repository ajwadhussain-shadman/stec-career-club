# 1. Product Requirements Document (PRD)

**Product:** Career Club STEC (CCS) Official Website & Role-Based Student Portal  
**Organization:** Career Club STEC (CCS), Sylhet Textile Engineering College (STEC)  
**Document Status:** Finalized Pre-Development Spec  
**Last Updated:** December 25, 2026

---

## 1. Purpose & Vision

Career Club STEC (CCS) needs a unified web platform that serves two distinct purposes:

1. **Public Career Club Website:** Establishes institutional credibility for sponsors, collaborating clubs, faculty, and incoming freshers through a clean editorial showcase of club identity, leadership, events, partnerships, blog recaps, and membership onboarding.
2. **Private Role-Based Student Portal:** Gives verified STEC students daily utility—so they open the site every evening to check tomorrow's schedule, off-days, campus seminars/functions, lecture notes, and previous exam questions without digging through buried chat messages or blurry PDF screenshots.

---

## 2. Verified Institutional Context & Disambiguation

| Attribute | Verified Detail |
| :--- | :--- |
| Full College Name | Sylhet Textile Engineering College (সিলেট টেক্সটাইল ইঞ্জিনিয়ারিং কলেজ) |
| Abbreviation | STEC (এসটেক) |
| Former Project Name | Sheikh Russel Textile Engineering College, Sylhet |
| Motto | "টেক্সটাইল অর্থ উন্নয়ন ও সমৃদ্ধি" (Textile means development and prosperity) |
| Type | Public undergraduate engineering college (Bangladesh's 10th government B.Sc. Textile Engineering College) |
| Governing Body | Department of Textiles (DoT), Ministry of Textiles and Jute |
| Academic Affiliation | Bangladesh University of Textiles (BUTEX) |
| Current Principal | Md. Rafiqul Islam |
| Academic Launch | 2024–25 session (1st batch started in 2025) |
| Campus Size & Location | ~5 acres (2.0235 ha), Toyeb Kamal Mouza, Pachimbagh, Ward No. 42, Sylhet City Corporation, South Surma, Sylhet (Sylhet–Zakiganj Road R250, ~5 km from city center) |
| Departments & Intake | Yarn Engineering (30), Fabric Engineering (30), Wet Process Engineering (30), Apparel Engineering (30) — 120 regular seats + 3 reserved seats (480+ at full 4-batch capacity) |
| Degree Structure | 4-year B.Sc. in Textile Engineering (English medium), 8 terms (4 Levels × 2 Terms), 80% attendance threshold, 40% pass threshold |
| Active Batches (Late 2026) | 1st Batch (2024–25; L-1 T-1 results published Aug 2026), 2nd Batch (2025–26; admitted & welcomed Aug 2026); 3rd Batch (2026–27) upcoming (exam scheduled Mar 20, 2027 per Dec 24, 2026 circular) |
| Infrastructure Context | Academic buildings, specialized labs, workshops, library, playground, male/female hostels, and faculty/staff residences built under Bangladesh Army supervision (Dec 31, 2026 completion directive issued Aug 2026) |

### Critical Disambiguation Rules (Must Appear Clearly on Site)
- **Not Sylhet Textile Institute:** An adjacent 4.87-acre diploma-level institute under BTEB shares the broader ~10-acre project site. Never mix its logo, notices, principal, contacts, or domain with STEC.
- **Not Shyamoli Textile Engineering College:** Another college in Dhaka (DU-affiliated) also uses the "STEC" acronym. Meta tags, hero copy, and footer must explicitly state **Sylhet Textile Engineering College (BUTEX-affiliated)**.
- **Not Dhaka Project Office Contacts:** Dhaka project-director contact details belong to the establishment project office, not the STEC campus office. Do not display unverified international phone numbers listed on duplicate map pins.

---

## 3. Existing Career Club STEC (CCS) Public Baseline

- **Display Names:** Career Club STEC- CCS / Career Club STEC ~ CCS
- **Taglines in Use:** "Dream → Plan → Achieve" | "Learn. Explore. Connect. Grow." | "Connecting Aspirations with Opportunities."
- **Documented Events & Partnerships (July–September 2026):**
  - July 31, 2026 — Collaboration with **JTEC Debate Club** on *Personal Branding Masterclass*
  - August 14, 2026 — Official Club Partner with **JTEC Career Club** for *Textile Olympiad 5.0*
  - August 17, 2026 — Partnership with **Textile Engineers Association (TEA)**; welcome feature for STEC 2nd batch (*Orientation & Fresher Reception 2026*)
  - August 18, 2026 — *LinkedIn Profile Building Workshop — Session 01* (caption listed 17-07-2026; verify exact date with founder)
  - August 22, 2026 — Academic highlight celebrating **Level-1 Term-1** top performers
  - September 3, 2026 — *Freshers' Seminar | Career Opportunities in the Textile Sector* (moderated discussion, documentary screening, CCS key ring distribution)
  - September 4–5, 2026 — Two-day online higher-study & research series featuring **Dr. Pratim Sikdar** (PhD in Material Science, University of Georgia; Senior Research Engineer/Scientist at PPG Aerospace): Session 1 (*How to Secure a Fully Funded MS or PhD in the USA*) and Session 2 (*Building Your Research Journey as an Undergraduate*). Verify spelling ("Sikdar" vs "Sukdar" across two posts).

### Pending Assets to Collect from Founder
1. Official CCS logo (SVG/PNG), STEC emblem, and confirmation of whether to keep pure monochrome or add one subtle accent.
2. Founding date, finalized mission/vision blurb, and primary headline tagline pick.
3. Faculty advisor/moderator list, Executive Committee (EC) roster (name, role, wing, dept, batch, headshot, LinkedIn), and official internal wing names.
4. Authentic event/campus photography (replace placeholder frames once received).
5. Official club email, phone/WhatsApp, Facebook/LinkedIn/Instagram URLs, and whether STEC has an official college email/website to link.
6. Confirm Student ID format. Membership is free and automatic for every STEC student; donations are optional and managed from the Admin Donations page.

---

## 4. Target Users & Roles (RBAC)

| Role | Description | Primary Goals |
| :--- | :--- | :--- |
| Public Guest | Prospective students, freshers, sponsors, partner clubs | Understand CCS & STEC, browse events/leaders/blog, sign up as a new student on `/join`, donate on `/donate`, contact club |
| Pending / Rejected Student | Signed in via Google & completed sign-up; awaiting cohort approval | View approval status, edit department/batch/student ID if picked incorrectly, re-submit if rejected |
| Approved Student | Verified student in a specific Department + Batch; club member automatically | Check Today/Tomorrow routine (all 7 days), off-days, campus functions, Notes & Exam Qs |
| Class Representative (CR) | Approved leader scoped strictly to one Department + Batch cohort | Update cohort routine & overrides, mark off-days, approve/reject own cohort students, post Drive links & cohort notices, submit campus event proposals |
| Super Admin | Club founder / designated site administrator(s) | Manage cohorts, approve/assign/revoke CRs, approve new student accounts (automatic club membership), manage voluntary donations, override any routine, publish public CMS content, review Audit Logs |

### Permission Matrix Summary

| Capability | Guest | Pending | Student | CR (Own Cohort) | Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Browse public pages & public campus seminars | Yes | Yes | Yes | Yes | Yes |
| Access Student Portal & weekly routine | No | No | Own Cohort | Own Cohort | All Cohorts |
| Edit routine, extra classes, room swaps, off-days | No | No | No | Own Cohort Only | All Cohorts |
| Approve / reject / revoke student access | No | No | No | Own Cohort Only | All Cohorts |
| Manage Lecture Notes & Exam Qs (Drive links) | No | No | Read (Scoped) | CRUD (Own Cohort) | CRUD (All) |
| Report broken/private Drive link | No | No | Yes | Yes | Yes |
| Post cohort notice / propose campus event | No | No | No | Yes (Event needs Admin approval) | Direct Publish |
| Create/update Cohorts & assign/swap CRs | No | No | No | No | Yes |
| Approve new student accounts (automatic club membership) | No | No | No | No | Yes |
| Manage the Donate page settings, payment numbers, and confirm donations | No | No | No | No | Yes |
| Manage Leadership, Blog, Partners, Site Settings | No | No | No | No | Yes |
| View Audit Log | No | No | No | No | Yes |

---

## 5. Core Functional Scope

### Phase 1 — Launch MVP
- **Public Website:** Home, About Us (interactive story deck + wings + 4-stage Member-to-Leader pipeline), Events & Campus Functions (filters + detail modal), Leadership (Advisors / EC / Founders), Photo Gallery (editorial slideshow + cinema-blur lightbox), Blog & Notices, Contact Inquiry form, `/join` new-member student sign-up (no membership fee or separate application), and `/donate` voluntary donations page.
- **Google-First Authentication & Onboarding:** Better Auth with Google Sign-In prioritized (personal Gmail allowed; no Workspace `hd` lock), account-selection prompt, strict onboarding on `/join` (Department, Batch, Student ID, optional phone), Pending/Rejected hold gate, automatic club membership when approved, and safe `SEED_ADMIN_EMAIL` bootstrap.
- **Role-Based Admin Console & CR Workspace:** Cohort-keyed architecture (handover-safe CR rotation), strict server-side cohort enforcement, new-student approval in Students & Accounts (automatic club membership), donation settings/payment-number management and donation confirmation in `/admin/donations`, public CMS manager, and accountability Audit Log.
- **7-Day Equal Routine & Campus Hub:** All 7 days (`SAT`, `SUN`, `MON`, `TUE`, `WED`, `THU`, `FRI`) are treated equally in `Asia/Dhaka` (UTC+6). Because teachers do not reliably follow a fixed weekly routine, the CR (or Admin) confirms each day's actual classes the night before via `DailySchedule` (`CONFIRMED` with classes, or `OFF_DAY` with optional reason; no record = `NOT_CONFIRMED`/empty). Students see Today and Tomorrow states immediately, with honest "Not confirmed yet" states and never unconfirmed template rows. A separate `Cohort.genericRoutine` stores the official semester routine reference photo and/or Google Drive PDF link with a clear reference-only note. Includes one-tap Copy for WhatsApp/Messenger and monthly Campus Functions calendar.
- **Notes & Previous Exam Questions (Google Drive Links Only):** No file uploads and no external storage buckets. Validated HTTPS Google Drive/Docs links (file, folder, doc, sheet, slides), academic filters, visibility scopes (`COHORT`, `DEPARTMENT`, `ALL_STUDENTS`) so senior past questions benefit junior batches, inline preview modal (`#list`/`#grid` toggle for folders), Download/Open in Drive actions, broken-link reporting, and clear CR sharing guidance ("Anyone with the link → Viewer").

### Phase 2 — Post-Launch Roadmap
- Installable PWA manifest + home-screen icons for hostel mobile convenience.
- Dedicated Textile Career & Study Resource Vault (CV/cover letter templates, LinkedIn checklists, SOP guides).
- Public Certificate Verification lookup (e.g., `/verify/CCS-2026-042`).
- Curated Textile & RMG Internship / Management Trainee Board + industrial tour sign-ups.
- Optional email notifications (Resend/SMTP) and `.ics` calendar export.

---

## 6. Non-Goals (Out of Scope for Phase 1)

- Direct file uploads, PDF/DOCX/image hosting inside MongoDB, or paid storage buckets (UploadThing/Cloudinary/R2 excluded by decision).
- Payments or automated bKash/Nagad gateway verification. Donations are voluntary manual transfers: visitors send money using real payment numbers added by an Admin, then submit transaction details for the club team to check and confirm in `/admin/donations`. Club membership is always free and automatic for approved STEC students.
- Native iOS/Android app store builds (responsive mobile-first web app first; PWA in Phase 2).
- Real-time chat/messaging inside the portal (students use Copy-for-WhatsApp/Messenger instead).
- Automated academic attendance tracking or CGPA calculators.
- Better Auth runtime OAuth/MCP provider plugin (not needed for this web app).

---

## 7. Key Success Metrics (Post-Launch)

- **Student Adoption:** ≥70% of active students per onboarded cohort verified and approved within 2 weeks of rollout.
- **Daily Retention:** Consistent weekday and weekend evening visits checking Tomorrow's classes and campus functions.
- **Zero Cross-Cohort Leaks:** 0 unauthorized reads/writes during multi-account QA across different departments/batches.
- **Link Reliability:** <5% unresolved "Report Access Issue" flags on Notes & Previous Exam Questions at any time.
- **Mobile Speed & Craft:** Clean first-paint readability on budget Android phones over hostel Wi-Fi; zero layout glitches across 360px–1440px viewports.
