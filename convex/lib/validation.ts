/**
 * Pure validation helpers shared across Convex backend functions and tests.
 */

const GITHUB_REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/** Validates a GitHub repository slug in `owner/repo` format. */
export function isValidGitHubRepo(repo: string): boolean {
  const trimmed = repo.trim();
  if (!GITHUB_REPO_PATTERN.test(trimmed)) return false;
  const [owner, name] = trimmed.split("/");
  return owner !== "." && owner !== ".." && name !== "." && name !== "..";
}

/** Validates that a webhook endpoint uses HTTPS and is a syntactically valid URL. */
export function isValidHttpsWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Validates an optional financial amount (must be finite and non-negative). */
export function validateRequestAmount(amount: number | undefined): number | undefined {
  if (amount === undefined) return undefined;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) {
    throw new Error("Amount must be a valid non-negative number");
  }
  return Math.round(amount * 100) / 100;
}

/** Trims and validates an optional bounded text field. */
export function sanitizeOptionalText(
  value: string | undefined,
  fieldName: string,
  maxLength: number
): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > maxLength) {
    throw new Error(`${fieldName} must be at most ${maxLength} characters`);
  }
  return trimmed;
}

/** Trims and validates a required bounded text field. */
export function requireNonEmptyText(
  value: string,
  fieldName: string,
  maxLength: number
): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`${fieldName} cannot be empty`);
  }
  if (trimmed.length > maxLength) {
    throw new Error(`${fieldName} must be at most ${maxLength} characters`);
  }
  return trimmed;
}

/** Determines whether agent decisions contain a disagreement requiring escalation. */
export function hasAgentConflict(decisions: Array<string | undefined>): boolean {
  const normalized = decisions.filter((d): d is string => Boolean(d));
  const hasApprove = normalized.includes("APPROVE");
  const hasConcern =
    normalized.includes("REJECT") ||
    normalized.includes("FLAG") ||
    normalized.includes("REVIEW");
  return hasApprove && hasConcern;
}

/** Truncates error text safely for storage and client responses. */
export function truncateErrorMessage(error: unknown, maxLength = 300): string {
  const message = error instanceof Error ? error.message : String(error ?? "Unknown error");
  if (message.length <= maxLength) return message;
  return `${message.slice(0, maxLength - 3)}...`;
}
