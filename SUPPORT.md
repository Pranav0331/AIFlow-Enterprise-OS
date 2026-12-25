# Support

## Getting Help

If you run into trouble setting up or using AIFlow Enterprise OS:

1. Check the **Troubleshooting** and **Environment Setup** sections in [`README.md`](./README.md).
2. Search existing [GitHub Issues](https://github.com/Pranav0331/AIFlow-Enterprise-OS/issues) to see if the problem has already been reported.
3. Open a new issue using the appropriate template:
   - [Bug report](./.github/ISSUE_TEMPLATE/bug_report.yml)
   - [Feature request](./.github/ISSUE_TEMPLATE/feature_request.yml)

## Security Reports

Please **do not** use public issues for security vulnerabilities. Follow [`SECURITY.md`](./SECURITY.md) to submit a private vulnerability report.

## Common Setup Issues

- **`ConvexSetupNotice` renders instead of the app**: `VITE_CONVEX_URL` is not set in `.env.local`. Run `npx convex dev` or add your deployment URL manually.
- **Auth errors on sign-up/log-in**: Confirm `CONVEX_SITE_URL` is set on your Convex deployment and matches the `.convex.site` URL for that deployment.
- **Notion sync shows `failed`**: Verify both `NOTION_API_KEY` and `NOTION_DATABASE_ID` are set in Convex environment variables and that your Notion database includes all required properties listed in `README.md`.
- **AI agents skip Gemini**: `GEMINI_API_KEY` is optional; when unset or unreachable, the workflow automatically falls back to deterministic rule-based evaluation.
- **pnpm lockfile mismatch**: Use pnpm 9+ (the repository uses `lockfileVersion: '9.0'`, verified with pnpm `11.16.0`).
