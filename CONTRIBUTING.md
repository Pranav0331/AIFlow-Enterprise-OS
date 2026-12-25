# Contributing to AIFlow Enterprise OS

Thank you for contributing to AIFlow Enterprise OS. We welcome bug fixes, security improvements, tests, documentation updates, and well-scoped feature proposals.

## Getting Started

1. Fork the repository and clone your fork:

   ```bash
   git clone https://github.com/<your-username>/AIFlow-Enterprise-OS.git
   cd AIFlow-Enterprise-OS
   ```

2. Install dependencies with **pnpm** (the repository uses `pnpm-lock.yaml` with lockfile v9):

   ```bash
   pnpm install
   ```

3. Copy `.env.example` to `.env.local` and configure a Convex dev deployment if working on backend or full-stack features:

   ```bash
   cp .env.example .env.local
   npx convex login
   npx convex dev
   ```

4. Start the local frontend dev server on `http://localhost:8080`:

   ```bash
   pnpm dev
   ```

## Local Verification Commands

Before opening a pull request, run:

```bash
pnpm lint           # ESLint across TypeScript/TSX files
pnpm typecheck      # TypeScript compiler check (tsc --noEmit)
pnpm test           # Vitest unit & integration test suite
pnpm test:coverage  # Vitest suite with v8 coverage report
pnpm build:prod     # Production Vite build
```

If you modified Playwright specs under `e2e/`, run:

```bash
npx playwright install chromium
pnpm test:e2e
```

## Coding Conventions

- Follow [`CodeGuideline.md`](./CodeGuideline.md) and [`AGENTS.md`](./AGENTS.md).
- **Multi-tenant security**: Always derive `tenantId` server-side via `convex/lib/tenant.ts` (`getCallerTenantId`, `requireUser`, `requireRole`). Never trust a client-supplied `tenantId`.
- **RBAC**: Enforce role checks (`admin`, `hr`, `manager`, `employee`) on every privileged query, mutation, and action — not only in React route guards.
- **External requests**: Validate repository slugs and HTTPS webhook URLs using `convex/lib/validation.ts`, and use `fetchWithTimeout` from `convex/lib/http.ts`.
- **Secrets**: Never commit `.env.local`, API keys, tokens, or personal deployment URLs.
- **Reuse shared helpers**: Keep status/type labels and conflict detection in `src/lib/requestUtils.ts` and backend validation in `convex/lib/validation.ts`.

## Pull Request Workflow

1. Create a feature branch from `main` (e.g., `fix/manager-scope-check` or `test/policies-coverage`).
2. Keep pull requests focused on a single concern.
3. Add or update unit/integration tests for bug fixes and new behavior.
4. Use [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat:` — new feature
   - `fix:` — bug fix
   - `security:` — security hardening (or `fix(security):`)
   - `refactor:` — code restructuring without behavior change
   - `test:` — adding or updating tests
   - `docs:` — documentation updates
   - `ci:` — GitHub Actions or workflow updates
   - `chore:` — dependencies and tooling maintenance
5. Complete the pull request template checklist and ensure CI passes.

## Code of Conduct

All contributors are expected to follow [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).

## Reporting Security Issues

Do not open public issues for security vulnerabilities. Follow [`SECURITY.md`](./SECURITY.md).
