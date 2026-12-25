# 7. Career Club STEC (CCS) — Web Platform

Official website and private role-based student portal for **Career Club STEC (CCS)** at **Sylhet Textile Engineering College (STEC)** — a public, **BUTEX-affiliated** undergraduate textile engineering college in South Surma, Sylhet, Bangladesh.

*(Note: STEC here refers strictly to Sylhet Textile Engineering College—not Shyamoli Textile Engineering College in Dhaka and not the neighboring diploma-level Sylhet Textile Institute.)*

---

## Highlights

- **Minimal Editorial Public Website:** Monochrome white/alabaster canvas with `#111110` charcoal-black buttons, `Instrument Sans` + `Inter` typography, smooth transparent-crossfade slideshows, and higher-contrast cinema-blur card/lightbox modals.
- **Google-First Better Auth Onboarding:** Sign in with personal Google accounts → select Department, Batch & Student ID → CR/Admin approval gate.
- **7-Day Equal Student Portal (`SAT–FRI`):** Built strictly in `Asia/Dhaka` (UTC+6). Friday and Saturday are treated identically to Sunday–Thursday—supporting scheduled classes, weekend seminars, explicit Off-Days, extra classes, room swaps, and one-tap Copy for WhatsApp/Messenger.
- **Role-Based CR & Admin Consoles:** Cohort-scoped CR workspace (routine editor, off-days, student approval queue, Drive resources, notices) + Super Admin console (cohort lifecycle, CR handover, membership queue, public CMS, immutable Audit Log).
- **Notes & Previous Exam Questions (Google Drive Only):** Clean academic filtering, cohort/department/all-student visibility rules, inline Drive previews with `#list`/`#grid` folder toggle, fallback links, and broken-link reporting—zero external storage buckets required.

---

## Workspace Structure

- **`backend/`** — Node.js + Express (ESM, TypeScript), MongoDB Atlas (Mongoose), Better Auth (`@better-auth/mongo-adapter`), Zod validation.
- **`frontend/`** — Next.js App Router (TypeScript), Tailwind CSS, Motion for React (`motion/react`), Embla Carousel.
- **`docs/`** — Complete product, design, architecture, security, MCP, QA, and debugging documentation.

---

## Documentation Index

| # | File | Contents |
| :--- | :--- | :--- |
| 1 | `1. PRD.md` | Goals, college identity, RBAC matrix, features & roadmap |
| 2 | `2. DESIGN.md` | Locked palette, `Instrument Sans` + `Inter`, cinema-blur motion & anti-slop rules |
| 3 | `3. ARCHITECTURE.md` | Split-folder system design, folder trees & data flow |
| 4 | `4. DATABASE.md` | MongoDB Atlas collections, constraints & indexing |
| 5 | `5. API.md` | Complete REST + Better Auth API contract |
| 6 | `6. AGENTS.md` | Strict rules for OpenCode / AI coding agents |
| 7 | `7. Readme.md` | Project overview (this file) |
| 8 | `8. Project Implementation.md` | Phased build roadmap & page/component breakdown |
| 9 | `9. Setup.md` | Accounts, env templates, local run & deployment guide |
| 10 | `10. Feature Development.md` | Acceptance criteria for every module |
| 11 | `11. Authentication & Security.md` | Better Auth, RBAC, CORS, Drive URL hardening |
| 12 | `12. MCP Connection.md` | OpenCode MCP setup (Better Auth docs, Context7, MongoDB) |
| 13 | `13. Integrations.md` | Google OAuth, Atlas, Drive links, Motion, Embla, Fonts |
| 14 | `14. Testing & QA.md` | 3-account RBAC matrix, weekend edge cases & visual QA |
| 15 | `15. Debugging.md` | Symptom → cause → fix playbook |

---

## Quick Start Summary

Follow `9. Setup.md` for full step-by-step instructions:
1. Create free **MongoDB Atlas M0** cluster and **Google Cloud OAuth** credentials (use personal Gmail for dev; swap to the official CCS club email for production).
2. Populate `backend/.env` and `frontend/.env.local` from their `.env.example` templates.
3. Point Google OAuth's authorized redirect URI to the **backend** callback (`/api/auth/callback/google`), not the frontend port.
4. Start both `backend/` (port `5000`) and `frontend/` (port `3000`) in separate terminals.
5. Verify auth health and sign in with your configured `SEED_ADMIN_EMAIL`.

---

## Handover Note for Future Executive Committees

Before transferring ownership from the developer to a new CCS committee:
- Ensure MongoDB Atlas Organization, Google Cloud project, GitHub repo, and hosting are owned by the **official club email** (2FA enabled).
- Remove former developers from collaborator/IAM roles.
- Rotate `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_SECRET`, and Atlas database credentials.
- Reassign `crUserId` on cohorts for new semesters—never delete historical cohorts.
