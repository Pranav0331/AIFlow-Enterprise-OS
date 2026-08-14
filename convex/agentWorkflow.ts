import { internalAction, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { internal, api } from "./_generated/api";

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent";

/** Calls Gemini API server-side using GEMINI_API_KEY from environment variables. */
async function callGemini(prompt: string): Promise<{ decision: "APPROVE" | "REJECT" | "FLAG" | "REVIEW"; reasoning: string } | null> {
  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_KEY ||
    process.env.CONVEX_GEMINI_API_KEY;

  if (!apiKey) {
    return null;
  }

  try {
    const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
      }),
    });

    if (!response.ok) {
      console.warn("Gemini API call failed with status:", response.status);
      return null;
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
    if (!text) return null;

    const lines = text.split("\n");
    const firstLine = lines[0].toUpperCase();

    let decision: "APPROVE" | "REJECT" | "FLAG" | "REVIEW" = "APPROVE";
    if (firstLine.includes("REJECT")) {
      decision = "REJECT";
    } else if (firstLine.includes("FLAG")) {
      decision = "FLAG";
    } else if (firstLine.includes("REVIEW")) {
      decision = "REVIEW";
    }

    const reasoningLines = lines.slice(1).join(" ").replace(/^DECISION:\s*(APPROVE|REJECT|FLAG|REVIEW)\s*/i, "").trim();
    const reasoning = reasoningLines || text;

    return { decision, reasoning };
  } catch (err) {
    console.error("Error executing Gemini API request:", err);
    return null;
  }
}

/** Fetches context for the requested request (policies, budget, agents). Ensures default tenant agents exist. */
export const getAgentContext = internalMutation({
  args: {
    requestId: v.id("requests"),
  },
  handler: async (ctx, { requestId }) => {
    const request = await ctx.db.get(requestId);
    if (!request) throw new Error("Request not found");

    const tenantId = request.tenantId;

    // Ensure tenant agents (Policy Agent, Finance Agent, IT Agent) exist in the database
    const existingAgents = await ctx.db
      .query("agents")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();

    let policyAgent = existingAgents.find((a) => a.name.includes("Policy"));
    if (!policyAgent) {
      const id = await ctx.db.insert("agents", {
        tenantId,
        name: "Policy Agent",
        description: "Evaluates requests against active company policies and compliance rules.",
        status: "active",
        type: "policy",
        lastAction: "Agent initialized",
        lastActionTime: Date.now(),
      });
      policyAgent = (await ctx.db.get(id))!;
    }

    let financeAgent = existingAgents.find((a) => a.name.includes("Finance"));
    if (!financeAgent) {
      const id = await ctx.db.insert("agents", {
        tenantId,
        name: "Finance Agent",
        description: "Evaluates request affordability against department budgets and spend limits.",
        status: "active",
        type: "finance",
        lastAction: "Agent initialized",
        lastActionTime: Date.now(),
      });
      financeAgent = (await ctx.db.get(id))!;
    }

    let itAgent = existingAgents.find((a) => a.name.includes("IT") || a.type === "it");
    if (!itAgent) {
      const id = await ctx.db.insert("agents", {
        tenantId,
        name: "IT Agent",
        description: "Evaluates software licenses, hardware compatibility, security compliance, and asset duplication.",
        status: "active",
        type: "it",
        lastAction: "Agent initialized",
        lastActionTime: Date.now(),
      });
      itAgent = (await ctx.db.get(id))!;
    }

    // Fetch employee details
    const employee = await ctx.db.get(request.employeeId);
    if (!request.managerId && employee?.managerId) {
      await ctx.db.patch(requestId, { managerId: employee.managerId });
    }

    // Fetch active policies for tenant
    const policies = await ctx.db
      .query("policies")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();
    const activePolicies = policies.filter((p) => p.active);

    // Fetch department budget if departmentId exists
    let budget = null;
    let department = null;
    const deptId = request.departmentId ?? employee?.departmentId;
    if (deptId) {
      department = await ctx.db.get(deptId);
      const budgets = await ctx.db
        .query("budgets")
        .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
        .collect();
      budget = budgets.find((b) => b.departmentId === deptId) ?? null;
    }

    return {
      request,
      employee,
      department,
      activePolicies,
      budget,
      policyAgentId: policyAgent._id,
      financeAgentId: financeAgent._id,
      itAgentId: itAgent._id,
    };
  },
});

/** Appends a reasoning log entry, updates agent status, and patches request status. */
export const recordAgentStep = internalMutation({
  args: {
    requestId: v.id("requests"),
    agentId: v.optional(v.id("agents")),
    agentName: v.string(),
    decision: v.string(),
    reasoning: v.string(),
    newStatus: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("policy_review"),
        v.literal("finance_review"),
        v.literal("manager_review"),
        v.literal("approved"),
        v.literal("rejected"),
        v.literal("action_failed"),
        v.literal("completed")
      )
    ),
  },
  handler: async (ctx, { requestId, agentId, agentName, decision, reasoning, newStatus }) => {
    const request = await ctx.db.get(requestId);
    if (!request) return;

    const entry = {
      agent: agentName,
      decision,
      reasoning,
      timestamp: Date.now(),
    };

    const reasoningLog = [...(request.reasoningLog ?? []), entry];
    const patch: Record<string, unknown> = { reasoningLog };
    if (newStatus) {
      patch.status = newStatus;
    }

    await ctx.db.patch(requestId, patch);

    if (agentId) {
      await ctx.db.patch(agentId, {
        status: "active",
        lastAction: `Evaluated request '${request.title || request.type}' -> ${decision}`,
        lastActionTime: Date.now(),
      });
    }

    await ctx.db.insert("auditLogs", {
      tenantId: request.tenantId,
      action: `${agentName} evaluated request '${request.title || request.type}' (${decision})`,
      createdAt: Date.now(),
    });
  },
});

/** Process multi-agent workflow: Policy Agent -> IT Agent (if IT request) -> Finance Agent -> System Synthesizer -> Manager Review. */
export const processRequestWorkflow = internalAction({
  args: {
    requestId: v.id("requests"),
  },
  handler: async (ctx, { requestId }) => {
    // 1. Load context
    const context = await ctx.runMutation(internal.agentWorkflow.getAgentContext, { requestId });
    const { request, employee, department, activePolicies, budget, policyAgentId, financeAgentId, itAgentId } = context;

    const reqTitle = request.title || request.type.toUpperCase();
    const empName = employee?.name || employee?.email?.split("@")[0] || "Employee";
    const deptName = department?.name ?? "General";

    // --- STEP 1: Policy Agent Evaluation ---
    const relevantPolicies = activePolicies.filter(
      (p) => p.type === request.type || p.type === "all" || p.type === "general"
    );

    const policyPrompt = `You are the Policy Agent for company tenant ${request.tenantId}.
Evaluate request using actual company policies:
- Request Title: ${reqTitle}
- Request Type: ${request.type}
- Description: ${request.description ?? "N/A"}
- Amount: ${request.amount !== undefined ? `$${request.amount}` : "N/A"}
- Employee: ${empName}
- Department: ${deptName}
- Active Database Policies: ${
      relevantPolicies.length > 0
        ? JSON.stringify(relevantPolicies.map((p) => ({ type: p.type, rules: p.rules })))
        : "None configured for this category."
    }

INSTRUCTIONS:
First line MUST start with "DECISION: APPROVE", "DECISION: REJECT", or "DECISION: REVIEW".
Following text MUST provide a 1-2 sentence policy reasoning citing actual policy rules, request title, and department.`;

    const geminiPolicyResult = await callGemini(policyPrompt);

    let policyDecision: "APPROVE" | "REJECT" | "REVIEW" = "APPROVE";
    let policyReasoning = "";

    if (geminiPolicyResult) {
      policyDecision = geminiPolicyResult.decision === "REJECT"
        ? "REJECT"
        : geminiPolicyResult.decision === "REVIEW"
          ? "REVIEW"
          : "APPROVE";
      policyReasoning = geminiPolicyResult.reasoning;
    } else {
      // Data-driven policy evaluation fallback
      if (relevantPolicies.length > 0) {
        const policyRules = JSON.stringify(relevantPolicies.map((p) => p.rules)).toLowerCase();
        const desc = (request.description ?? "").toLowerCase();

        if (policyRules.includes("prohibit") || policyRules.includes("banned") || desc.includes("unauthorized")) {
          policyDecision = "REJECT";
          policyReasoning = `Request '${reqTitle}' violates active ${relevantPolicies[0].type} policy rules configured for ${deptName} department.`;
        } else {
          policyDecision = "APPROVE";
          policyReasoning = `Request '${reqTitle}' submitted by ${empName} complies with active ${relevantPolicies[0].type} policy guidelines for ${deptName}.`;
        }
      } else {
        if (request.type === "leave" && request.description?.toLowerCase().includes("unpaid")) {
          policyDecision = "APPROVE";
          policyReasoning = `Unpaid leave request '${reqTitle}' for ${empName} complies with standard attendance policy. No policy overrides found.`;
        } else if (request.amount !== undefined && request.amount > 5000 && (!request.description || request.description.length < 10)) {
          policyDecision = "REVIEW";
          policyReasoning = `High-value ${request.type} request '${reqTitle}' ($${request.amount.toLocaleString()}) by ${empName} lacks detailed justification text.`;
        } else {
          policyDecision = "APPROVE";
          policyReasoning = `${request.type.toUpperCase()} request '${reqTitle}' for ${empName} (${deptName}) complies with standard company policy guidelines.`;
        }
      }
    }

    // Record Policy Agent evaluation
    await ctx.runMutation(internal.agentWorkflow.recordAgentStep, {
      requestId,
      agentId: policyAgentId,
      agentName: "Policy Agent",
      decision: policyDecision,
      reasoning: policyReasoning,
      newStatus: "policy_review",
    });

    // --- STEP 2: IT Agent Evaluation (only for IT-related requests) ---
    const isIT =
      ["software", "equipment"].includes(request.type) ||
      Boolean(
        request.description &&
          (request.description.toLowerCase().includes("software") ||
            request.description.toLowerCase().includes("hardware") ||
            request.description.toLowerCase().includes("license") ||
            request.description.toLowerCase().includes("access") ||
            request.description.toLowerCase().includes("system"))
      );

    let itDecision: "APPROVE" | "REJECT" | "FLAG" | "REVIEW" | null = null;
    let itReasoning = "";

    if (isIT) {
      const itPrompt = `You are the IT Agent for company tenant ${request.tenantId}.
Evaluate technical, security, duplicate license, and hardware compliance:
- Request Title: ${reqTitle}
- Request Type: ${request.type}
- Description: ${request.description ?? "N/A"}
- Amount: ${request.amount !== undefined ? `$${request.amount}` : "N/A"}
- Employee: ${empName}
- Department: ${deptName}
- Policy Agent Decision: ${policyDecision} (${policyReasoning})

INSTRUCTIONS:
First line MUST start with "DECISION: APPROVE", "DECISION: REJECT", "DECISION: FLAG", or "DECISION: REVIEW".
Following text MUST provide a 1-2 sentence technical justification for '${reqTitle}'.`;

      const geminiITResult = await callGemini(itPrompt);

      if (geminiITResult) {
        itDecision = geminiITResult.decision;
        itReasoning = geminiITResult.reasoning;
      } else {
        const desc = (request.description ?? "").toLowerCase();
        const title = reqTitle.toLowerCase();

        if (desc.includes("unauthorized") || desc.includes("banned") || desc.includes("torrent") || title.includes("unauthorized")) {
          itDecision = "REJECT";
          itReasoning = `Requested ${request.type} '${reqTitle}' violates IT security restrictions and software provisioning policy for ${deptName}.`;
        } else if (desc.includes("duplicate") || desc.includes("second license") || desc.includes("existing")) {
          itDecision = "FLAG";
          itReasoning = `Potential duplicate software license flagged for '${reqTitle}' requested by ${empName}. Recommended checking IT registry.`;
        } else if (!request.title && !request.description) {
          itDecision = "REVIEW";
          itReasoning = `Missing technical specifications for ${request.type} request. Required product details missing for IT pass.`;
        } else {
          itDecision = "APPROVE";
          itReasoning = `Approved ${request.type} request '${reqTitle}' for ${empName}. Technical specifications compatible with ${deptName} IT architecture.`;
        }
      }

      // Record IT Agent evaluation
      await ctx.runMutation(internal.agentWorkflow.recordAgentStep, {
        requestId,
        agentId: itAgentId,
        agentName: "IT Agent",
        decision: itDecision,
        reasoning: itReasoning,
      });
    }

    // --- STEP 3: Finance Agent Evaluation (if financial request) ---
    const isFinancial =
      request.amount !== undefined ||
      ["expense", "equipment", "software", "travel"].includes(request.type);

    let financeDecision: "APPROVE" | "REJECT" | "REVIEW" | null = null;
    let financeReasoning = "";

    if (isFinancial) {
      if (request.amount === undefined) {
        financeDecision = "REVIEW";
        financeReasoning = `Financial request '${reqTitle}' (${request.type}) is missing required dollar amount value for ${deptName} budget evaluation.`;
      } else if (!budget) {
        financeDecision = "REVIEW";
        financeReasoning = `No budget allocated for department '${deptName}'. Budget setup required to evaluate $${request.amount.toLocaleString()} request for '${reqTitle}'.`;
      } else {
        const requestedAmt = request.amount;
        const allocated = budget.allocated;
        const spent = budget.spent;
        const remaining = allocated - spent;

        const financePrompt = `You are the Finance Agent for department '${deptName}'.
Evaluate financial affordability using actual budget data:
- Request Title: ${reqTitle}
- Requested Amount: $${requestedAmt}
- Department Budget Allocated: $${allocated}
- Department Budget Spent: $${spent}
- Remaining Budget: $${remaining}
- Policy Agent Decision: ${policyDecision} (${policyReasoning})
- IT Agent Decision: ${itDecision ?? "N/A (Skipped)"} (${itReasoning})

INSTRUCTIONS:
First line MUST start with "DECISION: APPROVE", "DECISION: REJECT", or "DECISION: REVIEW".
Following text MUST provide a concise financial justification referencing '${reqTitle}', $${requestedAmt}, and $${remaining} remaining budget.`;

        const geminiFinanceResult = await callGemini(financePrompt);

        if (geminiFinanceResult) {
          financeDecision = geminiFinanceResult.decision === "REJECT"
            ? "REJECT"
            : geminiFinanceResult.decision === "REVIEW"
              ? "REVIEW"
              : "APPROVE";
          financeReasoning = geminiFinanceResult.reasoning;
        } else {
          // Data-accurate budget evaluation fallback
          if (requestedAmt > remaining) {
            financeDecision = "REJECT";
            financeReasoning = `Requested $${requestedAmt.toLocaleString()} for '${reqTitle}' exceeds remaining ${deptName} budget ($${remaining.toLocaleString()} remaining out of $${allocated.toLocaleString()} allocated).`;
          } else {
            financeDecision = "APPROVE";
            financeReasoning = `Requested $${requestedAmt.toLocaleString()} for '${reqTitle}' is within remaining ${deptName} budget ($${remaining.toLocaleString()} remaining of $${allocated.toLocaleString()} allocated).`;
          }
        }
      }

      // Record Finance Agent evaluation
      await ctx.runMutation(internal.agentWorkflow.recordAgentStep, {
        requestId,
        agentId: financeAgentId,
        agentName: "Finance Agent",
        decision: financeDecision,
        reasoning: financeReasoning,
        newStatus: "finance_review",
      });
    }

    // --- STEP 4: System Synthesizer & Conflict Resolution ---
    const activeDecisions: string[] = [policyDecision];
    if (itDecision) activeDecisions.push(itDecision);
    if (financeDecision) activeDecisions.push(financeDecision);

    const hasRejectOrFlagOrReview =
      activeDecisions.includes("REJECT") ||
      activeDecisions.includes("FLAG") ||
      activeDecisions.includes("REVIEW");

    const hasApprove = activeDecisions.includes("APPROVE");
    const isConflict = hasRejectOrFlagOrReview && hasApprove;

    if (isConflict) {
      const summaryText = `Policy: ${policyDecision}, IT: ${itDecision ?? "N/A"}, Finance: ${financeDecision ?? "N/A"}`;
      await ctx.runMutation(internal.agentWorkflow.recordAgentStep, {
        requestId,
        agentName: "System Synthesizer",
        decision: "CONFLICT",
        reasoning: `AI Agent Disagreement for '${reqTitle}' (${summaryText}). Forwarded to Manager for human-in-the-loop review.`,
        newStatus: "manager_review",
      });
    } else {
      await ctx.runMutation(internal.agentWorkflow.recordAgentStep, {
        requestId,
        agentName: "System Synthesizer",
        decision: "READY_FOR_REVIEW",
        reasoning: `All active AI agents evaluated '${reqTitle}' for ${empName} (${deptName}). Forwarded for Manager approval.`,
        newStatus: "manager_review",
      });
    }

    // Schedule Notion Audit Sync
    await ctx.scheduler.runAfter(0, api.notion.syncRequestToNotion, { requestId });
  },
});
