import { describe, it, expect, vi, beforeEach } from "vitest";
import { MockDatabase, createMockCtx, getHandler } from "./helpers/mockConvex";

let mockAuthUserId: string | null = null;
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: vi.fn(async () => mockAuthUserId),
}));

import { getCallerTenantId, requireUser, requireRole } from "../convex/lib/tenant";
import * as tenants from "../convex/tenants";
import * as join from "../convex/join";
import * as users from "../convex/users";
import * as departments from "../convex/departments";
import * as policies from "../convex/policies";
import * as requests from "../convex/requests";
import * as agents from "../convex/agents";
import * as analytics from "../convex/analytics";
import * as auditLogs from "../convex/auditLogs";

describe("Convex Auth, RBAC, Tenant Isolation & Core CRUD", () => {
  let db: MockDatabase;
  let tenantA: string;
  let tenantB: string;
  let deptA1: string;
  let deptA2: string;
  let deptB1: string;
  let adminA: string;
  let hrA: string;
  let mgrA1: string;
  let empA1: string;
  let empA2: string;
  let empB1: string;

  beforeEach(() => {
    db = new MockDatabase();
    mockAuthUserId = null;

    tenantA = db.seed("tenants", { name: "Acme Corp", joinCode: "ACME123", plan: "free", createdAt: 100 });
    tenantB = db.seed("tenants", { name: "Globex", joinCode: "GLOB999", plan: "pro", createdAt: 200 });

    deptA1 = db.seed("departments", { tenantId: tenantA, name: "Engineering" });
    deptA2 = db.seed("departments", { tenantId: tenantA, name: "Sales" });
    deptB1 = db.seed("departments", { tenantId: tenantB, name: "Finance" });

    adminA = db.seed("users", { name: "Alice Admin", email: "alice@acme.com", tenantId: tenantA, role: "admin", isActive: true });
    hrA = db.seed("users", { name: "Hannah HR", email: "hr@acme.com", tenantId: tenantA, role: "hr", isActive: true });
    mgrA1 = db.seed("users", { name: "Mark Mgr", email: "mgr@acme.com", tenantId: tenantA, role: "manager", departmentId: deptA1, isActive: true });
    empA1 = db.seed("users", { name: "Eve Eng", email: "eve@acme.com", tenantId: tenantA, role: "employee", departmentId: deptA1, managerId: mgrA1, isActive: true });
    empA2 = db.seed("users", { name: "Sam Sales", email: "sam@acme.com", tenantId: tenantA, role: "employee", departmentId: deptA2, isActive: true });
    empB1 = db.seed("users", { name: "Bob Globex", email: "bob@globex.com", tenantId: tenantB, role: "admin", departmentId: deptB1, isActive: true });
  });

  describe("tenant helpers", () => {
    it("enforces authentication and roles", async () => {
      const ctx = createMockCtx(db);
      expect(await getCallerTenantId(ctx as never)).toBeNull();
      await expect(requireUser(ctx as never)).rejects.toThrow("Not authenticated");

      const orphan = db.seed("users", { name: "Orphan", email: "o@example.com" });
      mockAuthUserId = orphan;
      expect(await getCallerTenantId(ctx as never)).toBeNull();
      await expect(requireRole(ctx as never, ["admin"])).rejects.toThrow("Not part of a company workspace");

      mockAuthUserId = "missing_user";
      await expect(requireUser(ctx as never)).rejects.toThrow("Not authenticated");

      mockAuthUserId = empA1;
      await expect(requireRole(ctx as never, ["admin", "hr"])).rejects.toThrow("Not authorized");

      mockAuthUserId = adminA;
      const caller = await requireRole(ctx as never, ["admin"]);
      expect(caller._id).toBe(adminA);
    });
  });

  describe("tenants & join", () => {
    it("creates a company, enforces validation, rotates join code, and deletes tenant cleanly", async () => {
      const ctx = createMockCtx(db);
      const newUser = db.seed("users", { email: "founder@new.co" });

      mockAuthUserId = null;
      await expect(
        getHandler(tenants.createCompany)(ctx, { companyName: "New Co", name: "Founder" })
      ).rejects.toThrow("Not authenticated");

      mockAuthUserId = adminA;
      await expect(
        getHandler(tenants.createCompany)(ctx, { companyName: "Dup Co", name: "Alice" })
      ).rejects.toThrow(/already belongs/i);

      mockAuthUserId = newUser;
      await expect(
        getHandler(tenants.createCompany)(ctx, { companyName: "  ", name: "Founder" })
      ).rejects.toThrow(/cannot be empty/i);

      const created = await getHandler<{ companyName: string; name: string }, { tenantId: string; joinCode: string }>(
        tenants.createCompany
      )(ctx, { companyName: "  New Co  ", name: "  Founder  " });
      expect(created.joinCode).toMatch(/^[A-Z2-9]{6,8}$/);

      const currentTenant = await getHandler(tenants.current)(ctx, {});
      expect((currentTenant as { name: string }).name).toBe("New Co");

      const access = await getHandler(tenants.getCompanyAccess)(ctx, {});
      expect((access as { joinCode: string }).joinCode).toBe(created.joinCode);

      const rotated = await getHandler<Record<string, never>, string>(tenants.regenerateJoinCode)(ctx, {});
      expect(rotated).toMatch(/^[A-Z2-9]{6,8}$/);

      // Non-admin gets null on getCompanyAccess
      mockAuthUserId = empA1;
      expect(await getHandler(tenants.getCompanyAccess)(ctx, {})).toBeNull();

      // Delete company with wrong name rejected
      mockAuthUserId = newUser;
      db.seed("departments", { tenantId: created.tenantId, name: "Ops" });
      db.seed("authSessions", { userId: newUser });
      await expect(
        getHandler(tenants.deleteCompany)(ctx, { confirmCompanyName: "Wrong Name" })
      ).rejects.toThrow(/does not match/i);

      const res = await getHandler(tenants.deleteCompany)(ctx, { confirmCompanyName: "New Co" });
      expect(res).toEqual({ success: true });
      expect(await db.get(created.tenantId)).toBeNull();
      expect(db.getTable("authSessions")).toHaveLength(0);
    });

    it("lets a new user join with a valid normalized code and blocks invalid/duplicate joins", async () => {
      const ctx = createMockCtx(db);
      const joiner = db.seed("users", { email: "new@acme.com" });

      mockAuthUserId = null;
      await expect(getHandler(join.joinWithCode)(ctx, { code: "acme123" })).rejects.toThrow("Not authenticated");

      mockAuthUserId = empA1;
      await expect(getHandler(join.joinWithCode)(ctx, { code: "acme123" })).rejects.toThrow(/already belongs/i);

      mockAuthUserId = joiner;
      await expect(getHandler(join.joinWithCode)(ctx, { code: "   " })).rejects.toThrow(/required/i);
      await expect(getHandler(join.joinWithCode)(ctx, { code: "NOPE00" })).rejects.toThrow(/Invalid company code/i);

      const joined = await getHandler<{ code: string; name?: string }, { role: string; tenantId: string }>(
        join.joinWithCode
      )(ctx, { code: "  acme123 ", name: "  New Emp " });
      expect(joined).toEqual({ role: "employee", tenantId: tenantA });
      const updated = await db.get(joiner);
      expect(updated?.role).toBe("employee");
      expect(updated?.name).toBe("New Emp");
    });
  });

  describe("users & departments", () => {
    it("enforces role and tenant boundaries in user management", async () => {
      const ctx = createMockCtx(db);

      mockAuthUserId = null;
      expect(await getHandler(users.currentUser)(ctx, {})).toBeNull();
      expect(await getHandler(users.listByTenant)(ctx, {})).toEqual([]);

      // Employee cannot run fixMissingNames or updateRole
      mockAuthUserId = empA1;
      await expect(getHandler(users.fixMissingNames)(ctx, {})).rejects.toThrow("Not authorized");
      await expect(getHandler(users.updateRole)(ctx, { userId: empA2, role: "manager" })).rejects.toThrow("Not authorized");
      expect(await getHandler(users.listManagers)(ctx, {})).toEqual([]);
      expect(await getHandler(users.listMyTeam)(ctx, {})).toEqual([]);
      // Cross-tenant getById returns null
      expect(await getHandler(users.getById)(ctx, { userId: empB1 })).toBeNull();
      expect((await getHandler(users.getById)(ctx, { userId: empA1 }))?._id).toBe(empA1);

      // Self profile update
      await expect(getHandler(users.updateProfile)(ctx, { name: "   " })).rejects.toThrow(/cannot be empty/i);
      await getHandler(users.updateProfile)(ctx, { name: "  Eve Updated " });
      expect((await db.get(empA1))?.name).toBe("Eve Updated");

      // HR cannot modify or deactivate admin account
      mockAuthUserId = hrA;
      await expect(getHandler(users.updateEmployee)(ctx, { userId: adminA, isActive: false })).rejects.toThrow(/Only an admin/i);
      await expect(getHandler(users.updateRole)(ctx, { userId: adminA, role: "employee" })).rejects.toThrow(/Cannot change the admin role/i);
      await expect(getHandler(users.updateRole)(ctx, { userId: hrA, role: "employee" })).rejects.toThrow(/own role/i);

      // Admin updates role, department, manager, and active flag
      mockAuthUserId = adminA;
      await expect(getHandler(users.updateEmployee)(ctx, { userId: adminA, isActive: false })).rejects.toThrow(/Cannot deactivate an admin/i);
      await expect(getHandler(users.updateEmployee)(ctx, { userId: empB1, name: "Hacked" })).rejects.toThrow(/not found in your company/i);
      await expect(getHandler(users.updateEmployee)(ctx, { userId: empA1, departmentId: deptB1 })).rejects.toThrow(/Department not found/i);
      await expect(getHandler(users.updateEmployee)(ctx, { userId: empA1, managerId: empA2 })).rejects.toThrow(/not a manager/i);

      await getHandler(users.updateRole)(ctx, { userId: empA2, role: "manager" });
      await getHandler(users.updateEmployee)(ctx, { userId: empA1, departmentId: deptA2, managerId: empA2, name: "Eve Renamed", isActive: true });
      await getHandler(users.updateEmployee)(ctx, { userId: empA1, departmentId: null, managerId: null });

      const managers = await getHandler<Record<string, never>, Array<{ _id: string }>>(users.listManagers)(ctx, {});
      expect(managers.length).toBeGreaterThanOrEqual(3);

      // listMyTeam scopes properly for manager vs admin/hr
      const adminTeam = await getHandler<Record<string, never>, Array<{ _id: string }>>(users.listMyTeam)(ctx, {});
      expect(adminTeam.length).toBeGreaterThanOrEqual(4);
      mockAuthUserId = mgrA1;
      const mgrTeam = await getHandler<Record<string, never>, Array<{ _id: string }>>(users.listMyTeam)(ctx, {});
      expect(mgrTeam.map((u) => u._id)).toEqual([]); // empA1 moved to deptA2 and managerId cleared

      // fixMissingNames recovers unnamed user from join audit log
      mockAuthUserId = adminA;
      const unnamedId = db.seed("users", { email: "unnamed@acme.com", tenantId: tenantA, role: "employee" });
      db.seed("auditLogs", { tenantId: tenantA, actorId: unnamedId, action: "Pat Recovered joined the company", createdAt: 1 });
      const fixed = await getHandler(users.fixMissingNames)(ctx, {});
      expect(fixed).toEqual({ updated: 1 });
      expect((await db.get(unnamedId))?.name).toBe("Pat Recovered");
    });

    it("manages tenant departments and unassigns members on remove", async () => {
      const ctx = createMockCtx(db);
      mockAuthUserId = null;
      expect(await getHandler(departments.listByTenant)(ctx, {})).toEqual([]);

      mockAuthUserId = adminA;
      const listedBefore = await getHandler<Record<string, never>, Array<{ _id: string }>>(departments.listByTenant)(ctx, {});
      expect(listedBefore).toHaveLength(2);

      await expect(getHandler(departments.create)(ctx, { name: "  " })).rejects.toThrow(/cannot be empty/i);
      const newDept = await getHandler<{ name: string; description?: string }, string>(departments.create)(ctx, {
        name: "Security",
        description: "InfoSec",
      });
      expect(newDept).toBeTruthy();

      await expect(getHandler(departments.remove)(ctx, { departmentId: deptB1 })).rejects.toThrow(/not found/i);
      await getHandler(departments.remove)(ctx, { departmentId: deptA1 });
      expect(await db.get(deptA1)).toBeNull();
      expect((await db.get(empA1))?.departmentId).toBeUndefined();
    });
  });

  describe("policies & requests", () => {
    it("enforces policy tenant isolation and validation", async () => {
      const ctx = createMockCtx(db);
      mockAuthUserId = null;
      expect(await getHandler(policies.listByTenant)(ctx, {})).toEqual([]);

      mockAuthUserId = adminA;
      const polA = await getHandler<{ type: string; rules: unknown; active?: boolean }, string>(policies.create)(ctx, {
        type: "leave",
        rules: { maxDays: 20 },
        active: true,
      });
      await getHandler(policies.create)(ctx, { type: "expense", rules: { maxAmount: 500 }, active: false });
      const allPolicies = await getHandler<Record<string, never>, Array<{ _id: string }>>(policies.listByTenant)(ctx, {});
      expect(allPolicies).toHaveLength(2);
      const polB = db.seed("policies", { tenantId: tenantB, type: "expense", rules: {}, active: true });

      mockAuthUserId = empA1;
      const active = await getHandler<Record<string, never>, Array<{ _id: string }>>(policies.listActive)(ctx, {});
      expect(active.map((p) => p._id)).toEqual([polA]);
      await expect(getHandler(policies.create)(ctx, { type: "travel", rules: {} })).rejects.toThrow("Not authorized");

      mockAuthUserId = hrA;
      await expect(getHandler(policies.update)(ctx, { policyId: polB, active: false })).rejects.toThrow(/not found/i);
      await getHandler(policies.update)(ctx, { policyId: polA, rules: { maxDays: 25 }, active: true });
      expect((await db.get(polA))?.rules).toEqual({ maxDays: 25 });
    });

    it("enforces request scoping, cross-tenant department check, amount validation, and prevents self-approval", async () => {
      const ctx = createMockCtx(db);

      // Create requests across tenants and departments
      mockAuthUserId = empA1;
      await expect(
        getHandler(requests.create)(ctx, { type: "expense", departmentId: deptB1, amount: 50 })
      ).rejects.toThrow(/Department not found/i);
      await expect(
        getHandler(requests.create)(ctx, { type: "expense", amount: -10 })
      ).rejects.toThrow(/non-negative/i);

      const reqA1 = await getHandler<Record<string, unknown>, string>(requests.create)(ctx, {
        type: "expense",
        title: "  Monitor  ",
        amount: 450.555,
        description: "  4K display  ",
      });
      expect(ctx.scheduler.runAfter).toHaveBeenCalledTimes(2);
      expect((await db.get(reqA1))?.amount).toBe(450.56);
      expect((await db.get(reqA1))?.title).toBe("Monitor");

      mockAuthUserId = empA2;
      const reqA2 = await getHandler<Record<string, unknown>, string>(requests.create)(ctx, {
        type: "travel",
        title: "Sales trip",
        amount: 800,
      });

      mockAuthUserId = mgrA1;
      const reqMgr = await getHandler<Record<string, unknown>, string>(requests.create)(ctx, {
        type: "leave",
        title: "Vacation",
      });

      // Employee cannot call listByTenant
      mockAuthUserId = empA1;
      expect(await getHandler(requests.listByTenant)(ctx, {})).toEqual([]);
      expect((await getHandler<Record<string, never>, Array<{ _id: string }>>(requests.listScoped)(ctx, {})).map((r) => r._id)).toEqual([reqA1]);
      expect((await getHandler<Record<string, never>, Array<{ _id: string }>>(requests.listMine)(ctx, {})).map((r) => r._id)).toEqual([reqA1]);

      // Manager only sees team/dept requests (NOT Sales reqA2!)
      mockAuthUserId = mgrA1;
      const mgrQueue = await getHandler<Record<string, never>, Array<{ _id: string }>>(requests.listForManagerDepartment)(ctx, {});
      expect(mgrQueue.map((r) => r._id)).toEqual([reqA1]);
      const mgrScoped = await getHandler<Record<string, never>, Array<{ _id: string }>>(requests.listScoped)(ctx, {});
      expect(mgrScoped.map((r) => r._id)).toContain(reqA1);
      expect(mgrScoped.map((r) => r._id)).not.toContain(reqA2);

      // Manager cannot self-approve
      await expect(
        getHandler(requests.setStatus)(ctx, { requestId: reqMgr, status: "approved" })
      ).rejects.toThrow(/cannot approve or reject their own/i);

      // Manager cannot approve outside their team/dept
      await expect(
        getHandler(requests.setStatus)(ctx, { requestId: reqA2, status: "approved" })
      ).rejects.toThrow(/outside your team/i);

      // Manager CAN approve direct report's request
      await getHandler(requests.setStatus)(ctx, {
        requestId: reqA1,
        status: "approved",
        reason: "Looks good",
      });
      expect((await db.get(reqA1))?.status).toBe("approved");

      // Admin sees all tenant requests and can appendReasoning
      mockAuthUserId = adminA;
      const allA = await getHandler<Record<string, never>, Array<{ _id: string }>>(requests.listByTenant)(ctx, {});
      expect(allA).toHaveLength(3);
      await getHandler(requests.appendReasoning)(ctx, {
        requestId: reqA1,
        entry: { agent: "Audit", decision: "NOTE", reasoning: "Verified", timestamp: 123 },
      });

      // Analytics, agents, auditLogs scoped to tenantA
      const stats = await getHandler<Record<string, never>, { totalRequests: number; approvedRequests: number; userCount: number }>(
        analytics.getAdminAnalytics
      )(ctx, {});
      expect(stats?.totalRequests).toBe(3);
      expect(stats?.approvedRequests).toBe(1);
      expect(stats?.userCount).toBe(5);

      const decisions = await getHandler<Record<string, never>, Array<{ agent: string }>>(agents.getRecentDecisions)(ctx, {});
      expect(decisions.length).toBeGreaterThanOrEqual(2);
      expect(await getHandler(agents.listByTenant)(ctx, {})).toEqual([]);
      expect((await getHandler<Record<string, never>, unknown[]>(auditLogs.listByTenant)(ctx, {})).length).toBeGreaterThanOrEqual(1);

      // Employee cannot read admin analytics
      mockAuthUserId = empA1;
      expect(await getHandler(analytics.getAdminAnalytics)(ctx, {})).toBeNull();
    });
  });
});
