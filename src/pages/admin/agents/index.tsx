import { useQuery } from "convex/react";
import { api } from "@/lib/convexApi";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Bot,
  ShieldCheck,
  DollarSign,
  Workflow,
  Loader2,
  Clock,
  Zap,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Laptop,
  Flag,
} from "lucide-react";

const DECISION_BADGE: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  APPROVE: "default",
  REJECT: "destructive",
  FLAG: "destructive",
  CONFLICT: "outline",
  READY_FOR_REVIEW: "secondary",
};

const DECISION_ICON = (decision: string) => {
  if (decision === "APPROVE") return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
  if (decision === "REJECT") return <XCircle className="h-4 w-4 text-rose-500" />;
  if (decision === "FLAG") return <Flag className="h-4 w-4 text-amber-500" />;
  if (decision === "CONFLICT") return <AlertTriangle className="h-4 w-4 text-amber-500" />;
  return <Bot className="h-4 w-4 text-blue-500" />;
};

const AdminAgentsPage = () => {
  const agents = useQuery(api.agents.listByTenant);
  const recentDecisions = useQuery(api.agents.getRecentDecisions);

  const policyAgent = agents?.find((a) => a.name.includes("Policy")) ?? {
    name: "Policy Agent",
    description: "Evaluates requests against active company policies and compliance rules.",
    status: "active" as const,
    lastAction: "Monitoring requests",
    lastActionTime: Date.now(),
  };

  const itAgent = agents?.find((a) => a.name.includes("IT") || a.type === "it") ?? {
    name: "IT Agent",
    description: "Evaluates software licenses, hardware compatibility, security compliance, and asset duplication.",
    status: "active" as const,
    lastAction: "Monitoring IT provisioning",
    lastActionTime: Date.now(),
  };

  const financeAgent = agents?.find((a) => a.name.includes("Finance")) ?? {
    name: "Finance Agent",
    description: "Evaluates request affordability against department budgets and spend limits.",
    status: "active" as const,
    lastAction: "Monitoring budgets",
    lastActionTime: Date.now(),
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
          <Bot className="h-6 w-6 text-primary" />
          AI Agent Orchestration
        </h1>
        <p className="mt-1 text-muted-foreground">
          Real-time multi-agent processing pipeline: Requests pass automatically through Policy Agent, IT Agent (for software/hardware), and Finance Agent before Manager Review.
        </p>
      </div>

      {/* Top Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Zap className="h-4 w-4 text-amber-500" />
              Pipeline Engine
            </CardDescription>
            <CardTitle className="text-xl">Gemini Multi-Agent</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              Server-Side Automated Pipeline Active
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Bot className="h-4 w-4 text-blue-500" />
              Active Autonomous Agents
            </CardDescription>
            <CardTitle className="text-xl">
              {agents !== undefined ? (agents.length > 0 ? agents.length : 3) : "..."} Agents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Policy, IT &amp; Finance Agents</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-purple-500" />
              Decisions Evaluated
            </CardDescription>
            <CardTitle className="text-xl">
              {recentDecisions !== undefined ? recentDecisions.length : "..."}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Recorded in Convex reasoning logs</p>
          </CardContent>
        </Card>
      </div>

      {/* Agent Roster Grid */}
      <div>
        <h2 className="text-lg font-medium text-foreground mb-3">Active AI Agents</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Policy Agent Card */}
          <Card className="flex flex-col justify-between border-primary/20 shadow-sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-700 capitalize text-[10px]">
                  {policyAgent.status}
                </Badge>
              </div>
              <CardTitle className="mt-3 text-base">{policyAgent.name}</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                {policyAgent.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-md bg-muted/50 p-2 text-xs">
                <span className="font-medium text-foreground">Last Action:</span>{" "}
                <span className="text-muted-foreground line-clamp-1">{policyAgent.lastAction || "Idle"}</span>
              </div>
            </CardContent>
          </Card>

          {/* IT Agent Card */}
          <Card className="flex flex-col justify-between border-primary/20 shadow-sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600">
                  <Laptop className="h-5 w-5" />
                </div>
                <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-700 capitalize text-[10px]">
                  {itAgent.status}
                </Badge>
              </div>
              <CardTitle className="mt-3 text-base">{itAgent.name}</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                {itAgent.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-md bg-muted/50 p-2 text-xs">
                <span className="font-medium text-foreground">Last Action:</span>{" "}
                <span className="text-muted-foreground line-clamp-1">{itAgent.lastAction || "Idle"}</span>
              </div>
            </CardContent>
          </Card>

          {/* Finance Agent Card */}
          <Card className="flex flex-col justify-between border-primary/20 shadow-sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                  <DollarSign className="h-5 w-5" />
                </div>
                <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-700 capitalize text-[10px]">
                  {financeAgent.status}
                </Badge>
              </div>
              <CardTitle className="mt-3 text-base">{financeAgent.name}</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                {financeAgent.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-md bg-muted/50 p-2 text-xs">
                <span className="font-medium text-foreground">Last Action:</span>{" "}
                <span className="text-muted-foreground line-clamp-1">{financeAgent.lastAction || "Idle"}</span>
              </div>
            </CardContent>
          </Card>

          {/* Synthesizer Card */}
          <Card className="flex flex-col justify-between border-primary/20 shadow-sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600">
                  <Workflow className="h-5 w-5" />
                </div>
                <Badge variant="secondary" className="capitalize text-[10px]">
                  Active
                </Badge>
              </div>
              <CardTitle className="mt-3 text-base">System Synthesizer</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Synthesizes Policy, IT &amp; Finance evaluations, flags conflicts, and escalates to Manager Review.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-md bg-muted/50 p-2 text-xs">
                <span className="font-medium text-foreground">Last Action:</span>{" "}
                <span className="text-muted-foreground line-clamp-1">Multi-agent routing active</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Decisions Activity Log */}
      <div>
        <h2 className="text-lg font-medium text-foreground mb-3">Live Agent Decisions Stream</h2>
        {recentDecisions === undefined ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : recentDecisions.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No agent decisions recorded yet. When employees submit requests, Policy, IT, and Finance agents will process them live here.
            </CardContent>
          </Card>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead>Request</TableHead>
                <TableHead>Decision</TableHead>
                <TableHead>Reasoning</TableHead>
                <TableHead className="text-right">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentDecisions.map((entry, i) => (
                <TableRow key={`${entry.requestId}-${i}`}>
                  <TableCell className="font-medium text-foreground whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {DECISION_ICON(entry.decision)}
                      <span>{entry.agent}</span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="font-medium text-foreground">{entry.requestTitle}</div>
                    <div className="text-xs text-muted-foreground capitalize">{entry.requestType}</div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge variant={DECISION_BADGE[entry.decision] ?? "secondary"} className="capitalize">
                      {entry.decision}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-md text-xs text-muted-foreground leading-relaxed">
                    {entry.reasoning}
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
};

export default AdminAgentsPage;
