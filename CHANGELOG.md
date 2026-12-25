# Changelog

All notable changes to AIFlow Enterprise OS are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-25

First production-hardened open-source release prepared on top of existing repository history (`5788537`).

### Security
- Added server-side RBAC (`admin`, `hr`, `manager`) and tenant ownership verification (`internal.notion.verifyRequestAccess` / `verifyBulkSyncAccess`) to public actions `syncRequestToNotion`, `syncAllTenantRequests`, and `executeExternalAction`, moving scheduled execution to internal actions (`syncRequestToNotionInternal`, `executeExternalActionInternal`).
- Restricted `convex/requests.ts:listByTenant` to `admin` and `hr` roles and fixed cross-department exposure of unassigned employees/requests in `listForManagerDepartment` and `users.listMyTeam`.
- Added cross-tenant `departmentId` validation and non-negative finite `amount` validation on `requests.create`, plus bounded text validation across `tenants`, `users`, `departments`, `policies`, and `requests`.
- Blocked manager self-approval and out-of-team approvals in `requests.setStatus`.
- Restricted `users.fixMissingNames` to `admin`/`hr` and prevented HR accounts from modifying or deactivating `admin` accounts.
- Replaced `Math.random()` with `crypto.getRandomValues()` in `convex/lib/codes.ts` for company join code generation.
- Moved the Gemini API key from query string (`?key=...`) to the `x-goog-api-key` HTTP header in `convex/agentWorkflow.ts`.
- Added `GITHUB_REPO` (`owner/repo`) validation, HTTPS enforcement for Slack/Google Calendar webhooks, truncated error storage, and 10s request timeouts via `convex/lib/http.ts`.
- Removed hardcoded personal Convex deployment URLs from `convex/auth.config.ts` and `src/config/convex.ts`.
- Upgraded `@convex-dev/auth` (`0.0.94` → `0.0.100`), `convex` (`1.42.3` → `1.52.0`), `react-router-dom` (`7.14.1` → `7.18.8`), `zod` (`4.3.6` → `4.6.7`), `vite` (`7.3.2` → `7.3.8`), and transitive `postcss` override (`>=8.5.18` in `pnpm-workspace.yaml`), reducing production audit findings from 52 (4 critical, 22 high) to 0 critical and 0 high.

### Fixed
- `RequestsTable` now displays Approve/Reject controls for all actionable statuses (`pending`, `policy_review`, `finance_review`, `manager_review`) instead of only `pending`.
- `Signup` now displays an error toast and resets `isSubmitting` when `createCompany` fails after auth sign-up; removed unused `useRef` import and leftover `console.debug` logs.
- `ManagerPendingApprovals` tracks loading state per request card and matches backend conflict detection (including `REVIEW` decisions).
- `EmployeeManagementTable` now only triggers `fixMissingNames` for `admin`/`hr` callers.
- Updated `index.html` metadata from boilerplate Enter branding to AIFlow Enterprise OS.
- Labeled unconfigured external action fallback runs honestly as `(Simulated)` in the audit log.

### Changed
- Removed unused `@supabase/supabase-js` dependency and updated `package.json` metadata (`aiflow-enterprise-os`, version `1.0.0`) and scripts (`typecheck`, `test`, `test:coverage`, `test:e2e`).
- Extracted shared validation/HTTP helpers (`convex/lib/validation.ts`, `convex/lib/http.ts`) and shared frontend request helpers (`src/lib/requestUtils.ts`).

### Added
- Automated test suite with Vitest, React Testing Library, jsdom, and v8 coverage covering Convex libs, auth/RBAC/tenant isolation, CRUD modules, multi-agent workflow, Notion sync, external actions, frontend utilities, route guards, `RequestsTable`, `NewRequestForm`, `Login`, and `Signup`.
- Playwright E2E configuration and critical public-flow smoke tests (`playwright.config.ts`, `e2e/app.spec.ts`).
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) and Dependabot config (`.github/dependabot.yml`).
- Open-source repository standards: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `GOVERNANCE.md`, `SUPPORT.md`, `CHANGELOG.md`, `AGENTS.md`, issue templates, and PR template.

## [0.0.0] - 2026-08-16

Initial repository commits (`b1f8c28` – `5788537`) establishing the React/Vite/Convex multi-tenant platform, role-based dashboards, AI agent workflow, Notion sync, MIT license, and project README.
