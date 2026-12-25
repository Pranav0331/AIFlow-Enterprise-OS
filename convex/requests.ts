import { mutation, query, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { requireRole, requireUser } from "./lib/tenant";
import { sanitizeOptionalText, validateRequestAmount } from "./lib/validation";
import type { Doc } from "./_generated/dataModel";

const reasoningEntryValidator = v.object({
  agent: v.string(),
  decision: v.string(),
  reasoning: v.string(),
  timestamp: v.number(),
});

async function filterRequestsForCaller(
  ctx: QueryCtx,
  caller: Doc<"users">,
  requests: Doc<"requests">[]
) {
  if (caller.role === "employee") {
    return requests.filter((r) => r.employeeId === caller._id);
  }

  if (caller.role === "manager") {
    if (!caller.departmentId) {
      return requests.filter((r) => r.managerId === caller._id);
    }
    const deptMembers = await ctx.db
      .query("users")
      .withIndex("by_department", (q) => q.eq("departmentId", caller.departmentId!))
      .collect();
    const memberIds = new Set(
      deptMembers.filter((u) => u.tenantId === caller.tenantId).map((u) => u._id)
    );
    return requests.filter(
      (r) => r.managerId === caller._id || memberIds.has(r.employeeId)
    );
  }

  return requests;
}

/** Requests scoped to the caller's role within their tenant. */
export const listScoped = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireUser(ctx).catch(() => null);
    if (!caller?.tenantId) return [];

    const requests = await ctx.db
      .query("requests")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .order("desc")
      .collect();

    return filterRequestsForCaller(ctx, caller, requests);
  },
});

/** All requests in the caller's tenant (admin/HR only). */
export const listByTenant = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["admin", "hr"]).catch(() => null);
    if (!caller?.tenantId) return [];

    return await ctx.db
      .query("requests")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .order("desc")
      .collect();
  },
});

/** Employee/Manager: creates a new request for themselves. */
export const create = mutation({
  args: {
    type: v.union(
      v.literal("leave"),
      v.literal("expense"),
      v.literal("equipment"),
      v.literal("software"),
      v.literal("travel"),
      v.literal("other")
    ),
    title: v.optional(v.string()),
    amount: v.optional(v.number()),
    description: v.optional(v.string()),
    departmentId: v.optional(v.id("departments")),
  },
  handler: async (ctx, { type, title, amount, description, departmentId }) => {
    const caller = await requireUser(ctx);
    if (!caller.tenantId) throw new Error("Not part of a company workspace");

    if (departmentId !== undefined) {
      const dept = await ctx.db.get(departmentId);
      if (!dept || dept.tenantId !== caller.tenantId) {
        throw new Error("Department not found in your company");
      }
    }

    const validatedTitle = sanitizeOptionalText(title, "Title", 160);
    const validatedDescription = sanitizeOptionalText(description, "Description", 2000);
    const validatedAmount = validateRequestAmount(amount);

    const deptId = departmentId ?? caller.departmentId;
    const mgrId = caller.managerId;

    const requestId = await ctx.db.insert("requests", {
      tenantId: caller.tenantId,
      employeeId: caller._id,
      departmentId: deptId,
      managerId: mgrId,
      type,
      title: validatedTitle,
      amount: validatedAmount,
      description: validatedDescription,
      status: "policy_review",
      createdAt: Date.now(),
      reasoningLog: [],
    });

    await ctx.scheduler.runAfter(0, internal.agentWorkflow.processRequestWorkflow, { requestId });
    await ctx.scheduler.runAfter(0, internal.notion.syncRequestToNotionInternal, { requestId });

    return requestId;
  },
});

/** The caller's own requests, most recent first. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireUser(ctx).catch(() => null);
    if (!caller) return [];

    return await ctx.db
      .query("requests")
      .withIndex("by_employee", (q) => q.eq("employeeId", caller._id))
      .order("desc")
      .collect();
  },
});

/** Manager-only: requests assigned to or managed by the logged-in manager. */
export const listForManagerDepartment = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["manager", "admin", "hr"]).catch(() => null);
    if (!caller?.tenantId) return [];

    // Find company users in the tenant
    const companyUsers = await ctx.db
      .query("users")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .collect();

    const teamMemberIds = new Set(
      companyUsers
        .filter((u) => {
          if (u._id === caller._id) return false;
          const isDirectlyAssigned = u.managerId === caller._id;
          const isInSameDepartment = Boolean(caller.departmentId && u.departmentId === caller.departmentId);
          return isDirectlyAssigned || isInSameDepartment;
        })
        .map((u) => u._id)
    );

    // Fetch tenant requests
    const tenantRequests = await ctx.db
      .query("requests")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .order("desc")
      .collect();

    return tenantRequests.filter((r) => {
      if (r.tenantId !== caller.tenantId) return false;
      if (caller.role === "admin" || caller.role === "hr") return true;
      if (r.employeeId === caller._id) return false;
      const isAssigned = r.managerId === caller._id || teamMemberIds.has(r.employeeId);
      const isDeptFallback = Boolean(caller.departmentId && r.departmentId === caller.departmentId);
      return isAssigned || isDeptFallback;
    });
  },
});

/** @deprecated Use listForManagerDepartment — kept for existing call sites. */
export const listForManagerTeam = listForManagerDepartment;

/** Admin/HR/Manager: updates status of a request. */
export const setStatus = mutation({
  args: {
    requestId: v.id("requests"),
    status: v.union(
      v.literal("pending"),
      v.literal("policy_review"),
      v.literal("finance_review"),
      v.literal("manager_review"),
      v.literal("approved"),
      v.literal("rejected"),
      v.literal("action_failed"),
      v.literal("completed")
    ),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, { requestId, status, reason }) => {
    const caller = await requireRole(ctx, ["admin", "hr", "manager"]);

    const request = await ctx.db.get(requestId);
    if (!request || request.tenantId !== caller.tenantId) {
      throw new Error("Request not found in your company");
    }

    if (caller.role === "manager" && request.employeeId === caller._id) {
      throw new Error("Managers cannot approve or reject their own requests");
    }

    if (caller.role === "manager") {
      const targetEmployee = await ctx.db.get(request.employeeId);
      const isDirectReport =
        request.managerId === caller._id || targetEmployee?.managerId === caller._id;
      const isSameDepartment = Boolean(
        caller.departmentId &&
          (request.departmentId === caller.departmentId ||
            targetEmployee?.departmentId === caller.departmentId)
      );
      if (!isDirectReport && !isSameDepartment) {
        throw new Error("Not authorized to update requests outside your team");
      }
    }

    const sanitizedReason = sanitizeOptionalText(reason, "Reason", 1000);
    const reasoningLog = [...(request.reasoningLog ?? [])];
    if (sanitizedReason) {
      reasoningLog.push({
        agent: `Manager (${caller.name ?? "Manager"})`,
        decision: status.toUpperCase(),
        reasoning: sanitizedReason,
        timestamp: Date.now(),
      });
    }

    await ctx.db.patch(requestId, {
      status,
      reviewedBy: caller._id,
      reviewedAt: Date.now(),
      managerId: request.managerId ?? caller._id,
      reasoningLog,
    });

    await ctx.db.insert("auditLogs", {
      tenantId: caller.tenantId!,
      action: `${caller.name ?? "Manager"} marked request '${request.title || request.type}' as ${status}${sanitizedReason ? `: ${sanitizedReason}` : ""}`,
      actorId: caller._id,
      createdAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.notion.syncRequestToNotionInternal, { requestId });
  },
});

/** Append an AI agent reasoning entry (used by agent logic later). */
export const appendReasoning = mutation({
  args: {
    requestId: v.id("requests"),
    entry: reasoningEntryValidator,
  },
  handler: async (ctx, { requestId, entry }) => {
    const caller = await requireRole(ctx, ["admin"]);
    const request = await ctx.db.get(requestId);
    if (!request || request.tenantId !== caller.tenantId) {
      throw new Error("Request not found in your company");
    }

    const reasoningLog = [...(request.reasoningLog ?? []), entry];
    await ctx.db.patch(requestId, { reasoningLog });
  },
});
