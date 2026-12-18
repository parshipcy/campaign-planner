# ADR 01: Campaign planner foundation design

**Status:** Accepted  
**Date:** 2026-12-18

## Context

Build a Connected University campaign planner. The flow is: brief → recommendations → drafts → checks → launch, with roles and audit. We will ship the optional chat stretch. The LLM generator is undecided for now (no paid API budget).

## Decisions

1. **Stack: Vite React + Express (TypeScript).** We will keep the existing `client` / `server` split. We will not use Next.js or a monolith.

2. **JSON file store (`server/data/db.json`), not a database.** Data will survive reload. A file is enough for a prototype. We will gitignore the file; the store create it on first write.

3. **One embedded `CampaignPlan` document.** Brief, channel options, and assets will live on the plan. We will avoid joins. Status follow: `draft` → `plan_approved` → `assets_drafted` → `ready_to_launch` → `launched`.

4. **Header auth, two seed users.** `x-user-id` will identify the user. No use of JWT or OAuth. Users will come from code (`SEED_USERS`), not from the JSON file, so names and roles will not drift. Demo users are Parship Chowdhury (marketing) and Alex Rivera (admissions). We will use fictional `example.edu` addresses only.

5. **Roles enforced on the server.** Planner routes will use `requireUser` and `requireMarketing`. Admissions will get 403 on the API, not only a hidden UI. The UI role switcher will be for demo only.

6. **Append-only audit.** Create, approve, edit, and launch log `userId`, `role`, `action`, `planId`, optional `assetId`, and `timestamp`.

7. **Dev: Vite will proxy `/api` to port 3001.** The browser will talk same-origin `/api`.

8. **Text generation: one interface; templates will be required.** An LLM provider will stay optional and uncommitted. We may add it later only if a free key exists.

9. **Chat stretch.** After the form wizard works, add a chat panel that runs the same flow from plain language. Require confirm before every approval or launch. Chat will be another front door, not a second product.

10. **Checks and gates as shared server modules.** The UI can preview errors; approve and launch re-run validation on the server.

## Consequences

- Local setup will stay easy; no DB or identity provider.
- File writes will not be multi-instance or multi-user safe.
- Auth will be impersonation by header; acceptable for a demo, not production.
- Template copy will be predictable and work offline; quality will be limited vs an LLM.
- Chat will be extra UI and still hit the same server gates.
