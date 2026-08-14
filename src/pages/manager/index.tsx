import { useQuery } from "convex/react";
import { api } from "@/lib/convexApi";
import { getUserDisplayName } from "@/lib/userUtils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Clock,
  CheckCircle2,
  Timer,
  Bot,
  Loader2,
  ArrowRight,
  User,
} from "lucide-react";
import { Link } from "react-router-dom";

function formatAvgApprovalTime(ms: number): string {
  if (ms <= 0) return "< 1m";
  const minutes = Math.round(ms / (1000 * 60));
  if (minutes < 60) return `${minutes}m`;
  const hours = (minutes / 60).toFixed(1);
  return `${hours}h`;
}

import { Sparkles } from "lucide-react";

const ManagerOverview = () => {
  const currentUser = useQuery(api.users.currentUser);
  const team = useQuery(api.users.listMyTeam);
  const requests = useQuery(api.requests.listForManagerDepartment);
  const agents = useQuery(api.agents.listByTenant);

  // 1. Pending Approvals count (manager_review or pending)
  const pendingRequests = requests?.filter(
    (r) => r.status === "manager_review" || r.status === "pending"
  ) ?? [];

  // 2. Approved Today count
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const approvedTodayCount = requests?.filter(
    (r) => r.status === "approved" && r.reviewedAt && r.reviewedAt >= startOfDay.getTime()
  ).length ?? 0;

  // 3. Average Approval Time
  const reviewed = requests?.filter((r) => r.reviewedAt && r.createdAt) ?? [];
  const avgMs =
    reviewed.length > 0
      ? reviewed.reduce((sum, r) => sum + (r.reviewedAt! - r.createdAt), 0) / reviewed.length
      : 0;

  // 4. Agent Status
  const activeAgentsCount = agents?.filter((a) => a.status === "active").length ?? 2;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Manager Dashboard</h1>
        <p className="mt-1 text-muted-foreground">
          Department overview, live agent evaluations, and pending human-in-the-loop approvals.
        </p>
      </div>

      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-emerald-500" />
          <div>
            <div className="font-semibold text-foreground text-sm flex items-center gap-2">
              🎉 Active Role: <span className="capitalize text-emerald-600 font-bold">Manager</span>
            </div>
            <div className="text-xs text-muted-foreground">
              Promoted to Manager. You have full authority for team assignments, request approvals, and department management.
            </div>
          </div>
        </div>
        <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white capitalize">
          Manager Workspace
        </Badge>
      </div>

      {/* Live Dashboard Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Pending Approvals */}
        <Card className="border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Pending Approvals</CardDescription>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <CardTitle className="text-3xl font-bold">{pendingRequests.length}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {pendingRequests.length === 1 ? "1 request awaiting review" : `${pendingRequests.length} requests awaiting review`}
            </p>
          </CardContent>
        </Card>

        {/* Card 2: Approved Today */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Approved Today</CardDescription>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <CardTitle className="text-3xl font-bold">{approvedTodayCount}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">Confirmed by manager today</p>
          </CardContent>
        </Card>

        {/* Card 3: Average Approval Time */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Average Approval Time</CardDescription>
            <Timer className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <CardTitle className="text-3xl font-bold">
              {reviewed.length > 0 ? formatAvgApprovalTime(avgMs) : "N/A"}
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">Based on {reviewed.length} reviewed requests</p>
          </CardContent>
        </Card>

        {/* Card 4: Agent Status */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Agent Pipeline Status</CardDescription>
            <Bot className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <CardTitle className="text-xl font-bold">Active</CardTitle>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{activeAgentsCount} Agents Running (Policy &amp; Finance)</p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Approvals Quick Link Banner */}
      {pendingRequests.length > 0 && (
        <Card className="bg-amber-500/10 border-amber-500/20">
          <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/20 text-amber-600 font-semibold">
                {pendingRequests.length}
              </div>
              <div>
                <h3 className="font-medium text-foreground">Action Required</h3>
                <p className="text-xs text-muted-foreground">
                  You have {pendingRequests.length} pending request{pendingRequests.length === 1 ? "" : "s"} evaluated by Policy &amp; Finance agents ready for human decision.
                </p>
              </div>
            </div>
            <Link to="/manager/pending-approvals">
              <Button size="sm" className="gap-2">
                Review Pending Approvals
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Team Roster */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-medium text-foreground flex items-center gap-2">
            <User className="h-5 w-5 text-muted-foreground" />
            My Department Team
          </h2>
        </div>

        {team === undefined ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {team.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-6">
                    No team members in your department yet.
                  </TableCell>
                </TableRow>
              )}
              {team.map((member) => (
                <TableRow key={member._id}>
                  <TableCell className="font-medium text-foreground">
                    {getUserDisplayName(member)}
                  </TableCell>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="capitalize">
                      {member.role ?? "employee"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={member.isActive === false ? "outline" : "secondary"}>
                      {member.isActive === false ? "Inactive" : "Active"}
                    </Badge>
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

export default ManagerOverview;
