# AGENTS.md

Guide for AI coding agents (including OpenAI Codex) working in **AIFlow Enterprise OS**.

## Project Overview

AIFlow Enterprise OS is a multi-tenant enterprise operations platform:
- **Frontend**: React 19, Vite 7, TypeScript 5.9, React Router DOM 7, Tailwind CSS 3, shadcn/ui (Radix UI).
- **Backend**: Convex (serverless queries, mutations, actions, internal actions, scheduler, HTTP router) with `@convex-dev/auth` (`Password` provider).
- **AI Provider**: Google Gemini (`gemini-1.5-flash`) called server-side from `convex/agentWorkflow.ts`, with deterministic rule-based fallback when `GEMINI_API_KEY` is unset or unreachable. Do not replace Gemini or add paid dependencies unless explicitly requested.
- **Optional Integrations**: Notion audit sync (`convex/notion.ts`), GitHub Issues / Slack webhook / Google Calendar webhook fulfillment (`convex/externalActions.ts`).

## Repository Map

- `convex/schema.ts` — Database tables and indexes (`users`, `tenants`, `departments`, `policies`, `budgets`, `requests`, `agents`, `auditLogs`, plus `authTables`).
- `convex/lib/tenant.ts` — Authentication and RBAC helpers (`getCallerTenantId`, `requireUser`, `requireRole`).
- `convex/lib/validation.ts` — Pure validation and conflict-detection helpers shared with tests.
- `convex/lib/http.ts` — `fetchWithTimeout` helper for outbound HTTP calls.
- `convex/lib/codes.ts` — CSPRNG company join code generator (`crypto.getRandomValues`).
- `convex/agentWorkflow.ts` — Async Policy → IT → Finance → System Synthesizer workflow.
- `convex/notion.ts` — Notion sync (`syncRequestToNotion` public action + `syncRequestToNotionInternal` internal action).
- `convex/externalActions.ts` — Approved-only external fulfillment (`executeExternalAction` + `executeExternalActionInternal`).
- `src/router.tsx` — Public and role-protected routes (`/admin`, `/hr`, `/manager`, `/employee`).
- `src/lib/requestUtils.ts` — Shared request status labels/variants, type labels, `isActionableRequestStatus`, and `hasAgentConflict`.
- `src/lib/convexApi.ts` — Untyped `anyApi` wrapper used until `convex/_generated/api` is wired.
- `tests/` — Vitest unit, integration, and React Testing Library component tests.
- `e2e/` — Playwright end-to-end smoke tests.

## Essential Commands

```bash
pnpm install              # Install dependencies (lockfile v9 / pnpm 11+)
pnpm dev                  # Start Vite dev server on http://localhost:8080
pnpm lint                 # ESLint check
pnpm typecheck            # TypeScript check (tsc --noEmit)
pnpm check                # Run lint + typecheck
pnpm test                 # Run Vitest suite
pnpm test:coverage        # Run Vitest suite with v8 coverage report
pnpm build:prod           # Production Vite build (dist/)
pnpm test:e2e             # Run Playwright E2E suite (requires Chromium installed)
pnpm audit --prod --audit-level=high
```

## Security Constraints (Mandatory)

1. **Tenant isolation**: Derive `tenantId` server-side from the authenticated caller via `convex/lib/tenant.ts`. Never trust a client-supplied `tenantId` or cross-tenant foreign IDs (`departmentId`, `managerId`, `requestId`, `policyId`).
2. **Authorization**: Guard every privileged query, mutation, and public action with `requireRole` (or `internal.notion.verifyRequestAccess` for actions). Keep background/scheduled handlers as `internalAction` or `internalMutation`.
3. **No self-approval**: Managers must not approve or reject their own requests or requests outside their team/department.
4. **Outbound calls**: Validate repository slugs (`isValidGitHubRepo`) and HTTPS webhook URLs (`isValidHttpsWebhookUrl`), pass API keys in headers (never URL query strings), and use `fetchWithTimeout`.
5. **Secrets**: Never commit `.env.local`, API keys, tokens, webhooks, or personal Convex deployment URLs.
6. **Errors**: Use `truncateErrorMessage` before storing or returning external API errors.

## Testing Requirements

- Bug fixes must include a regression test that fails before the fix and passes after.
- Mock external HTTP APIs (Gemini, Notion, GitHub, Slack, Google Calendar) via `vi.stubGlobal("fetch", ...)`.
- Do not manipulate coverage metrics or add empty tests; keep coverage meaningful.
- Before finishing any task, verify `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build:prod`.

## Coding Agent Workflows

Agents (such as OpenAI Codex) are encouraged to assist with:
- **Bug fixes**: Reproduce with a Vitest test, implement the minimal fix, verify all checks pass.
- **Pull request reviews**: Check tenant isolation, RBAC enforcement, validation, secret hygiene, and test coverage.
- **Issue triage**: Categorize reports by affected area (`convex/`, `src/`, auth, integrations, CI/docs) and flag missing reproduction steps.
- **Testing & QA**: Expand Vitest coverage for uncovered branches and maintain Playwright smoke specs.
- **Security reviews**: Audit Convex handlers, outbound integrations, and `pnpm audit` results.
- **Release maintenance**: Update `CHANGELOG.md` and keep `README.md` accurate to the code on `main`.
