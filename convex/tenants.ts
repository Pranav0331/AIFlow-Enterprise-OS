import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { generateUniqueJoinCode } from "./lib/codes";
import { requireRole, getCallerTenantId } from "./lib/tenant";
import { requireNonEmptyText } from "./lib/validation";

/** Returns the authenticated caller's tenant doc (e.g. name, plan), or null if unassigned/unauthenticated. */
export const current = query({
  args: {},
  handler: async (ctx) => {
    const tenantId = await getCallerTenantId(ctx);
    if (!tenantId) return null;
    return await ctx.db.get(tenantId);
  },
});


/**
 * Provisions a new company workspace for the authenticated user, promotes them
 * to Admin, and mints a single shareable join code for employee signup.
 */
export const createCompany = mutation({
  args: {
    companyName: v.string(),
    name: v.string(),
  },
  handler: async (ctx, { companyName, name }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    const user = await ctx.db.get(userId);
    if (user?.tenantId) {
      throw new Error("This account already belongs to a company");
    }

    const validatedCompanyName = requireNonEmptyText(companyName, "Company name", 120);
    const exactName = requireNonEmptyText(name, "Name", 120);

    const joinCode = await generateUniqueJoinCode(ctx);
    const tenantId = await ctx.db.insert("tenants", {
      name: validatedCompanyName,
      joinCode,
      plan: "free",
      createdAt: Date.now(),
    });

    await ctx.db.patch(userId, {
      name: exactName,
      tenantId,
      role: "admin",
      isActive: true,
      joinedAt: Date.now(),
    });

    await ctx.db.insert("auditLogs", {
      tenantId,
      action: `Company "${validatedCompanyName}" created`,
      actorId: userId,
      createdAt: Date.now(),
    });

    return { tenantId, joinCode };
  },
});

/** Admin-only: company name and join code for the Company Access page. */
export const getCompanyAccess = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["admin"]).catch(() => null);
    if (!caller?.tenantId) return null;

    const tenant = await ctx.db.get(caller.tenantId);
    if (!tenant) return null;

    return {
      name: tenant.name,
      joinCode: tenant.joinCode,
      plan: tenant.plan ?? "free",
      createdAt: tenant.createdAt,
    };
  },
});

/** Admin-only: regenerates the company's join code. */
export const regenerateJoinCode = mutation({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["admin"]);
    const joinCode = await generateUniqueJoinCode(ctx);

    await ctx.db.patch(caller.tenantId!, { joinCode });

    await ctx.db.insert("auditLogs", {
      tenantId: caller.tenantId!,
      action: "Company join code regenerated",
      actorId: caller._id,
      createdAt: Date.now(),
    });

    return joinCode;
  },
});

/**
 * Admin-only, irreversible: permanently deletes the caller's entire company
 * workspace. Requires the exact current company name as confirmation.
 *
 * Deletes every tenant-scoped record (departments, policies, budgets,
 * requests, agents, audit logs), strips company-related fields from all
 * member user accounts (WITHOUT deleting their auth identities so they can
 * still log in / join another company), then deletes the tenant record
 * last. Re-checks the caller is still admin of that exact tenant right
 * before the destructive step to guard against double-submission races.
 */
export const deleteCompany = mutation({
  args: {
    confirmCompanyName: v.string(),
  },
  handler: async (ctx, { confirmCompanyName }) => {
    const caller = await requireRole(ctx, ["admin"]);
    const tenantId = caller.tenantId!;

    const tenant = await ctx.db.get(tenantId);
    if (!tenant) {
      throw new Error("Company not found or already deleted");
    }

    if (confirmCompanyName.trim() !== tenant.name) {
      throw new Error("Company name does not match. Deletion cancelled.");
    }

    // Re-verify the caller is still admin of this exact tenant right before
    // the irreversible step, to guard against double-submission races.
    const freshCaller = await ctx.db.get(caller._id);
    if (freshCaller?.role !== "admin" || freshCaller.tenantId !== tenantId) {
      throw new Error("Not authorized to delete this company");
    }

    const tenantScopedTables = [
      "departments",
      "policies",
      "budgets",
      "requests",
      "agents",
      "auditLogs",
    ] as const;

    for (const table of tenantScopedTables) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
        .collect();
      for (const row of rows) {
        await ctx.db.delete(row._id);
      }
    }

    // Detach and deactivate every member from the company, invalidating
    // all active auth sessions so access is immediately revoked across devices.
    const members = await ctx.db
      .query("users")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();
    for (const member of members) {
      const activeSessions = await ctx.db
        .query("authSessions")
        .withIndex("userId", (q) => q.eq("userId", member._id))
        .collect();
      for (const session of activeSessions) {
        await ctx.db.delete(session._id);
      }

      await ctx.db.patch(member._id, {
        tenantId: undefined,
        role: undefined,
        departmentId: undefined,
        managerId: undefined,
        isActive: false,
        joinedAt: undefined,
      });
    }

    await ctx.db.delete(tenantId);

    return { success: true };
  },
});

