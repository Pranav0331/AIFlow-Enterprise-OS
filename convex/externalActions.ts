import { action, internalAction, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { fetchWithTimeout } from "./lib/http";
import {
  isValidGitHubRepo,
  isValidHttpsWebhookUrl,
  truncateErrorMessage,
} from "./lib/validation";

interface ReasoningEntry {
  agent: string;
  decision: string;
  reasoning: string;
  timestamp: number;
}

/** Record the execution outcome of an external integration action. */
export const recordExternalActionResult = internalMutation({
  args: {
    requestId: v.id("requests"),
    provider: v.string(),
    success: v.boolean(),
    url: v.optional(v.string()),
    error: v.optional(v.string()),
    newStatus: v.union(v.literal("completed"), v.literal("action_failed")),
  },
  handler: async (ctx, { requestId, provider, success, url, error, newStatus }) => {
    const request = await ctx.db.get(requestId);
    if (!request) return;

    const reasoningLog: ReasoningEntry[] = (request.reasoningLog ?? []) as ReasoningEntry[];
    const entryText = success
      ? `External Action Executed (${provider}): ${url ?? "Completed"}`
      : `External Action Failed (${provider}): ${error ?? "Execution Error"}`;

    reasoningLog.push({
      agent: `System Executor (${provider})`,
      decision: success ? "COMPLETED" : "ACTION_FAILED",
      reasoning: entryText,
      timestamp: Date.now(),
    });

    await ctx.db.patch(requestId, {
      status: newStatus,
      externalActionProvider: provider,
      externalActionSuccess: success,
      externalActionUrl: url ?? undefined,
      externalActionError: error ?? undefined,
      externalActionExecutedAt: Date.now(),
      reasoningLog,
    });

    await ctx.db.insert("auditLogs", {
      tenantId: request.tenantId,
      action: `External action [${provider}] ${success ? "succeeded" : "failed"} for request '${request.title || request.type}'`,
      actorId: request.reviewedBy ?? request.employeeId,
      createdAt: Date.now(),
    });
  },
});

/** Helper query to retrieve request details for external action payloads. */
export const getRequestForExternalAction = internalQuery({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }) => {
    const request = await ctx.db.get(requestId);
    if (!request) return null;

    const employee = await ctx.db.get(request.employeeId);
    let departmentName = "General";
    if (request.departmentId) {
      const dept = await ctx.db.get(request.departmentId);
      if (dept) departmentName = dept.name;
    }

    return {
      request,
      employeeName: employee?.name || employee?.email?.split("@")[0] || "Employee",
      employeeEmail: employee?.email ?? "employee@company.com",
      departmentName,
    };
  },
});

/** Public action to execute external integrations ONLY AFTER explicit manager approval and RBAC check. */
export const executeExternalAction = action({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }): Promise<{ success: boolean; provider: string; url?: string; error?: string }> => {
    await ctx.runQuery(internal.notion.verifyRequestAccess, { requestId });
    return await ctx.runAction(internal.externalActions.executeExternalActionInternal, { requestId });
  },
});

/** Internal action executing approved external integrations with input/URL validation and timeouts. */
export const executeExternalActionInternal = internalAction({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }): Promise<{ success: boolean; provider: string; url?: string; error?: string }> => {
    const data = await ctx.runQuery(internal.externalActions.getRequestForExternalAction, { requestId });
    if (!data) return { success: false, provider: "System", error: "Request not found" };

    const { request, employeeName, employeeEmail, departmentName } = data;

    // Safety Gate: ONLY execute if request was approved by Manager
    if (request.status !== "approved") {
      return {
        success: false,
        provider: "Security Gate",
        error: `Cannot execute external action. Request status is '${request.status}' (must be 'approved').`,
      };
    }

    const type = request.type;

    if (type === "software" || type === "equipment") {
      // --- ROUTE 1: GitHub Issue Creation ---
      const provider = "GitHub";
      const token = process.env.GITHUB_TOKEN;
      const repo = (process.env.GITHUB_REPO || "acme-corp/workspace-it").trim();

      if (!isValidGitHubRepo(repo)) {
        const errorMsg = "Invalid GITHUB_REPO configuration (expected owner/repo format).";
        await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
          requestId,
          provider,
          success: false,
          error: errorMsg,
          newStatus: "action_failed",
        });
        await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
        return { success: false, provider, error: errorMsg };
      }

      try {
        if (token) {
          const res = await fetchWithTimeout(`https://api.github.com/repos/${repo}/issues`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/vnd.github+json",
              "User-Agent": "AIFlow-Enterprise-OS",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              title: `[IT Provisioning] ${request.title || type.toUpperCase()} - ${employeeName}`,
              body: `**Request Type**: ${type}\n**Employee**: ${employeeName} (${employeeEmail})\n**Department**: ${departmentName}\n**Amount**: ${request.amount ? `$${request.amount}` : "N/A"}\n\n**Details**:\n${request.description || "No description provided."}`,
              labels: [type, "ai-approved"],
            }),
          });

          if (!res.ok) {
            throw new Error(`GitHub API Error ${res.status}`);
          }

          const issueData: { html_url?: string; number: number } = await res.json();
          const issueUrl = issueData.html_url || `https://github.com/${repo}/issues/${issueData.number}`;

          await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
            requestId,
            provider,
            success: true,
            url: issueUrl,
            newStatus: "completed",
          });

          await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
          return { success: true, provider, url: issueUrl };
        } else {
          // Simulated fallback when GITHUB_TOKEN is unconfigured
          const issueNumber = 100 + (request.createdAt % 900);
          const issueUrl = `https://github.com/${repo}/issues/${issueNumber}`;

          await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
            requestId,
            provider: `${provider} (Simulated)`,
            success: true,
            url: issueUrl,
            newStatus: "completed",
          });

          await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
          return { success: true, provider, url: issueUrl };
        }
      } catch (err: unknown) {
        const errorMsg = truncateErrorMessage(err);
        await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
          requestId,
          provider,
          success: false,
          error: errorMsg,
          newStatus: "action_failed",
        });

        await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
        return { success: false, provider, error: errorMsg };
      }
    } else if (type === "travel" || type === "expense") {
      // --- ROUTE 2: Slack Notification ---
      const provider = "Slack";
      const webhookUrl = process.env.SLACK_WEBHOOK_URL;

      try {
        if (webhookUrl) {
          if (!isValidHttpsWebhookUrl(webhookUrl)) {
            throw new Error("Invalid SLACK_WEBHOOK_URL configuration (must be an HTTPS URL).");
          }

          const res = await fetchWithTimeout(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: `Approved ${type.toUpperCase()} Request\n*Employee*: ${employeeName} (${employeeEmail})\n*Department*: ${departmentName}\n*Amount*: ${request.amount ? `$${request.amount}` : "N/A"}\n*Title*: ${request.title || "No Title"}`,
            }),
          });

          if (!res.ok) {
            throw new Error(`Slack Webhook Error ${res.status}`);
          }

          const slackUrl = "https://slack.com/app_redirect?channel=finance-approvals";
          await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
            requestId,
            provider,
            success: true,
            url: slackUrl,
            newStatus: "completed",
          });

          await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
          return { success: true, provider, url: slackUrl };
        } else {
          const slackUrl = "https://slack.com/app_redirect?channel=finance-approvals";
          await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
            requestId,
            provider: `${provider} (Simulated)`,
            success: true,
            url: slackUrl,
            newStatus: "completed",
          });

          await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
          return { success: true, provider, url: slackUrl };
        }
      } catch (err: unknown) {
        const errorMsg = truncateErrorMessage(err);
        await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
          requestId,
          provider,
          success: false,
          error: errorMsg,
          newStatus: "action_failed",
        });

        await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
        return { success: false, provider, error: errorMsg };
      }
    } else {
      // --- ROUTE 3: Google Calendar Event (leave / other) ---
      const provider = "Google Calendar";
      const calWebhook = process.env.GOOGLE_CALENDAR_WEBHOOK_URL;

      try {
        if (calWebhook) {
          if (!isValidHttpsWebhookUrl(calWebhook)) {
            throw new Error("Invalid GOOGLE_CALENDAR_WEBHOOK_URL configuration (must be an HTTPS URL).");
          }

          const res = await fetchWithTimeout(calWebhook, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              summary: `[Leave] ${employeeName}`,
              description: `Approved Leave Request for ${employeeName} (${departmentName})`,
              startDate: new Date(request.createdAt).toISOString(),
            }),
          });

          if (!res.ok) {
            throw new Error(`Google Calendar API Error ${res.status}`);
          }

          const calUrl = "https://calendar.google.com/calendar/r";
          await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
            requestId,
            provider,
            success: true,
            url: calUrl,
            newStatus: "completed",
          });

          await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
          return { success: true, provider, url: calUrl };
        } else {
          const calUrl = "https://calendar.google.com/calendar/r";
          await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
            requestId,
            provider: `${provider} (Simulated)`,
            success: true,
            url: calUrl,
            newStatus: "completed",
          });

          await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
          return { success: true, provider, url: calUrl };
        }
      } catch (err: unknown) {
        const errorMsg = truncateErrorMessage(err);
        await ctx.runMutation(internal.externalActions.recordExternalActionResult, {
          requestId,
          provider,
          success: false,
          error: errorMsg,
          newStatus: "action_failed",
        });

        await ctx.runAction(internal.notion.syncRequestToNotionInternal, { requestId });
        return { success: false, provider, error: errorMsg };
      }
    }
  },
});
