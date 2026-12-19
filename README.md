# AIFlow Enterprise OS

![React](https://img.shields.io/badge/React-19.1-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7.1-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Convex](https://img.shields.io/badge/Convex-1.42-EE342F?logo=convex&logoColor=white)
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
- [Checks & Verification](#checks--verification)
- [Deployment](#deployment)
- [Internationalization (i18n)](#internationalization-i18n)
- [Implementation Notes](#implementation-notes)
- [License](#license)

---

## Key Features

- **Multi-Tenant Workspaces & Join Codes**: Companies are created via `/signup` with a unique 6–8 character join code (`convex/lib/codes.ts`). Employees self-register and join an existing company via `/join`. Every tenant-scoped query and mutation derives `tenantId` server-side from the authenticated user (`convex/lib/tenant.ts`), never from client input.
- **Role-Based Access Control (RBAC)**: Four roles (`admin`, `hr`, `manager`, `employee`) enforced on both the backend (`requireRole`) and frontend (`RoleProtectedRoute`, `RoleRedirect`).
  - **Admin**: Company access (join code rotation, destructive workspace deletion with session revocation), employee/HR/manager role management, departments, policies, requests, AI agent activity, analytics, and audit trail.
  - **HR**: Manage employees, departments, policies, and review/action tenant requests.
  - **Manager**: Personal employee self-service plus team overview, pending approvals, department requests, and review history.
  - **Employee**: Submit requests, track request status, view assigned profile/department/manager, and read active company policies.
- **Multi-Agent Request Evaluation Pipeline** (`convex/agentWorkflow.ts`): New requests trigger an asynchronous Convex internal action (`processRequestWorkflow`) that runs:
  1. **Policy Agent** — Evaluates requests against active company policies.
  2. **IT Agent** — Runs for `software`/`equipment` requests or descriptions referencing software, hardware, licenses, access, or systems.
  3. **Finance Agent** — Runs for financial requests (`expense`, `equipment`, `software`, `travel`, or any request with an `amount`) against department budgets.
  4. **System Synthesizer** — Detects disagreements across agents (`CONFLICT` vs. `READY_FOR_REVIEW`) and routes the request to `manager_review`.
  - Uses Google Gemini (`gemini-1.5-flash`) when `GEMINI_API_KEY` is configured on Convex; otherwise falls back to deterministic rule-based evaluation.
- **Real-Time Analytics** (`convex/analytics.ts`): Aggregates request counts by status and type, average approval time, policy compliance rate, AI evaluation/conflict counts, department and user counts, and company budget utilization.
- **Audit Trail & Notion Sync** (`convex/notion.ts`): Records tenant-scoped audit logs for key actions and schedules syncing request records (including agent decisions and manager outcomes) to a Notion database, with manual single-record retry and bulk sync from `/admin/audit-trail`.
- **External Action Fulfillment (Backend Ready)** (`convex/externalActions.ts`): Defines `executeExternalAction`, gated to `approved` requests only, to route `software`/`equipment` to GitHub Issues, `travel`/`expense` to Slack webhooks, and `leave`/`other` to a Google Calendar webhook (with simulated fallback responses when credentials are absent).

---

## Tech Stack

### Frontend
- **Framework**: [React](https://react.dev/) 19.1, [Vite](https://vite.dev/) 7.1, [TypeScript](https://www.typescriptlang.org/) 5.9
- **Routing**: [React Router DOM](https://reactrouter.com/) 7.8
- **Styling & UI**: [Tailwind CSS](https://tailwindcss.com/) 3.4, `tailwindcss-animate`, [shadcn/ui](https://ui.shadcn.com/) (49 components in `src/components/ui/` built on Radix UI primitives), [Lucide React](https://lucide.dev/), [Sonner](https://sonner.emilkowal.ski/)
- **Data & Forms**: [Convex React Client](https://docs.convex.dev/) 1.42, [TanStack React Query](https://tanstack.com/query) 5.86, [React Hook Form](https://react-hook-form.com/) 7.62, [Zod](https://zod.dev/) 4.1, [Recharts](https://recharts.org/) 3.1, [Framer Motion](https://www.framer.com/motion/) 12.23, `date-fns` 4.1
- **i18n**: [i18next](https://www.i18next.com/) 25.5, `react-i18next` 15.7, `i18next-http-backend`, `i18next-browser-languagedetector`
- **Analytics**: `@enter-pro/analytics-sdk`

### Backend & Services
- **Backend / Database**: [Convex](https://www.convex.dev/) 1.42 (queries, mutations, actions, internal actions, scheduler, HTTP router)
- **Authentication**: `@convex-dev/auth` 0.0.94 with the `Password` provider (`convex/auth.ts`, `convex/http.ts`); sessions stored in `sessionStorage` on the client
- **External Integrations (optional, server-side env vars)**:
  - Google Gemini API (`gemini-1.5-flash`) for AI agent evaluation
  - Notion API (`Notion-Version: 2022-06-28`) for audit trail sync
  - GitHub REST API, Slack Incoming Webhooks, Google Calendar Webhook (`convex/externalActions.ts`)

### Tooling
- **Linting & Type-Checking**: ESLint 9.34, `typescript-eslint` 8.42, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `tsc --noEmit`
- **Package Management**: `pnpm` (`pnpm-lock.yaml`; scripts in `package.json` reference `pnpm`)

---

## Architecture

```mermaid
flowchart TD
    Client["React + Vite Client\n(Role-Protected Dashboards)"]
    Auth["Convex Auth\n(Password Provider / HTTP Routes)"]
    ConvexAPI["Convex Queries, Mutations & Actions\n(Tenant-Isolated via requireRole / getCallerTenantId)"]
    DB[("Convex Database\nusers, tenants, departments, policies,\nbudgets, requests, agents, auditLogs")]
    Workflow["Multi-Agent Workflow\n(convex/agentWorkflow.ts)"]
    Gemini["Google Gemini 1.5 Flash\n(fallback: rule-based evaluation)"]
    Notion["Notion API\n(convex/notion.ts)"]
    Ext["External Actions\n(convex/externalActions.ts)\nGitHub / Slack / Google Calendar"]

    Client -->|HTTPS / WebSocket| Auth
    Client -->|useQuery / useMutation / useAction| ConvexAPI
    Auth --> DB
    ConvexAPI --> DB
    ConvexAPI -->|scheduler.runAfter| Workflow
    Workflow -->|Optional LLM Call| Gemini
    Workflow -->|recordAgentStep| DB
    Workflow -->|scheduler.runAfter| Notion
    ConvexAPI -->|manual / bulk sync| Notion
    Ext -.->|Defined; gated on status=approved| DB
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
├── convex/
│   ├── _generated/          # Convex generated types/API bindings (regenerated by `npx convex dev`)
│   ├── lib/
│   │   ├── codes.ts         # Unique 6–8 char company join code generator
│   │   └── tenant.ts        # getCallerTenantId, requireUser, requireRole helpers
│   ├── schema.ts            # Database schema and validators
│   ├── auth.ts              # @convex-dev/auth Password provider setup
│   ├── auth.config.ts       # Convex auth domain configuration
│   ├── http.ts              # HTTP router registering Convex Auth routes
│   ├── tenants.ts           # Company creation, join code rotation, workspace deletion
│   ├── join.ts              # Employee self-onboarding via join code
│   ├── users.ts             # Profiles, team queries, role updates, employee management
│   ├── departments.ts       # Department CRUD (unassigns members on delete)
│   ├── policies.ts          # Policy CRUD and active policy queries
│   ├── requests.ts          # Request creation, scoped queries, status updates, reasoning logs
│   ├── agents.ts            # Agent list and recent reasoning decisions
│   ├── agentWorkflow.ts     # Async Policy -> IT -> Finance -> Synthesizer pipeline
│   ├── analytics.ts         # Real-time KPI aggregations for admin/HR/manager
│   ├── auditLogs.ts         # Tenant-scoped audit log query
│   ├── notion.ts            # Notion database sync and audit trail query
│   └── externalActions.ts   # GitHub / Slack / Google Calendar fulfillment action
├── public/
│   └── locales/             # i18n JSON bundles (`en.json`, `zh-CN.json`)
├── src/
│   ├── components/
│   │   ├── auth/            # ProtectedRoute, RoleProtectedRoute, RoleRedirect
│   │   ├── dashboard/       # Shared layouts, nav config, managers, tables, forms
│   │   ├── system/          # ConvexSetupNotice fallback when CONVEX_URL is empty
│   │   ├── ui/              # 49 shadcn/ui components
│   │   └── language-switcher.tsx
│   ├── config/convex.ts     # Convex deployment URL resolution
│   ├── i18n/                # i18next initialization and helpers
│   ├── lib/                 # Convex client, untyped `anyApi` wrapper, utilities
│   ├── pages/
│   │   ├── landing/         # Marketing landing page (`/`)
│   │   ├── signup/          # Company creation (`/signup`)
│   │   ├── login/           # Sign in (`/login`)
│   │   ├── join/            # Join company with code (`/join`)
│   │   ├── admin/           # Admin workspace pages
│   │   ├── hr/              # HR workspace pages
│   │   ├── manager/         # Manager workspace pages
│   │   ├── employee/        # Employee workspace pages
│   │   └── dashboard/       # Legacy placeholder pages (not mounted in router)
│   ├── analytics.ts         # @enter-pro/analytics-sdk bootstrap
│   ├── App.tsx              # Providers (ConvexAuth, React Query, Router, Tooltip, Toasters)
│   ├── main.tsx             # Application entry point
│   └── router.tsx           # Route definitions and role guards
├── .env.example             # Sample frontend analytics environment variables
├── components.json          # shadcn/ui configuration
├── eslint.config.js         # ESLint flat config
├── i18n.config.json         # Supported languages manifest
├── LICENSE                  # MIT License
├── tailwind.config.ts       # Tailwind theme configuration
├── tsconfig.json            # Root TypeScript config
└── vite.config.ts           # Vite config (port 8080, `@` -> `./src`)
```

---

## Prerequisites

- **Node.js**: Active LTS release (e.g., Node.js 20 or 22)
- **pnpm**: Package manager used in `package.json` scripts (`package.json` pins `"pnpm": "8.6.12"` in `devDependencies`)
- **Convex Account & CLI**: Required to run or deploy the backend (`npx convex dev`)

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

3. Copy the example environment file for local frontend settings:

   ```bash
   cp .env.example .env.local
   ```

4. Authenticate and start your Convex backend (this also generates `convex/_generated/` and populates Convex variables in `.env.local`):

   ```bash
   npx convex login
   npx convex dev
   ```

5. In a separate terminal, start the Vite development server:

   ```bash
   pnpm dev
   ```

   Per [`vite.config.ts`](./vite.config.ts), the dev server binds to `::` on **port 8080** (`http://localhost:8080`).

---

## Environment Setup

### Frontend Variables (`.env.local`)

Vite exposes variables prefixed with `VITE_`. Never commit `.env.local` or secrets (it is ignored by `*.local` in `.gitignore`).

| Variable | Purpose | Source |
| --- | --- | --- |
| `VITE_CONVEX_URL` | Convex deployment URL (`https://<your-deployment>.convex.cloud`) | `src/config/convex.ts` |
| `VITE_ENTER_ANALYTICS_ENABLED` | Enable/disable Enter analytics SDK | `.env.example` |
| `VITE_ENTER_ANALYTICS_TOKEN` | Analytics SDK token | `.env.example` |
| `VITE_ENTER_PROJECT_ID` | Analytics project ID | `.env.example` |
| `VITE_ENTER_ANALYTICS_ENDPOINT` | Analytics ingestion endpoint (defaults to `https://api.enter.pro` in `.env.example`) | `.env.example` |
| `VITE_ENTER_ANALYTICS_DEFINITIONS_ENDPOINT` | Optional JSON endpoint for event definitions | `src/analytics.ts` |
| `VITE_ENTER_ANALYTICS_DEBUG` | Toggle analytics debug logging (`true`/`false`) | `.env.example` |

`CONVEX_DEPLOYMENT` is also written to `.env.local` by `npx convex dev` for CLI targeting.

> **Fallback behavior**: `src/config/convex.ts` and `convex/auth.config.ts` include fallback Convex URLs when `VITE_CONVEX_URL` or `CONVEX_SITE_URL` are not set. Always configure your own deployment URLs in `.env.local` and Convex environment variables for your workspace.

### Convex Backend Variables

Set these in the [Convex Dashboard](https://dashboard.convex.dev/) or via `npx convex env set <KEY> <VALUE>`:

| Variable | Required | Used By | Purpose |
| --- | --- | --- | --- |
| `CONVEX_SITE_URL` | Recommended | `convex/auth.config.ts` | Auth provider domain matching your Convex site URL (`https://<your-deployment>.convex.site`) |
| `GEMINI_API_KEY` | Optional | `convex/agentWorkflow.ts` | Enables Gemini `gemini-1.5-flash` evaluations (also checks `GEMINI_KEY` and `CONVEX_GEMINI_API_KEY`). Falls back to deterministic rules if unset. |
| `NOTION_API_KEY` | Optional | `convex/notion.ts` | Notion integration secret for audit trail page creation/updates |
| `NOTION_DATABASE_ID` | Optional | `convex/notion.ts` | Target Notion database ID for synced request records |
| `GITHUB_TOKEN` | Optional | `convex/externalActions.ts` | GitHub PAT for creating IT provisioning issues on approved `software`/`equipment` requests |
| `GITHUB_REPO` | Optional | `convex/externalActions.ts` | Target repository in `owner/repo` format (defaults to `acme-corp/workspace-it`) |
| `SLACK_WEBHOOK_URL` | Optional | `convex/externalActions.ts` | Slack webhook URL for approved `travel`/`expense` notifications |
| `GOOGLE_CALENDAR_WEBHOOK_URL` | Optional | `convex/externalActions.ts` | Webhook endpoint for approved `leave`/`other` calendar events |

### Notion Database Properties (if enabling Notion Sync)

When syncing to Notion, `convex/notion.ts` writes these properties to your database:

`Name` (title), `Request ID` (rich text), `Employee` (rich text), `Department` (rich text), `Type` (select), `Status` (select), `Policy Decision` (select), `Policy Reason` (rich text), `Finance Decision` (select), `Finance Reason` (rich text), `AI Conflict` (rich text), `Manager Decision` (select), `Manager Reason` (rich text), `Submitted At` (date), `Last Updated` (date), and `Amount` (number, when present).

---

## Usage & Routes

### Scripts (`package.json`)

| Command | Action |
| --- | --- |
| `pnpm dev` | Starts Vite dev server on port `8080` |
| `pnpm build` | Runs `NODE_ENV=development vite build --mode development` (outputs to `dist/`) |
| `pnpm build:prod` | Runs production Vite build (`vite build`, outputs to `dist/`) |
| `pnpm preview` | Serves the built `dist/` bundle locally |
| `pnpm lint` | Runs `eslint .` across TypeScript/TSX files |
| `pnpm check` | Runs `pnpm lint && pnpm exec tsc --noEmit` |
| `pnpm pInstall` | Alias for `pnpm install` |

### Application Routes (`src/router.tsx`)

| Scope | Paths |
| --- | --- |
| **Public** | `/`, `/signup`, `/login`, `/join`, `/redirect` |
| **Admin** | `/admin`, `/admin/company-access`, `/admin/employees`, `/admin/hr`, `/admin/managers`, `/admin/departments`, `/admin/policies`, `/admin/requests`, `/admin/agents`, `/admin/analytics`, `/admin/audit-trail` |
| **HR** | `/hr`, `/hr/employees`, `/hr/departments`, `/hr/requests`, `/hr/policies` |
| **Manager** | `/manager`, `/manager/new-request`, `/manager/my-requests`, `/manager/request-status`, `/manager/my-profile`, `/manager/policies`, `/manager/team-requests`, `/manager/pending-approvals`, `/manager/request-history` |
| **Employee** | `/employee`, `/employee/new-request`, `/employee/my-requests`, `/employee/request-status`, `/employee/my-profile`, `/employee/policies` |

---

## Checks & Verification

This repository does not currently include an automated test suite or `test` script in `package.json`. Run type-checking and linting with:

```bash
# TypeScript type-check
pnpm exec tsc --noEmit

# ESLint check
pnpm lint

# Combined lint + type-check
pnpm check
```

---

## Deployment

Frontend and backend deploy independently:

1. **Deploy Convex backend**:

   ```bash
   npx convex deploy
   ```

   Ensure `CONVEX_SITE_URL` and any optional integration keys (`GEMINI_API_KEY`, `NOTION_API_KEY`, `NOTION_DATABASE_ID`, etc.) are configured on the production Convex deployment.

2. **Build the frontend**:

   ```bash
   pnpm build:prod
   ```

   Deploy the generated `dist/` directory to any static host (with SPA fallback routing to `index.html`) and set `VITE_CONVEX_URL` to your production Convex URL at build time.

3. **Preview build locally**:

   ```bash
   pnpm preview
   ```

See [`convex/README.md`](./convex/README.md) for additional notes on the Convex directory layout.

---

## Internationalization (i18n)

Browser-side i18n is configured using `i18next`, `react-i18next`, `i18next-http-backend`, and `i18next-browser-languagedetector`:

- **Manifest**: [`i18n.config.json`](./i18n.config.json) defines `en` (English, fallback) and `zh-CN` (简体中文).
- **Translation bundles**: `public/locales/en.json` and `public/locales/zh-CN.json` (flat dotted keys with both `keySeparator` and `nsSeparator` disabled).
- **Runtime**: `src/i18n/config.ts` loads locale JSON files from `public/locales/{{lng}}.json`, detects language from `cookie` → `navigator` → `htmlTag`, persists to the `i18next` cookie, and syncs `<html lang>` and `<html dir>`.
- **UI**: `src/components/language-switcher.tsx`.

---

## Implementation Notes

- **Untyped Convex API wrapper**: Frontend call sites import `api` from `src/lib/convexApi.ts` (`anyApi`) instead of `convex/_generated/api`. After running `npx convex dev`, call sites can be migrated to generated types incrementally.
- **Unwired external actions**: `convex/externalActions.ts` (`executeExternalAction`) is implemented on the backend but is not currently invoked by any component in `src/`.
- **Legacy placeholder pages**: Files under `src/pages/dashboard/` wrap `PlaceholderSection` and are not mounted in `src/router.tsx`.
- **Unused dependency**: `@supabase/supabase-js` is declared in `package.json` but is not imported in `src/` or `convex/`.
- **TypeScript strictness**: `tsconfig.app.json` runs with `"strict": false`, while `convex/tsconfig.json` enables `"strict": true`.
- **Guidelines**: Repository coding conventions are documented in [`CodeGuideline.md`](./CodeGuideline.md).

---

## License

This project is licensed under the MIT License — see [`LICENSE`](./LICENSE) for details.
