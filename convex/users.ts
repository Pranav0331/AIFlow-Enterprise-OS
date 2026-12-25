import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { requireRole } from "./lib/tenant";
import { requireNonEmptyText } from "./lib/validation";

/** Returns the authed user's own profile (incl. tenantId/role), or null. */
export const currentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    return await ctx.db.get(userId);
  },
});

/** Lists employees in the caller's tenant only. */
export const listByTenant = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    const caller = await ctx.db.get(userId);
    if (!caller?.tenantId) return [];

    return await ctx.db
      .query("users")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId))
      .collect();
  },
});

async function assertSameTenantUser(
  ctx: MutationCtx,
  tenantId: Id<"tenants">,
  targetUserId: Id<"users">
) {
  const target = await ctx.db.get(targetUserId);
  if (!target || target.tenantId !== tenantId) {
    throw new Error("User not found in your company");
  }
  return target;
}

/** Admin/HR: promotes/demotes a same-tenant user between hr/manager/employee. */
export const updateRole = mutation({
  args: {
    userId: v.id("users"),
    role: v.union(v.literal("hr"), v.literal("manager"), v.literal("employee")),
  },
  handler: async (ctx, { userId, role }) => {
    const caller = await requireRole(ctx, ["admin", "hr"]);
    if (userId === caller._id) {
      throw new Error("You cannot change your own role");
    }

    const target = await assertSameTenantUser(ctx, caller.tenantId!, userId);
    if (target.role === "admin") {
      throw new Error("Cannot change the admin role");
    }

    await ctx.db.patch(userId, { role });

    await ctx.db.insert("auditLogs", {
      tenantId: caller.tenantId!,
      action: `Role updated to ${role}`,
      actorId: caller._id,
      createdAt: Date.now(),
    });
  },
});

/** Admin/HR: updates a same-tenant employee's profile fields. */
export const updateEmployee = mutation({
  args: {
    userId: v.id("users"),
    name: v.optional(v.string()),
    departmentId: v.optional(v.union(v.id("departments"), v.null())),
    managerId: v.optional(v.union(v.id("users"), v.null())),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, { userId, name, departmentId, managerId, isActive }) => {
    const caller = await requireRole(ctx, ["admin", "hr"]);
    const target = await assertSameTenantUser(ctx, caller.tenantId!, userId);
    if (target.role === "admin" && caller.role !== "admin") {
      throw new Error("Only an admin can modify an admin account");
    }

    const patch: Record<string, unknown> = {};
    if (name !== undefined) {
      patch.name = requireNonEmptyText(name, "Name", 120);
    }
    if (isActive !== undefined) {
      if (target.role === "admin" && !isActive) {
        throw new Error("Cannot deactivate an admin account");
      }
      patch.isActive = isActive;
    }

    if (departmentId !== undefined) {
      if (departmentId === null) {
        patch.departmentId = undefined;
      } else {
        const dept = await ctx.db.get(departmentId);
        if (!dept || dept.tenantId !== caller.tenantId) {
          throw new Error("Department not found in your company");
        }
        patch.departmentId = departmentId;
      }
    }

    if (managerId !== undefined) {
      if (managerId === null) {
        patch.managerId = undefined;
      } else {
        const manager = await assertSameTenantUser(ctx, caller.tenantId!, managerId);
        if (manager.role !== "manager" && manager.role !== "admin" && manager.role !== "hr") {
          throw new Error("Selected user is not a manager");
        }
        patch.managerId = managerId;
      }
    }

    await ctx.db.patch(userId, patch);
  },
});

/** Admin/HR: lists tenant users with manager/admin/hr roles available for assignment. */
export const listManagers = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["admin", "hr"]).catch(() => null);
    if (!caller?.tenantId) return [];

    const users = await ctx.db
      .query("users")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .collect();

    return users.filter((u) => u.role === "manager" || u.role === "admin" || u.role === "hr");
  },
});

/** Manager-only: lists employees assigned to or managed by the logged-in manager. */
export const listMyTeam = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["manager", "admin", "hr"]).catch(() => null);
    if (!caller?.tenantId) return [];

    const allUsers = await ctx.db
      .query("users")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .collect();

    return allUsers.filter((u) => {
      if (u._id === caller._id) return false;
      if (caller.role === "admin" || caller.role === "hr") return true;
      const isDirectlyAssigned = u.managerId === caller._id;
      const isInSameDepartment = Boolean(caller.departmentId && u.departmentId === caller.departmentId);
      return isDirectlyAssigned || isInSameDepartment;
    });
  },
});

/** Fetches a user doc by userId within the caller's tenant, enforcing tenant isolation. */
export const getById = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const caller = await requireRole(ctx, ["admin", "hr", "manager", "employee"]).catch(() => null);
    if (!caller?.tenantId) return null;
    const user = await ctx.db.get(userId);
    if (!user || user.tenantId !== caller.tenantId) return null;
    return user;
  },
});

/** Lets an authenticated user update their own profile name in Convex users table. */
export const updateProfile = mutation({
  args: {
    name: v.string(),
  },
  handler: async (ctx, { name }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }
    const trimmed = requireNonEmptyText(name, "Name", 120);
    await ctx.db.patch(userId, { name: trimmed });
  },
});

/** Safe migration (admin/HR only): recovers missing user names from signup/join audit logs for existing users. */
export const fixMissingNames = mutation({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["admin", "hr"]);

    const users = await ctx.db
      .query("users")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .collect();

    const auditLogs = await ctx.db
      .query("auditLogs")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .collect();

    let updatedCount = 0;

    for (const u of users) {
      if (!u.name || u.name.trim() === "" || u.name === "Unnamed") {
        const userLogs = auditLogs.filter((log) => log.actorId === u._id);
        let recoveredName: string | null = null;

        for (const log of userLogs) {
          const joinMatch = log.action.match(/^(.+)\s+joined the company$/);
          if (joinMatch && joinMatch[1] && joinMatch[1] !== "A new employee") {
            recoveredName = joinMatch[1].trim();
            break;
          }
        }

        if (recoveredName) {
          await ctx.db.patch(u._id, { name: recoveredName });
          updatedCount++;
        }
      }
    }

    return { updated: updatedCount };
  },
});
