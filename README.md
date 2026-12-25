# AIFlow Enterprise OS

[![CI](https://github.com/Pranav0331/AIFlow-Enterprise-OS/actions/workflows/ci.yml/badge.svg)](https://github.com/Pranav0331/AIFlow-Enterprise-OS/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Convex](https://img.shields.io/badge/Convex-1.52-EE342F?logo=convex&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

A multi-tenant enterprise operations platform built with React, Vite, TypeScript, Tailwind CSS, shadcn/ui, and Convex. Each company operates inside an isolated workspace with role-based dashboards (`admin`, `hr`, `manager`, `employee`), automated multi-agent request evaluation, configurable policies, real-time analytics, and Notion-backed audit logging.

---

## Table of Contents

- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment Setup](#environment-setup)
- [Usage & Routes](#usage--routes)
- [Testing & Verification](#testing--verification)
- [Security](#security)
- [Deployment](#deployment)
- [Internationalization (i18n)](#internationalization-i18n)
- [Troubleshooting](#troubleshooting)
- [OpenAI Codex & AI Agent Support](#openai-codex--ai-agent-support)
- [Roadmap](#roadmap)
- [Contributing & Governance](#contributing--governance)
- [License](#license)

---

## Key Features

- **Multi-Tenant Workspaces & CSPRNG Join Codes**: Companies are created via `/signup` with a unique 6–8 character join code generated with `crypto.getRandomValues()` (`convex/lib/codes.ts`). Employees self-register and join an existing company via `/join`. Every tenant-scoped query, mutation, and public action derives `tenantId` server-side from the authenticated user (`convex/lib/tenant.ts`), never from client input.
- **Role-Based Access Control (RBAC)**: Four roles (`admin`, `hr`, `manager`, `employee`) enforced on both the backend (`requireRole`, `verifyRequestAccess`) and frontend (`RoleProtectedRoute`, `RoleRedirect`):
  - **Admin**: Company access (join code rotation, destructive workspace deletion with session revocation), employee/HR/manager role management, departments, policies, requests, AI agent activity, analytics, and audit trail.
  - **HR**: Manage employees, departments, policies, and review/action tenant requests (excluding admin account modification/deactivation).
  - **Manager**: Personal employee self-service plus team overview, pending approvals (scoped to direct reports and same department; self-approval blocked), department requests, and review history.
  - **Employee**: Submit requests, track request status, view assigned profile/department/manager, and read active company policies.
- **Multi-Agent Request Evaluation Pipeline** (`convex/agentWorkflow.ts`): New requests trigger an asynchronous Convex internal action (`processRequestWorkflow`) that runs:
  1. **Policy Agent** — Evaluates requests against active company policies.
  2. **IT Agent** — Runs for `software`/`equipment` requests or descriptions referencing software, hardware, licenses, access, or systems.
  3. **Finance Agent** — Runs for financial requests (`expense`, `equipment`, `software`, `travel`, or any request with an `amount`) against department budgets.
  4. **System Synthesizer** — Detects disagreements across agents (`CONFLICT` when `APPROVE` coexists with `REJECT`/`FLAG`/`REVIEW`, otherwise `READY_FOR_REVIEW`) and routes the request to `manager_review`.
  - Uses Google Gemini (`gemini-1.5-flash`) via the `x-goog-api-key` header when `GEMINI_API_KEY` is configured on Convex; otherwise falls back to deterministic rule-based evaluation.
- **Real-Time Analytics** (`convex/analytics.ts`): Aggregates request counts by status and type, average approval time, policy compliance rate, AI evaluation/conflict counts, department and user counts, and company budget utilization.
- **Audit Trail & Notion Sync** (`convex/notion.ts`): Records tenant-scoped audit logs for key actions and schedules syncing request records via `internal.notion.syncRequestToNotionInternal`, with role-checked manual retry and bulk sync from `/admin/audit-trail`.
- **External Action Fulfillment (Backend Ready)** (`convex/externalActions.ts`): Defines `executeExternalAction` (RBAC-checked) and `executeExternalActionInternal`, gated to `approved` requests only, to route `software`/`equipment` to GitHub Issues, `travel`/`expense` to Slack webhooks, and `leave`/`other` to a Google Calendar webhook (marking unconfigured fallback runs explicitly as `(Simulated)`).

---

## Tech Stack

### Frontend
- **Framework**: [React](https://react.dev/) 19.2, [Vite](https://vite.dev/) 7.3, [TypeScript](https://www.typescriptlang.org/) 5.9
- **Routing**: [React Router DOM](https://reactrouter.com/) 7.18
- **Styling & UI**: [Tailwind CSS](https://tailwindcss.com/) 3.4, `tailwindcss-animate`, [shadcn/ui](https://ui.shadcn.com/) (49 components in `src/components/ui/`), [Lucide React](https://lucide.dev/), [Sonner](https://sonner.emilkowal.ski/)
- **Data & Forms**: [Convex React Client](https://docs.convex.dev/) 1.52, [TanStack React Query](https://tanstack.com/query) 5.99, [React Hook Form](https://react-hook-form.com/) 7.72, [Zod](https://zod.dev/) 4.6, [Recharts](https://recharts.org/) 3.8, [Framer Motion](https://www.framer.com/motion/) 12.38, `date-fns` 4.1
- **i18n**: [i18next](https://www.i18next.com/) 25.10, `react-i18next` 15.7, `i18next-http-backend`, `i18next-browser-languagedetector`
- **Analytics**: `@enter-pro/analytics-sdk`

### Backend & Services
- **Backend / Database**: [Convex](https://www.convex.dev/) 1.52 (queries, mutations, actions, internal actions, scheduler, HTTP router)
- **Authentication**: `@convex-dev/auth` 0.0.100 with the `Password` provider (`convex/auth.ts`, `convex/http.ts`); sessions stored in `sessionStorage` on the client
- **Optional External Integrations**: Google Gemini API (`gemini-1.5-flash`), Notion API (`2022-06-28`), GitHub REST API, Slack Incoming Webhooks, Google Calendar Webhook

### Testing & Tooling
- **Testing**: [Vitest](https://vitest.dev/) 5.1, `@vitest/coverage-v8`, [React Testing Library](https://testing-library.com/), `jsdom`, [Playwright](https://playwright.dev/) 1.66
- **Linting & Type-Checking**: ESLint 9.39, `typescript-eslint` 8.58, `tsc --noEmit`
- **CI/CD**: GitHub Actions (`.github/workflows/ci.yml`), Dependabot (`.github/dependabot.yml`)
- **Package Manager**: `pnpm` (lockfile v9; verified with `pnpm@11.16.0`)

---

## Architecture

```mermaid
flowchart TD
    Client["React + Vite Client\n(Role-Protected Dashboards)"]
    Auth["Convex Auth\n(Password Provider / HTTP Routes)"]
    ConvexAPI["Convex Queries, Mutations & Actions\n(requireRole / verifyRequestAccess)"]
    DB[("Convex Database\nusers, tenants, departments, policies,\nbudgets, requests, agents, auditLogs")]
    Workflow["Multi-Agent Workflow\n(internalAction: processRequestWorkflow)"]
    Gemini["Google Gemini 1.5 Flash\n(x-goog-api-key header / rule fallback)"]
    Notion["Notion API\n(internalAction: syncRequestToNotionInternal)"]
    Ext["External Actions\n(convex/externalActions.ts)\nGitHub / Slack / Google Calendar"]

    Client -->|HTTPS / WebSocket| Auth
    Client -->|useQuery / useMutation / useAction| ConvexAPI
    Auth --> DB
    ConvexAPI --> DB
    ConvexAPI -->|scheduler.runAfter| Workflow
    Workflow -->|Optional LLM Call + 10s timeout| Gemini
    Workflow -->|recordAgentStep| DB
    Workflow -->|scheduler.runAfter| Notion
    ConvexAPI -->|RBAC-checked manual / bulk sync| Notion
    Ext -.->|Backend ready; gated on status=approved| DB
```

### Convex Database Schema (`convex/schema.ts`)

| Table | Purpose | Indexes |
| --- | --- | --- |
| `...authTables` | Standard `@convex-dev/auth` tables (`authSessions`, etc.) | Managed by `@convex-dev/auth` |
| `users` | Auth identity + employee profile, role, department, manager, active/resigned flags | `email`, `phone`, `by_tenant`, `by_manager`, `by_department` |
| `tenants` | Company workspace (`name`, `joinCode`, `plan`, `createdAt`) | `by_join_code` |
| `departments` | Tenant departments with optional `headEmployeeId` | `by_tenant` |
| `policies` | Configurable JSON policy rules (`leave`, `expense`, `equipment`, `general`, etc.) | `by_tenant` |
| `budgets` | Department/tenant budget allocations and spend | `by_tenant` |
| `requests` | Workflow requests (`leave`, `expense`, `equipment`, `software`, `travel`, `other`), reasoning log, Notion sync & external action metadata | `by_tenant`, `by_employee`, `by_department`, `by_manager` |
| `agents` | Per-tenant AI agent status and last action | `by_tenant` |
| `auditLogs` | Tenant-scoped activity and decision log | `by_tenant` |

### Request Status Lifecycle

`pending` / `policy_review` → `finance_review` → `manager_review` → `approved` | `rejected` (and `completed` | `action_failed` for external action outcomes).

---

## Project Structure

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/      # Bug report & feature request YAML forms
│   ├── workflows/ci.yml     # Lint, typecheck, test+coverage, build & audit CI
│   ├── dependabot.yml       # Weekly npm & github-actions updates
│   └── PULL_REQUEST_TEMPLATE.md
├── convex/
│   ├── _generated/          # Convex generated types/API bindings
│   ├── lib/
│   │   ├── codes.ts         # CSPRNG 6–8 char company join code generator
│   │   ├── http.ts          # fetchWithTimeout (10s default)
│   │   ├── tenant.ts        # getCallerTenantId, requireUser, requireRole
│   │   └── validation.ts    # Repo slug, HTTPS webhook, amount, text & conflict helpers
│   ├── schema.ts            # Database schema and validators
│   ├── auth.ts              # @convex-dev/auth Password provider setup
│   ├── auth.config.ts       # Convex auth domain configuration (env-driven)
│   ├── http.ts              # HTTP router registering Convex Auth routes
│   ├── tenants.ts           # Company creation, join code rotation, workspace deletion
│   ├── join.ts              # Employee self-onboarding via join code
│   ├── users.ts             # Profiles, team queries, role updates, employee management
│   ├── departments.ts       # Department CRUD (unassigns members on delete)
│   ├── policies.ts          # Policy CRUD and active policy queries
│   ├── requests.ts          # Request creation, scoped queries, status updates
│   ├── agents.ts            # Agent list and recent reasoning decisions
│   ├── agentWorkflow.ts     # Async Policy → IT → Finance → Synthesizer pipeline
│   ├── analytics.ts         # Real-time KPI aggregations for admin/HR/manager
│   ├── auditLogs.ts         # Tenant-scoped audit log query
│   ├── notion.ts            # Notion sync (public RBAC wrapper + internal action)
│   └── externalActions.ts   # GitHub / Slack / Google Calendar fulfillment action
├── e2e/                     # Playwright smoke specs
├── public/locales/          # i18n JSON bundles (`en.json`, `zh-CN.json`)
├── src/
│   ├── components/          # auth/, dashboard/, system/, ui/ (49 shadcn/ui components)
│   ├── config/convex.ts     # Env-driven Convex URL resolution
│   ├── i18n/                # i18next initialization and helpers
│   ├── lib/                 # convexApi, convex client, requestUtils, teamNames, userUtils
│   ├── pages/               # landing, signup, login, join, admin, hr, manager, employee
│   ├── test/setup.ts        # Vitest + React Testing Library setup & jsdom polyfills
│   ├── analytics.ts         # @enter-pro/analytics-sdk bootstrap
│   ├── App.tsx              # Providers and router setup
│   ├── main.tsx             # Entry point
│   └── router.tsx           # Route definitions and role guards
├── tests/                   # Vitest unit, integration & component tests
├── AGENTS.md                # OpenAI Codex / AI agent repository guide
├── CHANGELOG.md             # Release history
├── CODE_OF_CONDUCT.md       # Contributor Covenant v2.1
├── CONTRIBUTING.md          # Contributor onboarding & PR guide
├── GOVERNANCE.md            # Project governance & decision process
├── LICENSE                  # MIT License
├── SECURITY.md              # Vulnerability reporting & security architecture
├── SUPPORT.md               # Help resources & common setup issues
├── playwright.config.ts     # Playwright configuration
├── vitest.config.ts         # Vitest + v8 coverage configuration
└── vite.config.ts           # Vite config (port 8080, `@` → `./src`)
```

---

## Prerequisites

- **Node.js**: v22 LTS recommended (matches CI)
- **pnpm**: v9+ (repository uses `lockfileVersion: '9.0'`; verified with `pnpm@11.16.0`)
- **Convex Account & CLI**: Required for running or deploying the backend (`npx convex dev`)

---

## Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/Pranav0331/AIFlow-Enterprise-OS.git
   cd AIFlow-Enterprise-OS
   ```

2. Install dependencies:

   ```bash
   pnpm install
   ```

3. Copy the example environment file:

   ```bash
   cp .env.example .env.local
   ```

4. Authenticate and start your Convex backend (generates `convex/_generated/` and populates `CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` in `.env.local`):

   ```bash
   npx convex login
   npx convex dev
   ```

5. In a separate terminal, start the Vite dev server on `http://localhost:8080`:

   ```bash
   pnpm dev
   ```

---

## Environment Setup

### Frontend Variables (`.env.local`)

Never commit `.env.local` (ignored by `*.local` in `.gitignore`).

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_CONVEX_URL` | Yes | Convex deployment URL (`https://<your-deployment>.convex.cloud`) |
| `VITE_ENTER_ANALYTICS_ENABLED` | Optional | Enable/disable Enter analytics SDK |
| `VITE_ENTER_ANALYTICS_TOKEN` | Optional | Analytics SDK token |
| `VITE_ENTER_PROJECT_ID` | Optional | Analytics project ID |
| `VITE_ENTER_ANALYTICS_ENDPOINT` | Optional | Analytics endpoint (`https://api.enter.pro` in `.env.example`) |
| `VITE_ENTER_ANALYTICS_DEFINITIONS_ENDPOINT` | Optional | Optional JSON endpoint for event definitions |
| `VITE_ENTER_ANALYTICS_DEBUG` | Optional | Toggle analytics debug logging |

### Convex Backend Variables

Configure via the [Convex Dashboard](https://dashboard.convex.dev/) or `npx convex env set <KEY> <VALUE>`:

| Variable | Required | Used By | Purpose |
| --- | --- | --- | --- |
| `CONVEX_SITE_URL` | Yes (for auth) | `convex/auth.config.ts` | Auth provider domain (`https://<your-deployment>.convex.site`) |
| `GEMINI_API_KEY` | Optional | `convex/agentWorkflow.ts` | Enables Gemini `gemini-1.5-flash` evaluations (falls back to deterministic rules if unset) |
| `NOTION_API_KEY` | Optional | `convex/notion.ts` | Notion integration secret for audit trail page creation/updates |
| `NOTION_DATABASE_ID` | Optional | `convex/notion.ts` | Target Notion database ID |
| `GITHUB_TOKEN` | Optional | `convex/externalActions.ts` | GitHub PAT for creating IT provisioning issues |
| `GITHUB_REPO` | Optional | `convex/externalActions.ts` | Target repository in `owner/repo` format (validated before API calls) |
| `SLACK_WEBHOOK_URL` | Optional | `convex/externalActions.ts` | HTTPS Slack webhook URL for approved `travel`/`expense` notifications |
| `GOOGLE_CALENDAR_WEBHOOK_URL` | Optional | `convex/externalActions.ts` | HTTPS webhook endpoint for approved `leave`/`other` events |

### Notion Database Properties (Optional)

`Name` (title), `Request ID` (rich text), `Employee` (rich text), `Department` (rich text), `Type` (select), `Status` (select), `Policy Decision` (select), `Policy Reason` (rich text), `Finance Decision` (select), `Finance Reason` (rich text), `AI Conflict` (rich text), `Manager Decision` (select), `Manager Reason` (rich text), `Submitted At` (date), `Last Updated` (date), and `Amount` (number, when present).

---

## Usage & Routes

### Scripts (`package.json`)

| Command | Description |
| --- | --- |
| `pnpm dev` | Starts Vite dev server on port `8080` |
| `pnpm build` | Development-mode Vite build (`dist/`) |
| `pnpm build:prod` | Production Vite build (`dist/`) |
| `pnpm lint` | Runs ESLint across TypeScript/TSX files |
| `pnpm typecheck` | Runs `tsc --noEmit` |
| `pnpm check` | Runs `pnpm lint && pnpm typecheck` |
| `pnpm test` | Runs Vitest unit, integration, and component tests |
| `pnpm test:coverage` | Runs Vitest with v8 coverage report |
| `pnpm test:e2e` | Runs Playwright E2E smoke tests (`e2e/`) |
| `pnpm preview` | Serves `dist/` locally |

### Routes (`src/router.tsx`)

| Scope | Paths |
| --- | --- |
| **Public** | `/`, `/signup`, `/login`, `/join`, `/redirect` |
| **Admin** | `/admin`, `/admin/company-access`, `/admin/employees`, `/admin/hr`, `/admin/managers`, `/admin/departments`, `/admin/policies`, `/admin/requests`, `/admin/agents`, `/admin/analytics`, `/admin/audit-trail` |
| **HR** | `/hr`, `/hr/employees`, `/hr/departments`, `/hr/requests`, `/hr/policies` |
| **Manager** | `/manager`, `/manager/new-request`, `/manager/my-requests`, `/manager/request-status`, `/manager/my-profile`, `/manager/policies`, `/manager/team-requests`, `/manager/pending-approvals`, `/manager/request-history` |
| **Employee** | `/employee`, `/employee/new-request`, `/employee/my-requests`, `/employee/request-status`, `/employee/my-profile`, `/employee/policies` |

---

## Testing & Verification

Run the automated test suite and static checks:

```bash
pnpm lint
pnpm typecheck
pnpm test:coverage
pnpm build:prod
```

Verified on `v1.0.0`:
- **Vitest**: 5 test files, **50 passed / 0 failed** (covering `convex/lib/*`, auth/RBAC/tenant isolation, CRUD handlers, multi-agent workflow, Notion sync, external actions, frontend utilities, route guards, `RequestsTable`, `NewRequestForm`, `Login`, and `Signup` with mocked external `fetch` calls).
- **Coverage (v8 across configured core modules)**: **91.90% Statements | 78.78% Branches | 92.26% Functions | 94.96% Lines** (`convex/lib/*`, `convex/departments.ts`, `src/components/auth/*`, and `src/lib/*` at 100%).
- **Playwright**: Smoke specs defined in `e2e/app.spec.ts` (`npx playwright install chromium && pnpm test:e2e`).

---

## Security

See [`SECURITY.md`](./SECURITY.md) for vulnerability reporting instructions and architecture details.

- Production dependency audit (`pnpm audit --prod --audit-level=high`) passes with **0 critical** and **0 high** vulnerabilities.
- GitHub Actions runs lint, typecheck, tests with coverage, production build, and `pnpm audit --prod --audit-level=high` on pushes and pull requests to `main`.

---

## Deployment

1. **Deploy Convex backend**:

   ```bash
   npx convex deploy
   ```

   Configure `CONVEX_SITE_URL` and any optional integration keys on the production Convex deployment.

2. **Build and host the frontend**:

   ```bash
   pnpm build:prod
   ```

   Serve `dist/` on any static host with SPA fallback routing to `index.html`, providing `VITE_CONVEX_URL` at build time.

---

## Internationalization (i18n)

Configured with `i18next`, `react-i18next`, `i18next-http-backend`, and `i18next-browser-languagedetector`:
- Manifest: [`i18n.config.json`](./i18n.config.json) (`en` fallback, `zh-CN`).
- Bundles: `public/locales/en.json` and `public/locales/zh-CN.json`.
- Switcher UI: `src/components/language-switcher.tsx`.

---

## Troubleshooting

- **App shows `ConvexSetupNotice`**: `VITE_CONVEX_URL` is missing from `.env.local`. Run `npx convex dev` or set `VITE_CONVEX_URL` to your Convex cloud URL.
- **Sign-up/login fails after configuring Convex**: Ensure `CONVEX_SITE_URL` is set on your Convex deployment and matches its `.convex.site` domain.
- **Notion sync reports `failed`**: Confirm `NOTION_API_KEY` and `NOTION_DATABASE_ID` are set in Convex env vars and your database includes the documented properties.
- **AI agents do not call Gemini**: `GEMINI_API_KEY` is optional; when unset or failing, the workflow uses deterministic rule-based evaluation.
- **pnpm lockfile or workspace errors**: Ensure you are using pnpm 9+ (verified with `pnpm@11.16.0`).

---

## OpenAI Codex & AI Agent Support

This repository includes [`AGENTS.md`](./AGENTS.md) with repository architecture, coding conventions, mandatory security constraints, verification commands, and workflows for AI coding agents such as OpenAI Codex (bug fixes, PR review, issue triage, test generation, security reviews, and release maintenance).

The application continues to use Google Gemini (`gemini-1.5-flash`) with a zero-cost rule-based fallback; no paid dependencies are required.

---

## Roadmap

- Migrate frontend call sites from `src/lib/convexApi.ts` (`anyApi`) to generated `convex/_generated/api` types for end-to-end type safety.
- Wire `executeExternalAction` into manager/admin approval controls with explicit confirmation UI and status feedback.
- Add per-employee leave balance tracking and policy-driven allowance synchronization.
- Expand Playwright E2E coverage with an authenticated mock backend flow and run it in CI.
- Enable TypeScript `strict: true` incrementally in `tsconfig.app.json`.
- Complete i18n translation coverage across all dashboard pages.

---

## Contributing & Governance

- Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) before opening a pull request.
- Review [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md), [`GOVERNANCE.md`](./GOVERNANCE.md), [`SUPPORT.md`](./SUPPORT.md), and [`CHANGELOG.md`](./CHANGELOG.md).
- Coding guidelines live in [`CodeGuideline.md`](./CodeGuideline.md).

---

## License

This project is licensed under the MIT License — see [`LICENSE`](./LICENSE) for details.
