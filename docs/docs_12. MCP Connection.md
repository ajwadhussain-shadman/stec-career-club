# 12. MCP Connection Guide (OpenCode)

**Important Distinction:**  
This file configures **development-time Model Context Protocol (MCP) servers inside OpenCode** so your AI coding agent has accurate live documentation and safe dev-database visibility while you vibe code.  
It is **NOT** Better Auth's runtime `mcp()` OAuth provider plugin (our CCS web app does not need to act as an MCP server for end users in Phase 1).

---

## 1. OpenCode MCP Configuration Overview

OpenCode stores project MCP configuration in `opencode.jsonc` at the workspace root (following schema `https://opencode.ai/config.json`).

- **V2 Config Path Rule:** Define servers nested under **`mcp.servers.<server-name>`** (not directly under `mcp`).
- **CLI Helpers:** Use `opencode mcp add` (with `--url` for remote servers, optional `--global` for all projects) and `opencode mcp list` to inspect connection health.
- **Transport Types:**
  - `remote` — Streamable HTTP endpoint (requires absolute `url`; optional `headers`, `oauth`, `disabled`, `protocol`)
  - `local` — Stdio command runner (requires `command` array; optional `cwd`, `environment`, `disabled`, `protocol`)
- **Protocol Field:** Defaults to `auto` (probes `2026-07-28` revision and falls back to `legacy`); explicitly set `legacy` only for older local servers that stall on discovery probes.

---

## 2. Recommended MCP Servers for This Project

| Server Name | Type | Endpoint / Source | Why It Helps CCS Development | Safety Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Better Auth Docs** (`better-auth`) | Remote | `https://mcp.better-auth.com/mcp` | Official Better Auth documentation MCP—prevents outdated v1.x/NextAuth hallucinations during `auth.ts`, adapter, and client edits | Safe read-only docs |
| **Context7** (`context7`) | Remote | `https://mcp.context7.com/mcp` | Live up-to-date docs for Next.js App Router, Express v5/v4, Tailwind CSS, Mongoose, Zod, Motion (`motion/react`), and Embla Carousel | Safe read-only docs |
| **MongoDB Official MCP** (`mongodb`) *(Optional)* | Local / Dev | Official `mongodb-mcp-server` package | Lets OpenCode inspect dev collections, verify indexes, and debug Better Auth user documents in `ccs_stec` | **DEV M0 CLUSTER ONLY — Read-Only Role Recommended!** |

---

## 3. Recommended Setup Order

1. Start with **`better-auth`** and **`context7`** (zero credentials required, highest value for preventing API mistakes during Phase 0–5).
2. Run `opencode mcp list` to verify both remote servers connect cleanly before pasting Phase 0 into OpenCode.
3. Add the **MongoDB MCP** server *only* if you want OpenCode to inspect schema shapes directly while debugging—create a **separate read-only Atlas dev user** solely for MCP inspection.

---

## 4. Strict MCP Security Rules

1. **Never connect MCP to production:** Do not point any local or remote MCP server at the live club-owned Atlas cluster holding real student emails or IDs.
2. **Never commit credentials inside `opencode.jsonc`:** Reference environment variables locally rather than pasting Atlas connection strings or API tokens into Git-tracked config files. Add `opencode.jsonc` to `.gitignore` if any local secrets are referenced directly.
3. **Read-Only First:** If using MongoDB MCP for debugging, grant only `read` permissions so an agent hallucination cannot drop collections or overwrite `role` values.
4. **Keep `AGENTS.md` in Sync:** MCP gives OpenCode library accuracy, while `6. AGENTS.md` enforces project-specific rules (`SAT–FRI` equality, Drive-only links, anti-slop design bans). Always reference both.
