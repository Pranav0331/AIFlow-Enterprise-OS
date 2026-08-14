import { useQuery } from "convex/react";
import { api } from "@/lib/convexApi";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  FileText,
  Clock,
  ShieldCheck,
  DollarSign,
  Bot,
  AlertTriangle,
  Users,
  Building,
  CheckCircle2,
  XCircle,
  Loader2,
  TrendingUp,
  Activity,
} from "lucide-react";

const TYPE_LABELS: Record<string, string> = {
  leave: "Leave",
  expense: "Expense",
  equipment: "Equipment",
  software: "Software",
  travel: "Travel",
  other: "Other",
};

const Analytics = () => {
  const analytics = useQuery(api.analytics.getAdminAnalytics);

  if (analytics === undefined) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground font-medium">Loading real-time enterprise analytics...</p>
      </div>
    );
  }

  if (analytics === null) {
    return (
      <Card className="border border-border p-8 text-center">
        <AlertTriangle className="h-10 w-10 text-amber-500 mx-auto mb-3" />
        <CardTitle className="text-lg">Analytics Unavailable</CardTitle>
        <CardDescription className="mt-1">
          You must be an Admin, HR, or Manager to view company analytics.
        </CardDescription>
      </Card>
    );
  }

  const {
    totalRequests,
    pendingRequests,
    approvedRequests,
    rejectedRequests,
    actionFailedRequests,
    avgApprovalTimeHours,
    policyComplianceRate,
    aiEvaluationsCount,
    aiConflictsCount,
    totalRequestedAmount,
    totalApprovedAmount,
    totalCompanyBudget,
    userCount,
    departmentCount,
    typeCounts,
  } = analytics;

  const budgetUsagePercent =
    totalCompanyBudget > 0
      ? Math.min(100, Math.round((totalApprovedAmount / totalCompanyBudget) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Enterprise Analytics</h1>
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 gap-1 text-xs">
            <Activity className="h-3 w-3 animate-pulse" /> Live Real-Time
          </Badge>
        </div>
        <p className="mt-1 text-muted-foreground text-sm">
          Real-time metrics on employee requests, AI agent evaluations, approval SLAs, and department budgets.
        </p>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Requests */}
        <Card className="border border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Requests
            </CardTitle>
            <FileText className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{totalRequests}</div>
            <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
              <span className="text-emerald-600 font-medium">{approvedRequests} approved</span>
              <span>·</span>
              <span className="text-rose-600 font-medium">{rejectedRequests} rejected</span>
            </div>
          </CardContent>
        </Card>

        {/* Avg Approval Time */}
        <Card className="border border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Avg Approval SLA
            </CardTitle>
            <Clock className="h-4 w-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {avgApprovalTimeHours > 0 ? `${avgApprovalTimeHours} hrs` : "< 1 hr"}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Human manager approval turnaround time
            </p>
          </CardContent>
        </Card>

        {/* Policy Compliance */}
        <Card className="border border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Policy Compliance
            </CardTitle>
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{policyComplianceRate}%</div>
            <div className="w-full bg-muted rounded-full h-1.5 mt-3">
              <div
                className="bg-emerald-500 h-1.5 rounded-full"
                style={{ width: `${policyComplianceRate}%` }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Budget Utilization */}
        <Card className="border border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Budget Utilization
            </CardTitle>
            <DollarSign className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">${totalApprovedAmount.toLocaleString()}</div>
            <p className="mt-2 text-xs text-muted-foreground">
              {totalCompanyBudget > 0
                ? `${budgetUsagePercent}% of $${totalCompanyBudget.toLocaleString()} total budget`
                : "No total budget configured"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Analytics Sections Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AI Agent Status & Disagreement Log */}
        <Card className="border border-border shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Bot className="h-5 w-5 text-indigo-500" /> AI Agent Network Status
                </CardTitle>
                <CardDescription className="text-xs mt-1">
                  Policy &amp; Finance autonomous agent execution metrics
                </CardDescription>
              </div>
              <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
                Operational
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {/* Agent Status Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border p-3 bg-muted/30">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-foreground">Policy Agent</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="text-xs text-muted-foreground">Evaluating rules &amp; leave policies</p>
              </div>
              <div className="rounded-lg border border-border p-3 bg-muted/30">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-foreground">Finance Agent</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="text-xs text-muted-foreground">Evaluating budget affordability</p>
              </div>
            </div>

            {/* AI Execution Stats */}
            <div className="flex flex-col gap-2 pt-2 border-t border-border text-xs">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Total AI Evaluations Run</span>
                <span className="font-semibold text-foreground">{aiEvaluationsCount}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">AI Disagreements / Conflicts Flagged</span>
                <Badge variant={aiConflictsCount > 0 ? "destructive" : "outline"} className="text-[11px]">
                  {aiConflictsCount} conflict{aiConflictsCount === 1 ? "" : "s"}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Human Manager Final Approvals</span>
                <span className="font-semibold text-foreground">{approvedRequests}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Requests Breakdown by Type */}
        <Card className="border border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-sky-500" /> Requests Overview by Category
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              Distribution of employee submissions across categories
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {Object.entries(TYPE_LABELS).map(([key, label]) => {
              const count = typeCounts[key] || 0;
              const percentage = totalRequests > 0 ? Math.round((count / totalRequests) * 100) : 0;
              return (
                <div key={key} className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between font-medium">
                    <span className="capitalize text-foreground">{label}</span>
                    <span className="text-muted-foreground">
                      {count} request{count === 1 ? "" : "s"} ({percentage}%)
                    </span>
                  </div>
                  <Progress value={percentage} className="h-1.5" />
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Tenant Context Banner */}
      <Card className="border border-border bg-muted/20 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Users className="h-4 w-4 text-primary" />
              <strong className="text-foreground font-semibold">{userCount}</strong> Team Members
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Building className="h-4 w-4 text-sky-500" />
              <strong className="text-foreground font-semibold">{departmentCount}</strong> Departments
            </span>
          </div>
          <span className="text-muted-foreground italic">
            Multi-Tenant Isolated Data Scope
          </span>
        </div>
      </Card>
    </div>
  );
};

export default Analytics;
