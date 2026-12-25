/** Shared request display constants and conflict detection helpers. */

export const REQUEST_STATUS_VARIANT: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  pending: "secondary",
  policy_review: "outline",
  finance_review: "outline",
  manager_review: "outline",
  approved: "default",
  rejected: "destructive",
  action_failed: "destructive",
  completed: "default",
};

export const REQUEST_STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  policy_review: "Policy Review",
  finance_review: "Finance Review",
  manager_review: "Manager Review",
  approved: "Approved",
  rejected: "Rejected",
  action_failed: "Action Failed",
  completed: "Completed",
};

export const REQUEST_TYPE_LABEL: Record<string, string> = {
  leave: "Leave",
  expense: "Expense",
  equipment: "Equipment",
  software: "Software",
  travel: "Travel",
  other: "Other",
};

const ACTIONABLE_STATUSES = new Set([
  "pending",
  "policy_review",
  "finance_review",
  "manager_review",
]);

/** Returns true when a request can still be approved or rejected by a reviewer. */
export function isActionableRequestStatus(status: string): boolean {
  return ACTIONABLE_STATUSES.has(status);
}

/** Matches backend `hasAgentConflict` logic (includes REVIEW, FLAG, and REJECT). */
export function hasAgentConflict(decisions: Array<string | undefined>): boolean {
  const normalized = decisions.filter((d): d is string => Boolean(d));
  const hasApprove = normalized.includes("APPROVE");
  const hasConcern =
    normalized.includes("REJECT") ||
    normalized.includes("FLAG") ||
    normalized.includes("REVIEW");
  return hasApprove && hasConcern;
}
