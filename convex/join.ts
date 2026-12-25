import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Lets a freshly-registered user join an existing company by redeeming its
 * join code. Always assigns role "employee" — Admin/HR promote later.
 * The tenantId is resolved server-side from the matched company row.
 */
export const joinWithCode = mutation({
  args: {
    code: v.string(),
    name: v.optional(v.string()),
  },
  handler: async (ctx, { code, name }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    const user = await ctx.db.get(userId);
    if (user?.tenantId) {
      throw new Error("This account already belongs to a company");
    }

    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      throw new Error("Company code is required");
    }
    const tenant = await ctx.db
      .query("tenants")
      .withIndex("by_join_code", (q) => q.eq("joinCode", normalized))
      .unique();

    if (!tenant) {
      throw new Error("Invalid company code");
    }

    const exactName = (name && name.trim()) || (user?.name && user.name.trim()) || "A new employee";

    await ctx.db.patch(userId, {
      name: exactName,
      tenantId: tenant._id,
      role: "employee",
      isActive: true,
      joinedAt: Date.now(),
    });

    await ctx.db.insert("auditLogs", {
      tenantId: tenant._id,
      action: `${exactName} joined the company`,
      actorId: userId,
      createdAt: Date.now(),
    });

    return { role: "employee" as const, tenantId: tenant._id };
  },
});
