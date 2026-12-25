# AGENTS.md - Career Club STEC (CCS)

Instructions for every future AI session working in this repository.

## Mandatory Change Logging

1. **Read `CHANGES.md` first.** Before modifying an existing feature, read `CHANGES.md` so you understand prior decisions and do not revert them.
2. **Log every change before finishing.** Before ending any turn in which you create, edit, refactor, or delete code, config, or docs, add a new entry at the top of `## Changes` in `CHANGES.md` (newest first) using the exact entry format defined there:
   - **Date:** YYYY-MM-DD
   - **Scope:** `frontend` | `backend` | `docs` | `root`
   - **Summary:** Short one-line description of the change
   - **Files Changed:** List of modified/created/deleted files
   - **Reason:** Why this change was made (bug fix, requirement, architectural decision, or trade-off)
   - **Verification / Notes:** How it was tested or any follow-up needed
3. **Explain why, not just what.** Keep entries concise and focus the **Reason** field on *why* the change was made, not just repeating the diff.

## Project Context

- **Project:** Career Club STEC (CCS)
- **Docs:** Project documentation lives in `./docs/`.
- **Frontend:** Next.js app in `./frontend/` (port `3000`). Only `NEXT_PUBLIC_*` environment variables belong in `frontend/.env.local`; never put secrets there.
- **Backend:** Express + MongoDB + Better Auth API in `./backend/` (port `5000`). All secrets belong in `backend/.env` (use `backend/.env.example` as the committed template).
