# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `1.0.x` (current `main`) | Yes |
| `< 1.0.0` | No — please upgrade to `1.0.x` |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues, discussions, or pull requests.

To report a vulnerability privately:

1. Use GitHub's **Private Vulnerability Reporting** feature on this repository:
   `https://github.com/Pranav0331/AIFlow-Enterprise-OS/security/advisories/new`
2. Include as much detail as possible:
   - Affected file(s), Convex function(s), or route(s)
   - Steps to reproduce or a minimal proof of concept
   - Potential impact (e.g., cross-tenant data exposure, RBAC bypass, SSRF)
   - Suggested remediation (if known)

The maintainer aims to acknowledge reports within **72 hours**, provide an initial assessment within **7 days**, and coordinate a fix and disclosure timeline with the reporter once validated.

## Security Architecture Highlights

- **Multi-Tenant Isolation**: Every tenant-scoped table includes a `tenantId` field indexed with `by_tenant`. Server functions derive `tenantId` strictly from the authenticated caller via `convex/lib/tenant.ts` (`getCallerTenantId`, `requireUser`, `requireRole`).
- **Server-Side RBAC**: Privileged queries, mutations, and actions verify roles (`admin`, `hr`, `manager`, `employee`) server-side before accessing or mutating data. Public actions (`syncRequestToNotion`, `executeExternalAction`) verify both role and same-tenant ownership via `internal.notion.verifyRequestAccess`.
- **External Integrations**:
  - Gemini API key is passed via the `x-goog-api-key` HTTP header rather than query string parameters.
  - `GITHUB_REPO` is validated against `owner/repo` format before calling the GitHub REST API.
  - `SLACK_WEBHOOK_URL` and `GOOGLE_CALENDAR_WEBHOOK_URL` must use `https://`.
  - All outbound HTTP calls use bounded timeouts via `convex/lib/http.ts` (`fetchWithTimeout`).
- **Join Codes**: Generated using Web Crypto (`crypto.getRandomValues`) in `convex/lib/codes.ts`.
- **Secrets Management**: Environment files matching `*.local` are gitignored. Never commit API keys, webhook URLs, or personal deployment URLs.
- **Automated Auditing**: Pull requests and pushes to `main` run `pnpm audit --prod --audit-level=high` in GitHub Actions.

## Scope Notes

- External action fulfillment (`convex/externalActions.ts`) falls back to simulated responses when provider credentials (`GITHUB_TOKEN`, `SLACK_WEBHOOK_URL`, `GOOGLE_CALENDAR_WEBHOOK_URL`) are unset and labels simulated records explicitly in the audit log.
- Review your Convex deployment environment variables (`CONVEX_SITE_URL`, `GEMINI_API_KEY`, `NOTION_API_KEY`, `NOTION_DATABASE_ID`) before running in production.
