# Project Governance

## Overview

AIFlow Enterprise OS is an open-source project released under the [MIT License](./LICENSE). This document explains how decisions are made and how contributors participate.

## Roles

- **Maintainer (`@Pranav0331`)**: Responsible for repository stewardship, code review, release management, CI/CD, security response, and final merge decisions.
- **Contributors**: Anyone who submits issues, pull requests, tests, reviews, bug reports, or documentation improvements.

## Decision-Making

- Small bug fixes, test additions, and documentation improvements are reviewed directly in pull requests.
- Significant architectural changes, schema migrations, auth/RBAC changes, or new external integrations should be proposed via a GitHub Issue first using the feature request template so trade-offs can be discussed before implementation.
- All merges to `main` must pass automated CI checks (`lint`, `typecheck`, `test:coverage`, `build:prod`, and `pnpm audit --prod --audit-level=high`).

## Security & Releases

- Private security reports follow [`SECURITY.md`](./SECURITY.md).
- Versioning follows [Semantic Versioning](https://semver.org/) and notable changes are recorded in [`CHANGELOG.md`](./CHANGELOG.md).

## Becoming a Co-Maintainer

As the project grows, regular contributors who demonstrate consistent review quality, sound security judgment, and alignment with the project's technical standards may be invited to take on maintainer responsibilities.
