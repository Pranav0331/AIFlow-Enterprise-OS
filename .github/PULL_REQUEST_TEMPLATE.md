## Summary

Describe what this PR changes and why.

## Related Issue

Closes #(issue number)

## Type of Change

- [ ] Bug fix (`fix:`)
- [ ] New feature (`feat:`)
- [ ] Refactor (`refactor:`)
- [ ] Security fix (`security:` / `fix:`)
- [ ] Tests (`test:`)
- [ ] Documentation (`docs:`)
- [ ] CI/CD or tooling (`ci:` / `chore:`)

## Security & Multi-Tenant Checklist

- [ ] Every new/modified tenant-scoped query or mutation derives `tenantId` server-side from the authenticated caller (never from client input).
- [ ] Role enforcement (`requireRole`) is applied to privileged backend operations.
- [ ] No API keys, tokens, deployment secrets, or personal data are committed or logged.
- [ ] External inputs and URLs are validated; outbound requests use `fetchWithTimeout`.

## Verification Checklist

- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes (and new behavior is covered by tests)
- [ ] `pnpm build:prod` passes
- [ ] Documentation (`README.md`, `CHANGELOG.md`, `AGENTS.md`) updated if applicable
