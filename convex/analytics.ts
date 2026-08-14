import { query } from "./_generated/server";
import { requireRole } from "./lib/tenant";

export const getAdminAnalytics = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["admin", "hr", "manager"]).catch(() => null);
    if (!caller?.tenantId) {
      return null;
    }

    const tenantId = caller.tenantId;

    const requests = await ctx.db
      .query("requests")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();

    const departments = await ctx.db
      .query("departments")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();

    const users = await ctx.db
      .query("users")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();

    const totalRequests = requests.length;
    const pendingRequests = requests.filter(
      (r) => r.status === "manager_review" || r.status === "pending" || r.status === "policy_review" || r.status === "finance_review"
    ).length;
    const approvedRequests = requests.filter((r) => r.status === "approved" || r.status === "completed").length;
    const rejectedRequests = requests.filter((r) => r.status === "rejected").length;
    const actionFailedRequests = requests.filter((r) => r.status === "action_failed").length;

    // Average approval time calculation (in hours)
    const reviewedRequests = requests.filter((r) => r.reviewedAt && r.createdAt);
    let avgApprovalTimeHours = 0;
    if (reviewedRequests.length > 0) {
      const totalDurationMs = reviewedRequests.reduce((sum, r) => sum + Math.max(0, r.reviewedAt! - r.createdAt), 0);
      avgApprovalTimeHours = Math.round((totalDurationMs / (1000 * 60 * 60)) * 10) / 10;
    }

    // Policy Compliance rate & AI Agent Stats
    let policyCompliantCount = 0;
    let aiEvaluationsCount = 0;
    let aiConflictsCount = 0;

    requests.forEach((r) => {
      const logs = r.reasoningLog ?? [];
      const policyLog = logs.find((l) => l.agent.includes("Policy"));
      const conflictLog = logs.find((l) => l.decision === "CONFLICT");

      if (policyLog) {
        aiEvaluationsCount++;
        if (policyLog.decision === "APPROVE" || policyLog.decision === "POLICY_PASS") {
          policyCompliantCount++;
        }
      }
      if (conflictLog) {
        aiConflictsCount++;
      }
    });

    const policyComplianceRate = totalRequests > 0 && aiEvaluationsCount > 0
      ? Math.round((policyCompliantCount / aiEvaluationsCount) * 100)
      : 100;

    // Budget utilization calculation
    const totalRequestedAmount = requests.reduce((sum, r) => sum + (r.amount ?? 0), 0);
    const totalApprovedAmount = requests
      .filter((r) => r.status === "approved" || r.status === "completed")
      .reduce((sum, r) => sum + (r.amount ?? 0), 0);
    const budgets = await ctx.db
      .query("budgets")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();

    const totalCompanyBudget = budgets.reduce((sum, b) => sum + (b.allocated ?? 0), 0);

    // Request Types Breakdown
    const typeCounts: Record<string, number> = {
      leave: 0,
      expense: 0,
      equipment: 0,
      software: 0,
      travel: 0,
      other: 0,
    };
    requests.forEach((r) => {
      typeCounts[r.type] = (typeCounts[r.type] || 0) + 1;
    });

    return {
      totalRequests,
      pendingRequests,
      approvedRequests,
      rejectedRequests,
      actionFailedRequests,
      avgApprovalTimeHours,
      policyComplianceRate,
      aiEvaluationsCount,
      aiConflictsCount,
      totalRequestedAmount,
      totalApprovedAmount,
      totalCompanyBudget,
      departmentCount: departments.length,
      userCount: users.length,
      typeCounts,
    };
  },
});
