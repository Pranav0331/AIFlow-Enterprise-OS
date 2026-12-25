import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { MockDatabase, createMockCtx, getHandler } from "./helpers/mockConvex";

let mockAuthUserId: string | null = null;
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: vi.fn(async () => mockAuthUserId),
}));

import * as agentWorkflow from "../convex/agentWorkflow";
import * as notion from "../convex/notion";
import * as externalActions from "../convex/externalActions";

describe("Convex AI Workflow, Notion Sync & External Actions", () => {
  let db: MockDatabase;
  let tenantA: string;
  let tenantB: string;
  let deptEng: string;
  let adminA: string;
  let empA: string;
  let empB: string;
  const origEnv = { ...process.env };

  beforeEach(() => {
    db = new MockDatabase();
    mockAuthUserId = null;
    process.env = { ...origEnv };
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_KEY;
    delete process.env.CONVEX_GEMINI_API_KEY;
    delete process.env.NOTION_API_KEY;
    delete process.env.NOTION_DATABASE_ID;
    delete process.env.GITHUB_TOKEN;
    delete process.env.GITHUB_REPO;
    delete process.env.SLACK_WEBHOOK_URL;
    delete process.env.GOOGLE_CALENDAR_WEBHOOK_URL;

    tenantA = db.seed("tenants", { name: "Acme", joinCode: "ACME12", createdAt: 100 });
    tenantB = db.seed("tenants", { name: "Other", joinCode: "OTHR34", createdAt: 200 });
    deptEng = db.seed("departments", { tenantId: tenantA, name: "Engineering" });
    db.seed("budgets", { tenantId: tenantA, departmentId: deptEng, allocated: 1000, spent: 200, period: "2026" });
    adminA = db.seed("users", { name: "Admin", email: "admin@acme.com", tenantId: tenantA, role: "admin" });
    empA = db.seed("users", { name: "Alice", email: "alice@acme.com", tenantId: tenantA, role: "employee", departmentId: deptEng });
    empB = db.seed("users", { name: "Bob", email: "bob@other.com", tenantId: tenantB, role: "employee" });
  });

  afterEach(() => {
    process.env = origEnv;
    vi.unstubAllGlobals();
  });

  describe("agentWorkflow", () => {
    it("provisions default agents, evaluates IT + Finance with conflict detection, and schedules Notion sync", async () => {
      const reqId = db.seed("requests", {
        tenantId: tenantA,
        employeeId: empA,
        departmentId: deptEng,
        type: "software",
        title: "Expensive IDE License",
        description: "Need software license",
        amount: 2000, // exceeds remaining 800 budget -> Finance REJECT, Policy/IT APPROVE -> CONFLICT
        status: "policy_review",
        createdAt: 1000,
        reasoningLog: [],
      });

      const ctx = createMockCtx(db);
      ctx.runMutation.mockImplementation(async (_ref, args) => {
        if ("agentName" in args) {
          return await getHandler(agentWorkflow.recordAgentStep)(ctx, args);
        }
        return await getHandler(agentWorkflow.getAgentContext)(ctx, args);
      });

      await getHandler(agentWorkflow.processRequestWorkflow)(ctx, { requestId: reqId });

      const updated = await db.get(reqId);
      expect(updated?.status).toBe("manager_review");
      const log = updated?.reasoningLog as Array<{ agent: string; decision: string }>;
      expect(log.map((e) => e.agent)).toEqual([
        "Policy Agent",
        "IT Agent",
        "Finance Agent",
        "System Synthesizer",
      ]);
      expect(log[0].decision).toBe("APPROVE");
      expect(log[1].decision).toBe("APPROVE");
      expect(log[2].decision).toBe("REJECT");
      expect(log[3].decision).toBe("CONFLICT");
      expect(db.getTable("agents")).toHaveLength(3);
      expect(ctx.scheduler.runAfter).toHaveBeenCalledTimes(1);
    });

    it("passes Gemini API key in x-goog-api-key header (never in URL query string)", async () => {
      process.env.GEMINI_API_KEY = "test-gemini-key";
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "DECISION: REVIEW\nNeeds extra justification." }] } }],
          }),
          { status: 200 }
        )
      );
      vi.stubGlobal("fetch", fetchMock);

      const reqId = db.seed("requests", {
        tenantId: tenantA,
        employeeId: empA,
        departmentId: deptEng,
        type: "leave",
        title: "Sabbatical",
        description: "Extended leave",
        status: "policy_review",
        createdAt: 1000,
        reasoningLog: [],
      });

      const ctx = createMockCtx(db);
      ctx.runMutation.mockImplementation(async (_ref, args) => {
        if ("agentName" in args) {
          return await getHandler(agentWorkflow.recordAgentStep)(ctx, args);
        }
        return await getHandler(agentWorkflow.getAgentContext)(ctx, args);
      });

      await getHandler(agentWorkflow.processRequestWorkflow)(ctx, { requestId: reqId });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(calledUrl).not.toContain("test-gemini-key");
      expect(calledUrl).not.toContain("?key=");
      expect((calledInit.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-gemini-key");

      const updated = await db.get(reqId);
      const log = updated?.reasoningLog as Array<{ decision: string }>;
      expect(log[0].decision).toBe("REVIEW");
    });

    it("falls back to rule-based evaluation when Gemini returns non-200 or throws", async () => {
      process.env.GEMINI_API_KEY = "test-gemini-key";
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("err", { status: 500 })));

      const reqId = db.seed("requests", {
        tenantId: tenantA,
        employeeId: empA,
        departmentId: deptEng,
        type: "equipment",
        title: "Unauthorized gear",
        description: "duplicate license request",
        amount: 100,
        status: "policy_review",
        createdAt: 1000,
        reasoningLog: [],
      });

      const ctx = createMockCtx(db);
      ctx.runMutation.mockImplementation(async (_ref, args) => {
        if ("agentName" in args) {
          return await getHandler(agentWorkflow.recordAgentStep)(ctx, args);
        }
        return await getHandler(agentWorkflow.getAgentContext)(ctx, args);
      });

      await getHandler(agentWorkflow.processRequestWorkflow)(ctx, { requestId: reqId });
      const log = (await db.get(reqId))?.reasoningLog as Array<{ agent: string; decision: string }>;
      expect(log.find((e) => e.agent === "IT Agent")?.decision).toBe("REJECT");
      expect(log.find((e) => e.agent === "Finance Agent")?.decision).toBe("APPROVE");
    });

    it("covers policy violations, duplicate license flag, missing budget/amount, and Gemini network errors", async () => {
      db.seed("policies", { tenantId: tenantA, type: "software", rules: { note: "prohibited tool" }, active: true });
      const deptNoBudget = db.seed("departments", { tenantId: tenantA, name: "Design" });

      const dupReq = db.seed("requests", {
        tenantId: tenantA,
        employeeId: empA,
        departmentId: deptNoBudget,
        type: "software",
        title: "Second Seat",
        description: "duplicate license for existing seat",
        status: "policy_review",
        createdAt: 1000,
        reasoningLog: [],
      });

      const highValueReq = db.seed("requests", {
        tenantId: tenantA,
        employeeId: empA,
        departmentId: deptNoBudget,
        type: "expense",
        title: "Big Expense",
        description: "short",
        amount: 9000,
        status: "policy_review",
        createdAt: 1000,
        reasoningLog: [],
      });

      const ctx = createMockCtx(db);
      ctx.runMutation.mockImplementation(async (_ref, args) => {
        if ("agentName" in args) {
          return await getHandler(agentWorkflow.recordAgentStep)(ctx, args);
        }
        return await getHandler(agentWorkflow.getAgentContext)(ctx, args);
      });

      await getHandler(agentWorkflow.processRequestWorkflow)(ctx, { requestId: dupReq });
      const dupLog = (await db.get(dupReq))?.reasoningLog as Array<{ agent: string; decision: string }>;
      expect(dupLog.find((e) => e.agent === "Policy Agent")?.decision).toBe("REJECT");
      expect(dupLog.find((e) => e.agent === "IT Agent")?.decision).toBe("FLAG");
      expect(dupLog.find((e) => e.agent === "Finance Agent")?.decision).toBe("REVIEW");

      // Test Gemini fetch rejection fallback
      process.env.GEMINI_API_KEY = "test-key";
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));
      await getHandler(agentWorkflow.processRequestWorkflow)(ctx, { requestId: highValueReq });
      const hvLog = (await db.get(highValueReq))?.reasoningLog as Array<{ agent: string; decision: string }>;
      expect(hvLog.find((e) => e.agent === "Policy Agent")?.decision).toBe("REVIEW");
      expect(hvLog.find((e) => e.agent === "Finance Agent")?.decision).toBe("REVIEW");
    });
  });

  describe("notion sync", () => {
    it("enforces role and tenant checks on public syncRequestToNotion and syncAllTenantRequests", async () => {
      const reqA = db.seed("requests", { tenantId: tenantA, employeeId: empA, type: "leave", status: "approved", createdAt: 10 });
      const reqB = db.seed("requests", { tenantId: tenantB, employeeId: empB, type: "leave", status: "approved", createdAt: 20 });

      const ctx = createMockCtx(db);
      ctx.runQuery.mockImplementation(async (_ref, args) => {
        if (args && "requestId" in args) {
          return await getHandler(notion.verifyRequestAccess)(ctx, args);
        }
        return await getHandler(notion.verifyBulkSyncAccess)(ctx, {});
      });

      // Employee rejected
      mockAuthUserId = empA;
      await expect(getHandler(notion.syncRequestToNotion)(ctx, { requestId: reqA })).rejects.toThrow("Not authorized");
      await expect(getHandler(notion.syncAllTenantRequests)(ctx, {})).rejects.toThrow("Not authorized");

      // Cross-tenant admin rejected
      mockAuthUserId = adminA;
      await expect(getHandler(notion.syncRequestToNotion)(ctx, { requestId: reqB })).rejects.toThrow(/not found in your company/i);
    });

    it("fails gracefully when Notion env vars are missing", async () => {
      const reqA = db.seed("requests", { tenantId: tenantA, employeeId: empA, type: "leave", status: "approved", createdAt: 10 });
      const ctx = createMockCtx(db);
      ctx.runMutation.mockImplementation(async (_ref, args) => {
        return await getHandler(notion.updateNotionSyncStatus)(ctx, args);
      });

      const res = await getHandler<Record<string, unknown>, { success: boolean; error?: string }>(
        notion.syncRequestToNotionInternal
      )(ctx, { requestId: reqA });
      expect(res.success).toBe(false);
      expect(res.error).toContain("NOTION_API_KEY");
      expect((await db.get(reqA))?.notionSyncStatus).toBe("failed");
    });

    it("creates and updates Notion pages successfully and handles API errors", async () => {
      process.env.NOTION_API_KEY = "ntn_test";
      process.env.NOTION_DATABASE_ID = "db_123";
      const reqA = db.seed("requests", {
        tenantId: tenantA,
        employeeId: empA,
        departmentId: deptEng,
        type: "expense",
        title: "Flight",
        amount: 300,
        status: "approved",
        createdAt: 10,
        externalActionProvider: "Slack",
        externalActionSuccess: true,
        externalActionUrl: "https://slack.com/ok",
      });

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: "page-1", url: "https://notion.so/page-1" }), { status: 200 })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: "page-1", url: "https://notion.so/page-1" }), { status: 200 })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 })
        );
      vi.stubGlobal("fetch", fetchMock);

      const ctx = createMockCtx(db);
      ctx.runQuery.mockImplementation(async (_ref, args) => {
        return await getHandler(notion.getRequestDetailsForNotion)(ctx, args);
      });
      ctx.runMutation.mockImplementation(async (_ref, args) => {
        return await getHandler(notion.updateNotionSyncStatus)(ctx, args);
      });

      // Create
      const created = await getHandler<Record<string, unknown>, { success: boolean; pageUrl?: string }>(
        notion.syncRequestToNotionInternal
      )(ctx, { requestId: reqA });
      expect(created).toEqual({ success: true, pageUrl: "https://notion.so/page-1" });
      expect((await db.get(reqA))?.notionPageId).toBe("page-1");

      // Update (PATCH)
      const updated = await getHandler<Record<string, unknown>, { success: boolean }>(
        notion.syncRequestToNotionInternal
      )(ctx, { requestId: reqA });
      expect(updated.success).toBe(true);
      expect((fetchMock.mock.calls[1][1] as RequestInit).method).toBe("PATCH");

      // API Error
      const failed = await getHandler<Record<string, unknown>, { success: boolean; error?: string }>(
        notion.syncRequestToNotionInternal
      )(ctx, { requestId: reqA });
      expect(failed.success).toBe(false);
      expect(failed.error).toContain("401");

      // listAuditTrail returns enriched records
      mockAuthUserId = adminA;
      const trail = await getHandler<Record<string, never>, Array<{ departmentName: string }>>(notion.listAuditTrail)(ctx, {});
      expect(trail[0].departmentName).toBe("Engineering");

      // Public syncRequestToNotion and syncAllTenantRequests succeed for admin
      ctx.runQuery.mockImplementation(async (_ref, args) => {
        if (args && "requestId" in args) {
          return await getHandler(notion.verifyRequestAccess)(ctx, args);
        }
        return await getHandler(notion.verifyBulkSyncAccess)(ctx, {});
      });
      ctx.runAction.mockResolvedValue({ success: true, pageUrl: "https://notion.so/page-1" });
      const singleRes = await getHandler<Record<string, unknown>, { success: boolean }>(notion.syncRequestToNotion)(ctx, { requestId: reqA });
      expect(singleRes.success).toBe(true);
    });

    it("handles syncAllTenantRequests and missing request records", async () => {
      process.env.NOTION_API_KEY = "ntn_test";
      process.env.NOTION_DATABASE_ID = "db_123";
      const reqA = db.seed("requests", { tenantId: tenantA, employeeId: empA, type: "leave", status: "approved", createdAt: 10 });
      const ctx = createMockCtx(db);
      ctx.runMutation.mockImplementation(async (_ref, args) => {
        return await getHandler(notion.updateNotionSyncStatus)(ctx, args);
      });
      ctx.runQuery.mockResolvedValueOnce(null);
      const missing = await getHandler<Record<string, unknown>, { success: boolean; error?: string }>(
        notion.syncRequestToNotionInternal
      )(ctx, { requestId: reqA });
      expect(missing.success).toBe(false);
      expect(missing.error).toContain("not found");

      mockAuthUserId = adminA;
      ctx.runQuery
        .mockImplementationOnce(async () => await getHandler(notion.verifyBulkSyncAccess)(ctx, {}))
        .mockImplementationOnce(async () => await getHandler(notion.listAuditTrail)(ctx, {}));
      ctx.runAction.mockResolvedValue({ success: true });
      const bulk = await getHandler<Record<string, never>, Array<{ success: boolean }>>(notion.syncAllTenantRequests)(ctx, {});
      expect(bulk).toHaveLength(1);
      expect(bulk[0].success).toBe(true);
    });
  });

  describe("externalActions", () => {
    it("blocks unauthorized access and non-approved requests", async () => {
      const reqA = db.seed("requests", { tenantId: tenantA, employeeId: empA, type: "software", status: "manager_review", createdAt: 100 });
      const ctx = createMockCtx(db);
      ctx.runQuery.mockImplementation(async (_ref, args) => {
        return await getHandler(externalActions.getRequestForExternalAction)(ctx, args);
      });

      const gate = await getHandler<Record<string, unknown>, { success: boolean; provider: string }>(
        externalActions.executeExternalActionInternal
      )(ctx, { requestId: reqA });
      expect(gate.success).toBe(false);
      expect(gate.provider).toBe("Security Gate");

      // Public action verifies RBAC
      ctx.runQuery.mockImplementationOnce(async (_ref, args) => {
        return await getHandler(notion.verifyRequestAccess)(ctx, args);
      });
      mockAuthUserId = empA;
      await expect(getHandler(externalActions.executeExternalAction)(ctx, { requestId: reqA })).rejects.toThrow("Not authorized");
    });

    it("rejects invalid GITHUB_REPO and non-HTTPS webhooks", async () => {
      const ghReq = db.seed("requests", { tenantId: tenantA, employeeId: empA, type: "equipment", status: "approved", createdAt: 100 });
      const slackReq = db.seed("requests", { tenantId: tenantA, employeeId: empA, type: "expense", status: "approved", createdAt: 100 });
      const calReq = db.seed("requests", { tenantId: tenantA, employeeId: empA, type: "leave", status: "approved", createdAt: 100 });

      const ctx = createMockCtx(db);
      ctx.runQuery.mockImplementation(async (_ref, args) => {
        return await getHandler(externalActions.getRequestForExternalAction)(ctx, args);
      });
      ctx.runMutation.mockImplementation(async (_ref, args) => {
        return await getHandler(externalActions.recordExternalActionResult)(ctx, args);
      });
      ctx.runAction.mockResolvedValue({ success: true });

      process.env.GITHUB_REPO = "../bad-repo";
      const ghRes = await getHandler<Record<string, unknown>, { success: boolean; error?: string }>(
        externalActions.executeExternalActionInternal
      )(ctx, { requestId: ghReq });
      expect(ghRes.success).toBe(false);
      expect(ghRes.error).toContain("GITHUB_REPO");

      process.env.SLACK_WEBHOOK_URL = "http://insecure.example.com/hook";
      const slackRes = await getHandler<Record<string, unknown>, { success: boolean; error?: string }>(
        externalActions.executeExternalActionInternal
      )(ctx, { requestId: slackReq });
      expect(slackRes.success).toBe(false);
      expect(slackRes.error).toContain("HTTPS");

      process.env.GOOGLE_CALENDAR_WEBHOOK_URL = "http://insecure.example.com/cal";
      const calRes = await getHandler<Record<string, unknown>, { success: boolean; error?: string }>(
        externalActions.executeExternalActionInternal
      )(ctx, { requestId: calReq });
      expect(calRes.success).toBe(false);
      expect(calRes.error).toContain("HTTPS");
    });

    it("executes live GitHub, Slack, and Google Calendar integrations and marks simulated fallbacks clearly", async () => {
      const ghReq = db.seed("requests", { tenantId: tenantA, employeeId: empA, departmentId: deptEng, type: "software", title: "Figma", status: "approved", createdAt: 1234 });
      const slackReq = db.seed("requests", { tenantId: tenantA, employeeId: empA, type: "travel", title: "Summit", amount: 500, status: "approved", createdAt: 1234 });
      const calReq = db.seed("requests", { tenantId: tenantA, employeeId: empA, type: "leave", title: "PTO", status: "approved", createdAt: 1234 });

      const ctx = createMockCtx(db);
      ctx.runQuery.mockImplementation(async (_ref, args) => {
        return await getHandler(externalActions.getRequestForExternalAction)(ctx, args);
      });
      ctx.runMutation.mockImplementation(async (_ref, args) => {
        return await getHandler(externalActions.recordExternalActionResult)(ctx, args);
      });
      ctx.runAction.mockResolvedValue({ success: true });

      // Simulated fallbacks when env vars unset
      await getHandler(externalActions.executeExternalActionInternal)(ctx, { requestId: ghReq });
      expect((await db.get(ghReq))?.externalActionProvider).toBe("GitHub (Simulated)");
      await getHandler(externalActions.executeExternalActionInternal)(ctx, { requestId: slackReq });
      expect((await db.get(slackReq))?.externalActionProvider).toBe("Slack (Simulated)");
      await getHandler(externalActions.executeExternalActionInternal)(ctx, { requestId: calReq });
      expect((await db.get(calReq))?.externalActionProvider).toBe("Google Calendar (Simulated)");

      // Live calls mocked
      await db.patch(ghReq, { status: "approved" });
      await db.patch(slackReq, { status: "approved" });
      await db.patch(calReq, { status: "approved" });
      process.env.GITHUB_TOKEN = "ghp_mock";
      process.env.GITHUB_REPO = "org/it-ops";
      process.env.SLACK_WEBHOOK_URL = "https://hooks.slack.com/services/T/B/X";
      process.env.GOOGLE_CALENDAR_WEBHOOK_URL = "https://calendar.example.com/hook";

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ number: 42, html_url: "https://github.com/org/it-ops/issues/42" }), { status: 201 }))
        .mockResolvedValueOnce(new Response("ok", { status: 200 }))
        .mockResolvedValueOnce(new Response("ok", { status: 200 }));
      vi.stubGlobal("fetch", fetchMock);

      const liveGh = await getHandler<Record<string, unknown>, { success: boolean; url?: string }>(
        externalActions.executeExternalActionInternal
      )(ctx, { requestId: ghReq });
      expect(liveGh).toEqual({ success: true, provider: "GitHub", url: "https://github.com/org/it-ops/issues/42" });

      const liveSlack = await getHandler<Record<string, unknown>, { success: boolean }>(
        externalActions.executeExternalActionInternal
      )(ctx, { requestId: slackReq });
      expect(liveSlack.success).toBe(true);

      const liveCal = await getHandler<Record<string, unknown>, { success: boolean }>(
        externalActions.executeExternalActionInternal
      )(ctx, { requestId: calReq });
      expect(liveCal.success).toBe(true);

      // Non-200 error handling across providers
      await db.patch(ghReq, { status: "approved" });
      await db.patch(slackReq, { status: "approved" });
      await db.patch(calReq, { status: "approved" });
      fetchMock
        .mockResolvedValueOnce(new Response("boom", { status: 500 }))
        .mockResolvedValueOnce(new Response("boom", { status: 502 }))
        .mockResolvedValueOnce(new Response("boom", { status: 503 }));

      expect((await getHandler<Record<string, unknown>, { success: boolean }>(externalActions.executeExternalActionInternal)(ctx, { requestId: ghReq })).success).toBe(false);
      expect((await getHandler<Record<string, unknown>, { success: boolean }>(externalActions.executeExternalActionInternal)(ctx, { requestId: slackReq })).success).toBe(false);
      expect((await getHandler<Record<string, unknown>, { success: boolean }>(externalActions.executeExternalActionInternal)(ctx, { requestId: calReq })).success).toBe(false);
    });
  });
});
