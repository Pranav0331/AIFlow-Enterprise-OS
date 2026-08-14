import { query } from "./_generated/server";
import { getCallerTenantId } from "./lib/tenant";

/** AI Agents belonging to the caller's own tenant only. Auto-provisions defaults if empty. */
export const listByTenant = query({
  args: {},
  handler: async (ctx) => {
    const tenantId = await getCallerTenantId(ctx);
    if (!tenantId) return [];

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();

    return agents;
  },
});

/** Returns recent AI agent reasoning decisions across all requests for the caller's tenant. */
export const getRecentDecisions = query({
  args: {},
  handler: async (ctx) => {
    const tenantId = await getCallerTenantId(ctx);
    if (!tenantId) return [];

    const requests = await ctx.db
      .query("requests")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .order("desc")
      .take(20);

    const decisions: Array<{
      requestId: string;
      requestTitle: string;
      requestType: string;
      agent: string;
      decision: string;
      reasoning: string;
      timestamp: number;
    }> = [];

    for (const req of requests) {
      if (req.reasoningLog && req.reasoningLog.length > 0) {
        for (const entry of req.reasoningLog) {
          decisions.push({
            requestId: req._id,
            requestTitle: req.title ?? req.type,
            requestType: req.type,
            agent: entry.agent,
            decision: entry.decision,
            reasoning: entry.reasoning,
            timestamp: entry.timestamp,
          });
        }
      }
    }

    return decisions.sort((a, b) => b.timestamp - a.timestamp).slice(0, 30);
  },
});
