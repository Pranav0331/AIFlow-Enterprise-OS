import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const roleValidator = v.union(
  v.literal("admin"),
  v.literal("hr"),
  v.literal("manager"),
  v.literal("employee")
);

const requestTypeValidator = v.union(
  v.literal("leave"),
  v.literal("expense"),
  v.literal("equipment"),
  v.literal("software"),
  v.literal("travel"),
  v.literal("other")
);

const requestStatusValidator = v.union(
  v.literal("pending"),
  v.literal("policy_review"),
  v.literal("finance_review"),
  v.literal("manager_review"),
  v.literal("approved"),
  v.literal("rejected"),
  v.literal("action_failed"),
  v.literal("completed")
);

const reasoningEntryValidator = v.object({
  agent: v.string(),
  decision: v.string(),
  reasoning: v.string(),
  timestamp: v.number(),
});

/**
 * AIFlow Enterprise OS — Convex schema.
 *
 * Multi-tenant isolation: every table below (except `tenants` and auth tables)
 * carries a `tenantId` field. All queries/mutations derive tenantId from the
 * authenticated user — never from client input.
 *
 * `users` doubles as the auth identity and the employee record (name, email,
 * role, departmentId, managerId, joinedAt). `tenants` is the company record
 * (name, joinCode, plan, createdAt).
 */
export default defineSchema({
  ...authTables,

  users: defineTable({
    name: v.optional(v.string()),
    // image: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    tenantId: v.optional(v.id("tenants")),
    role: v.optional(roleValidator),
    departmentId: v.optional(v.id("departments")),
    managerId: v.optional(v.id("users")),
    joinedAt: v.optional(v.number()),
    isActive: v.optional(v.boolean()),
    isResigned: v.optional(v.boolean()),
    resignedAt: v.optional(v.number()),
    status: v.optional(v.string()),
  })
    .index("email", ["email"])
    .index("phone", ["phone"])
    .index("by_tenant", ["tenantId"])
    .index("by_manager", ["managerId"])
    .index("by_department", ["departmentId"]),

  /** Company workspace — one join code per company for employee self-signup. */
  tenants: defineTable({
    name: v.string(),
    // joinCode: v.string(),
    joinCode: v.optional(v.string()),
    plan: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_join_code", ["joinCode"]),

  departments: defineTable({
    tenantId: v.id("tenants"),
    name: v.string(),
    headEmployeeId: v.optional(v.id("users")),
    description: v.optional(v.string()),
  }).index("by_tenant", ["tenantId"]),

  policies: defineTable({
    tenantId: v.id("tenants"),
    type: v.string(),
    rules: v.any(),
    active: v.boolean(),
  }).index("by_tenant", ["tenantId"]),

  budgets: defineTable({
    tenantId: v.id("tenants"),
    departmentId: v.optional(v.id("departments")),
    allocated: v.number(),
    spent: v.number(),
    period: v.string(),
  }).index("by_tenant", ["tenantId"]),

  requests: defineTable({
    tenantId: v.id("tenants"),
    employeeId: v.id("users"),
    departmentId: v.optional(v.id("departments")),
    managerId: v.optional(v.id("users")),
    type: requestTypeValidator,
    title: v.optional(v.string()),
    amount: v.optional(v.number()),
    status: requestStatusValidator,
    createdAt: v.number(),
    reasoningLog: v.optional(v.array(reasoningEntryValidator)),
    reviewedBy: v.optional(v.id("users")),
    reviewedAt: v.optional(v.number()),
    description: v.optional(v.string()),
    notionPageId: v.optional(v.string()),
    notionPageUrl: v.optional(v.string()),
    notionSyncStatus: v.optional(v.union(v.literal("synced"), v.literal("failed"), v.literal("pending"))),
    notionSyncError: v.optional(v.string()),
    notionLastSyncedAt: v.optional(v.number()),
    externalActionProvider: v.optional(v.string()),
    externalActionSuccess: v.optional(v.boolean()),
    externalActionUrl: v.optional(v.string()),
    externalActionError: v.optional(v.string()),
    externalActionExecutedAt: v.optional(v.number()),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_employee", ["employeeId"])
    .index("by_department", ["departmentId"])
    .index("by_manager", ["managerId"]),

  agents: defineTable({
    tenantId: v.id("tenants"),
    name: v.string(),
    description: v.optional(v.string()),
    status: v.union(v.literal("active"), v.literal("inactive"), v.literal("processing")),
    lastAction: v.optional(v.string()),
    lastActionTime: v.optional(v.number()),
    type: v.optional(v.string()),
  }).index("by_tenant", ["tenantId"]),

  auditLogs: defineTable({
    tenantId: v.id("tenants"),
    action: v.string(),
    actorId: v.optional(v.id("users")),
    createdAt: v.number(),
  }).index("by_tenant", ["tenantId"]),
});
