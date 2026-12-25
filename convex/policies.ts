import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getCallerTenantId, requireRole, requireUser } from "./lib/tenant";
import { requireNonEmptyText } from "./lib/validation";

/** All policies in the caller's tenant (admin/HR). */
export const listByTenant = query({
  args: {},
  handler: async (ctx) => {
    const tenantId = await getCallerTenantId(ctx);
    if (!tenantId) return [];

    return await ctx.db
      .query("policies")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();
  },
});

/** Active policies for employees/managers (read-only). */
export const listActive = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireUser(ctx).catch(() => null);
    if (!caller?.tenantId) return [];

    const policies = await ctx.db
      .query("policies")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .collect();

    return policies.filter((p) => p.active);
  },
});

/** Admin/HR: creates a new policy in the caller's tenant. */
export const create = mutation({
  args: {
    type: v.string(),
    rules: v.any(),
    active: v.optional(v.boolean()),
  },
  handler: async (ctx, { type, rules, active }) => {
    const caller = await requireRole(ctx, ["admin", "hr"]);

    return await ctx.db.insert("policies", {
      tenantId: caller.tenantId!,
      type: requireNonEmptyText(type, "Policy type", 50),
      rules,
      active: active ?? false,
    });
  },
});

/** Admin/HR: updates a same-tenant policy. */
export const update = mutation({
  args: {
    policyId: v.id("policies"),
    type: v.optional(v.string()),
    rules: v.optional(v.any()),
    active: v.optional(v.boolean()),
  },
  handler: async (ctx, { policyId, type, rules, active }) => {
    const caller = await requireRole(ctx, ["admin", "hr"]);

    const policy = await ctx.db.get(policyId);
    if (!policy || policy.tenantId !== caller.tenantId) {
      throw new Error("Policy not found in your company");
    }

    const patch: Record<string, unknown> = {};
    if (type !== undefined) patch.type = type;
    if (rules !== undefined) patch.rules = rules;
    if (active !== undefined) patch.active = active;

    await ctx.db.patch(policyId, patch);
  },
});
