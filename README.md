# Campaign planner

A prototype planner for **Connected University**. Marketing writes a brief, picks channel mix, generates ad / landing / form drafts, runs compliance checks, and launches a mock campaign. Admissions advisors can look, but they cannot use the planner.

## Demo

[Watch the demo](https://drive.google.com/file/d/1apVdUqtLGynLSVVX5vRCsN8zUWdDp_Pl/view?usp=sharing)

## Run locally

Needs Node.js 20+. Two terminals.

```bash
cd server && npm install && npm run dev
```

```bash
cd client && npm install && npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The Vite app proxies `/api` to the Express server on port 3001.

Tests: `cd server && npm test`

## Deploy (Render)

API and UI are both on Render.

**Web Service (API)** - root `server`, build `npm install && npm run build`, start `npm start`. Health: `https://campaign-planner-s1uw.onrender.com/api/health`.

**Static Site (UI)** - root `client`, build `npm install && npm run build`, publish `dist`. Production builds read `client/.env.production` (`VITE_API_URL` points at the Web Service). Local `npm run dev` leaves that unset and still uses the Vite `/api` proxy.

Plans in `db.json` reset when the free Web Service sleeps or redeploys. First request after idle can take ~30s.

## Demo users

Switch users in the header. Auth is the `x-user-id` header, not a real login.

| Name | Role | What happens |
| --- | --- | --- |
| Parship Chowdhury | marketing | Full planner |
| Alex Rivera | admissions | API returns 403; UI blocks the flow |

## How the product works

1. **Brief** - event, program, audience, registration goal, paid budget (INR).
2. **Recommendations** - paid mix (Meta, LinkedIn, Google Search, retargeting) plus unpaid (organic, email). Toggle campaigns, edit budgets, approve the plan (at least one campaign).
3. **Drafts** - template copy for each selected paid channel, plus a landing page and a registration form. Edit, regenerate, or approve each asset.
4. **Checks** - Google Search 30/90 character limits, no promised admission or outcomes, form must include `email_consent`. The UI can preview; approve and launch re-run on the server.
5. **Launch** - only when every asset is approved and the user sends `{ confirm: true }`. The plan stores a `live` snapshot. Launch is not reversible in this prototype.
6. **Audit** - append-only log of create / approve / edit / launch, with user, role, and timestamp.
7. **Chat** - optional panel that parses short commands and hits the same endpoints. Confirm before approve or launch.

Status: `draft` -> `plan_approved` -> `assets_drafted` -> `ready_to_launch` -> `launched`.

## Architecture

```mermaid
flowchart TB
  subgraph people["1. People"]
    M[Marketing]
    A[Admissions]
  end

  subgraph client["2. Client"]
    SW["Role switcher<br/>x-user-id"]
    W[Form wizard]
    CH[Chat side panel]
  end

  subgraph server["3. Server"]
    MW["requireUser + requireMarketing"]
    R["/api/plans"]
    REC[recommend]
    GEN[generator]
    G[gates]
    C[checks]
    AUD[audit]
  end

  subgraph store["4. Store"]
    SEED[SEED_USERS]
    DB["db.json - plans + audit"]
  end

  M --> SW
  A --> SW
  SW --> W
  SW --> CH
  W -->|"/api"| MW
  CH -->|"/api"| MW
  MW -->|"403"| A
  MW --> R
  MW --> SEED
  R --> REC
  R --> GEN
  R --> G
  R --> C
  R --> AUD
  R --> DB
  AUD --> DB
```

```mermaid
flowchart LR
  B[draft] --> P[plan_approved]
  P --> D[assets_drafted]
  D --> K[ready_to_launch]
  K --> X[launched]
```

## Data model

One embedded `CampaignPlan` document. No joins.

- **User** - `id`, `email`, `name`, `role` (`marketing` | `admissions`). Seeded in code, not in the JSON file.
- **Brief** - event type, program, title, datetime, audience, registration goal, paid budget.
- **ChannelOption** - channel, audience, reason, budget, cost per registration, selected.
- **Asset** - `ad` | `landing` | `form`, optional channel, content (`headline`, `description`, `body`, `fields`), `approved`.
- **AuditEvent** - `userId`, `role`, `action`, `planId`, optional `assetId`, `timestamp`.
- **LiveCampaign** - filled at launch: channel, kind, budget, headline.

Persistence is `server/data/db.json` (gitignored; created on first write). Writes are serialized in-process. This is not safe across multiple server instances.

## Decisions

Design choices are recorded in [ADR 01: foundation design](docs/01-foundation-design.md).

- **Vite + Express** Matches a small split client/server prototype.
- **JSON file, not a database.** Survives reload without Postgres or Docker.
- **Header impersonation** Fine for a demo; not production.
- **Templates only for copy.** `TextGenerator` is the seam; `TemplateGenerator` is the only implementation. An LLM adapter was skipped so the app runs offline with no API key.
- **Server-side gates and checks.** The client can show errors early; the API is the source of truth.
- **Chat is the second door.** Keyword parsing only, no LLM. Confirm before approve or launch.

## AI use

I built this in **Cursor**. I used **Grok 4.6** for planning, architecture, and harder coding. I used **Composer 2.5** for smaller, repetitive edits because it is cheaper on tokens.
