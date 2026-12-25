import { action, internalAction, internalMutation, internalQuery, query } from "./_generated/server";
import { v } from "convex/values";
import { internal, api } from "./_generated/api";
import { requireRole } from "./lib/tenant";
import { fetchWithTimeout } from "./lib/http";
import { truncateErrorMessage } from "./lib/validation";

interface ReasoningEntry {
  agent: string;
  decision: string;
  reasoning: string;
  timestamp: number;
}

/** Internal mutation to update Notion sync status and URLs on a request document. */
export const updateNotionSyncStatus = internalMutation({
  args: {
    requestId: v.id("requests"),
    status: v.union(v.literal("synced"), v.literal("failed"), v.literal("pending")),
    pageId: v.optional(v.string()),
    pageUrl: v.optional(v.string()),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { requestId, status, pageId, pageUrl, error }) => {
    const patch: Record<string, unknown> = {
      notionSyncStatus: status,
      notionLastSyncedAt: Date.now(),
    };

    if (pageId) patch.notionPageId = pageId;
    if (pageUrl) patch.notionPageUrl = pageUrl;
    patch.notionSyncError = error ?? undefined;

    await ctx.db.patch(requestId, patch);
  },
});

/** Internal query to fetch enriched request context for Notion payload generation. */
export const getRequestDetailsForNotion = internalQuery({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }) => {
    const request = await ctx.db.get(requestId);
    if (!request) return null;

    const employee = await ctx.db.get(request.employeeId);
    let departmentName: string | undefined = undefined;
    if (request.departmentId) {
      const dept = await ctx.db.get(request.departmentId);
      departmentName = dept?.name;
    }

    return {
      request,
      employeeName: employee?.name || employee?.email?.split("@")[0] || "Employee",
      employeeEmail: employee?.email ?? "no-email@company.com",
      departmentName: departmentName ?? "No department",
      reasoningLog: (request.reasoningLog ?? []) as ReasoningEntry[],
    };
  },
});

/** Internal query verifying the caller is admin/hr/manager and owns the request's tenant. */
export const verifyRequestAccess = internalQuery({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }) => {
    const caller = await requireRole(ctx, ["admin", "hr", "manager"]);
    const request = await ctx.db.get(requestId);
    if (!request || request.tenantId !== caller.tenantId) {
      throw new Error("Request not found in your company");
    }
    return { requestId: request._id, tenantId: caller.tenantId! };
  },
});

/** Internal query verifying caller has admin/hr/manager privileges for bulk actions. */
export const verifyBulkSyncAccess = internalQuery({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["admin", "hr", "manager"]);
    return { tenantId: caller.tenantId! };
  },
});

/** Public action to sync or update a single request in Notion (admin/hr/manager, same tenant). */
export const syncRequestToNotion = action({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }): Promise<{ success: boolean; error?: string; pageUrl?: string }> => {
    await ctx.runQuery(internal.notion.verifyRequestAccess, { requestId });
    return await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
  },
});

/** Internal action performing the Notion API sync (scheduled by backend mutations/workflows). */
export const syncRequestToNotionInternal = internalAction({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }): Promise<{ success: boolean; error?: string; pageUrl?: string }> => {
    const apiKey = process.env.NOTION_API_KEY;
    const databaseId = process.env.NOTION_DATABASE_ID;

    if (!apiKey || !databaseId) {
      const errorMsg = !apiKey
        ? "NOTION_API_KEY environment variable is not configured on the Convex backend."
        : "NOTION_DATABASE_ID environment variable is not configured on the Convex backend.";

      await ctx.runMutation(internal.notion.updateNotionSyncStatus, {
        requestId,
        status: "failed",
        error: errorMsg,
      });

      return { success: false, error: errorMsg };
    }

    const details = await ctx.runQuery(internal.notion.getRequestDetailsForNotion, { requestId });
    if (!details) {
      const errorMsg = "Request record not found in Convex database.";
      await ctx.runMutation(internal.notion.updateNotionSyncStatus, {
        requestId,
        status: "failed",
        error: errorMsg,
      });
      return { success: false, error: errorMsg };
    }

    const { request, employeeName, employeeEmail, departmentName, reasoningLog } = details;

    // Extract Policy Agent, Finance Agent, Conflict, and Manager reasoning logs
    const policyLog = reasoningLog.find((r) => r.agent.includes("Policy"));
    const financeLog = reasoningLog.find((r) => r.agent.includes("Finance"));
    const conflictLog = reasoningLog.find((r) => r.decision === "CONFLICT");
    const managerLog = reasoningLog.find((r) => r.agent.includes("Manager"));

    const policyDecision = policyLog ? policyLog.decision : "PENDING";
    const policyReason = policyLog ? policyLog.reasoning : "Pending policy evaluation";

    const financeDecision = financeLog ? financeLog.decision : (request.amount !== undefined ? "PENDING" : "N/A");
    const financeReason = financeLog ? financeLog.reasoning : (request.amount !== undefined ? "Pending finance evaluation" : "Non-financial request type");

    const conflictText = conflictLog ? conflictLog.reasoning : "None";

    const managerDecision = managerLog
      ? managerLog.decision
      : (request.status === "approved" ? "APPROVED" : request.status === "rejected" ? "REJECTED" : "PENDING");

    const managerReason = managerLog
      ? managerLog.reasoning
      : (request.status === "approved" || request.status === "rejected"
          ? `Request marked as ${request.status.toUpperCase()}`
          : "Pending manager review");

    const pageTitle = `[${request.type.toUpperCase()}] ${request.title || "Request"} - ${employeeName}`;

    try {
      // Build exact properties payload according to Notion database schema
      const properties: Record<string, unknown> = {
        "Name": {
          title: [{ text: { content: pageTitle } }]
        },
        "Request ID": {
          rich_text: [{ text: { content: String(requestId) } }]
        },
        "Employee": {
          rich_text: [{ text: { content: `${employeeName} (${employeeEmail})` } }]
        },
        "Department": {
          rich_text: [{ text: { content: departmentName } }]
        },
        "Type": {
          select: { name: request.type }
        },
        "Status": {
          select: { name: request.status }
        },
        "Policy Decision": {
          select: { name: policyDecision }
        },
        "Policy Reason": {
          rich_text: [{ text: { content: policyReason.slice(0, 2000) } }]
        },
        "Finance Decision": {
          select: { name: financeDecision }
        },
        "Finance Reason": {
          rich_text: [{ text: { content: financeReason.slice(0, 2000) } }]
        },
        "AI Conflict": {
          rich_text: [{ text: { content: conflictText.slice(0, 2000) } }]
        },
        "Manager Decision": {
          select: { name: managerDecision }
        },
        "Manager Reason": {
          rich_text: [{ text: { content: managerReason.slice(0, 2000) } }]
        },
        "Submitted At": {
          date: { start: new Date(request.createdAt).toISOString() }
        },
        "Last Updated": {
          date: { start: new Date().toISOString() }
        }
      };

      if (request.amount !== undefined) {
        properties["Amount"] = { number: request.amount };
      }

      // Page Body blocks for rich in-page reading
      const childrenBlocks: Record<string, unknown>[] = [
        {
          object: "block",
          type: "heading_1",
          heading_1: {
            rich_text: [{ type: "text", text: { content: "📋 AIFlow Enterprise Request Audit Log" } }]
          }
        },
        {
          object: "block",
          type: "callout",
          callout: {
            rich_text: [
              {
                type: "text",
                text: {
                  content: `Request ID: ${requestId}\nEmployee: ${employeeName} (${employeeEmail})\nDepartment: ${departmentName}\nType: ${request.type.toUpperCase()}\nAmount: ${request.amount !== undefined ? `$${request.amount.toLocaleString()}` : "N/A"}\nStatus: ${request.status.toUpperCase()}\nSubmitted At: ${new Date(request.createdAt).toISOString()}`
                }
              }
            ],
            icon: { type: "emoji", emoji: "📌" }
          }
        },
        {
          object: "block",
          type: "heading_2",
          heading_2: {
            rich_text: [{ type: "text", text: { content: "🤖 AI Agent & Human Manager Evaluation" } }]
          }
        },
        {
          object: "block",
          type: "bulleted_list_item",
          bulleted_list_item: {
            rich_text: [{ type: "text", text: { content: `Policy Agent (${policyDecision}): ${policyReason}` } }]
          }
        },
        {
          object: "block",
          type: "bulleted_list_item",
          bulleted_list_item: {
            rich_text: [{ type: "text", text: { content: `Finance Agent (${financeDecision}): ${financeReason}` } }]
          }
        },
        {
          object: "block",
          type: "bulleted_list_item",
          bulleted_list_item: {
            rich_text: [{ type: "text", text: { content: `AI Conflict Status: ${conflictText}` } }]
          }
        },
        {
          object: "block",
          type: "bulleted_list_item",
          bulleted_list_item: {
            rich_text: [{ type: "text", text: { content: `Manager Approval (${managerDecision}): ${managerReason}` } }]
          }
        }
      ];

      if (request.externalActionProvider) {
        childrenBlocks.push(
          {
            object: "block",
            type: "heading_2",
            heading_2: {
              rich_text: [{ type: "text", text: { content: "🚀 External Integration Action" } }]
            }
          },
          {
            object: "block",
            type: "paragraph",
            paragraph: {
              rich_text: [
                {
                  type: "text",
                  text: {
                    content: `Provider: ${request.externalActionProvider} | Outcome: ${request.externalActionSuccess ? "SUCCESS" : "FAILED"}\nURL/Reference: ${request.externalActionUrl || "N/A"}${request.externalActionError ? `\nError: ${request.externalActionError}` : ""}`
                  }
                }
              ]
            }
          }
        );
      }

      let response: Response;
      const pageId = request.notionPageId;

      if (pageId) {
        // UPDATE existing Notion page
        response = await fetchWithTimeout(`https://api.notion.com/v1/pages/${encodeURIComponent(pageId)}`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Notion-Version": "2022-06-28",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ properties }),
        });
      } else {
        // CREATE new Notion page
        response = await fetchWithTimeout("https://api.notion.com/v1/pages", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Notion-Version": "2022-06-28",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            parent: { database_id: databaseId },
            properties,
            children: childrenBlocks,
          }),
        });
      }

      if (!response.ok) {
        const errorText = await response.text();
        let parsedMessage = errorText;
        try {
          const jsonErr = JSON.parse(errorText);
          parsedMessage = jsonErr.message || errorText;
        } catch {
          // errorText is not valid JSON; fall back to the raw text above.
        }

        const fullErr = truncateErrorMessage(`Notion API Error ${response.status}: ${parsedMessage}`);
        await ctx.runMutation(internal.notion.updateNotionSyncStatus, {
          requestId,
          status: "failed",
          error: fullErr,
        });

        return { success: false, error: fullErr };
      }

      const pageData: { id: string; url?: string } = await response.json();
      const newPageId: string = pageData.id;
      const newPageUrl: string = pageData.url || `https://notion.so/${newPageId.replace(/-/g, "")}`;

      await ctx.runMutation(internal.notion.updateNotionSyncStatus, {
        requestId,
        status: "synced",
        pageId: newPageId,
        pageUrl: newPageUrl,
      });

      return { success: true, pageUrl: newPageUrl };
    } catch (err: unknown) {
      const errorMsg = truncateErrorMessage(err);
      await ctx.runMutation(internal.notion.updateNotionSyncStatus, {
        requestId,
        status: "failed",
        error: errorMsg,
      });
      return { success: false, error: errorMsg };
    }
  },
});

/** Query for Audit Trail dashboard listing requests with Notion sync details. */
export const listAuditTrail = query({
  args: {},
  handler: async (ctx) => {
    const caller = await requireRole(ctx, ["admin", "hr", "manager"]).catch(() => null);
    if (!caller?.tenantId) return [];

    const tenantRequests = await ctx.db
      .query("requests")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .order("desc")
      .collect();

    const users = await ctx.db
      .query("users")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .collect();
    const userMap = new Map(users.map((u) => [u._id, u]));

    const departments = await ctx.db
      .query("departments")
      .withIndex("by_tenant", (q) => q.eq("tenantId", caller.tenantId!))
      .collect();
    const deptMap = new Map(departments.map((d) => [d._id, d.name]));

    return tenantRequests.map((r) => {
      const employee = userMap.get(r.employeeId);
      const departmentName = r.departmentId ? deptMap.get(r.departmentId) : undefined;

      return {
        ...r,
        employeeName: employee?.name || employee?.email?.split("@")[0] || "Employee",
        employeeEmail: employee?.email ?? "no-email@company.com",
        departmentName: departmentName ?? "No department",
      };
    });
  },
});

/** Action to trigger bulk re-sync of all unsynced or failed tenant requests to Notion. */
export const syncAllTenantRequests = action({
  args: {},
  handler: async (ctx) => {
    await ctx.runQuery(internal.notion.verifyBulkSyncAccess, {});
    const requests = await ctx.runQuery(api.notion.listAuditTrail);
    const results: Array<{ requestId: string; success: boolean; error?: string; pageUrl?: string }> = [];

    for (const req of requests) {
      const res = await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId: req._id });
      results.push({ requestId: req._id, ...res });
    }

    return results;
  },
});
