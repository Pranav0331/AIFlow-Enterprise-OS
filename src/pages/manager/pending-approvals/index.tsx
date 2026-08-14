import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/lib/convexApi";
import { buildTeamNames } from "@/lib/teamNames";
import type { Id } from "../../../../convex/_generated/dataModel";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Check,
  X,
  AlertTriangle,
  ShieldCheck,
  DollarSign,
  Loader2,
  Calendar,
  User,
  Building,
  CheckCircle2,
  Laptop,
} from "lucide-react";
import { toast } from "sonner";

const TYPE_LABEL: Record<string, string> = {
  leave: "Leave",
  expense: "Expense",
  equipment: "Equipment",
  software: "Software",
  travel: "Travel",
  other: "Other",
};

const ManagerPendingApprovals = () => {
  const requests = useQuery(api.requests.listForManagerDepartment);
  const team = useQuery(api.users.listMyTeam);
  const departments = useQuery(api.departments.listByTenant);
  const setStatus = useMutation(api.requests.setStatus);

  const employeeNames = buildTeamNames(team);
  const deptMap = new Map(departments?.map((d) => [d._id, d.name]) ?? []);

  // Filter requests that are in manager_review or pending
  const pendingRequests =
    requests?.filter(
      (r) => r.status === "manager_review" || r.status === "pending"
    ) ?? [];

  // Dialog state for Rejection Reason
  const [rejectingRequestId, setRejectingRequestId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleApprove = async (requestId: string) => {
    setIsSubmitting(true);
    try {
      await setStatus({ requestId: requestId as Id<"requests">, status: "approved" });
      toast.success("Request approved successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not approve request");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openRejectDialog = (requestId: string) => {
    setRejectingRequestId(requestId);
    setRejectionReason("");
  };

  const handleConfirmReject = async () => {
    if (!rejectingRequestId) return;
    if (!rejectionReason.trim()) {
      toast.error("Manager rejection reason is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      await setStatus({
        requestId: rejectingRequestId as Id<"requests">,
        status: "rejected",
        reason: rejectionReason.trim(),
      });
      toast.success("Request rejected");
      setRejectingRequestId(null);
      setRejectionReason("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not reject request");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Pending Approvals</h1>
        <p className="mt-1 text-muted-foreground">
          Review requests evaluated by Policy &amp; Finance AI agents. Human manager decision is required to finalize approval or rejection.
        </p>
      </div>

      {requests === undefined || team === undefined ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : pendingRequests.length === 0 ? (
        <Card className="max-w-xl">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500 mb-3" />
            <CardTitle className="text-lg font-medium">All caught up!</CardTitle>
            <CardDescription className="mt-1">
              There are no pending approvals for your department right now.
            </CardDescription>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {pendingRequests.map((req) => {
            const empName = employeeNames[req.employeeId] ?? "Department Employee";
            const deptName = req.departmentId ? deptMap.get(req.departmentId) ?? "Department" : "Department";
            const reasoningLogs = req.reasoningLog ?? [];

            const policyEntry = reasoningLogs.find((l) => l.agent.includes("Policy"));
            const itEntry = reasoningLogs.find((l) => l.agent.includes("IT"));
            const financeEntry = reasoningLogs.find((l) => l.agent.includes("Finance"));
            const conflictEntry = reasoningLogs.find((l) => l.decision === "CONFLICT");

            const activeDecisions = [policyEntry?.decision, itEntry?.decision, financeEntry?.decision].filter(Boolean) as string[];
            const hasRejectOrFlag = activeDecisions.includes("REJECT") || activeDecisions.includes("FLAG");
            const hasApprove = activeDecisions.includes("APPROVE");
            const isConflict = Boolean(conflictEntry || (hasRejectOrFlag && hasApprove));

            return (
              <Card key={req._id} className="border border-border shadow-sm overflow-hidden">
                <CardHeader className="bg-muted/30 pb-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-lg font-semibold text-foreground">
                          {req.title ?? (TYPE_LABEL[req.type] ?? req.type)}
                        </CardTitle>
                        <Badge variant="outline" className="capitalize">
                          {TYPE_LABEL[req.type] ?? req.type}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <User className="h-3.5 w-3.5 text-muted-foreground" />
                          {empName}
                        </span>
                        <span className="flex items-center gap-1">
                          <Building className="h-3.5 w-3.5 text-muted-foreground" />
                          {deptName}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                          {new Date(req.createdAt).toLocaleDateString()}
                        </span>
                        {req.amount !== undefined && (
                          <span className="font-semibold text-foreground">
                            Amount: ${req.amount.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* AI Recommendation Summary Badge */}
                    <div>
                      {isConflict ? (
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30 gap-1.5 py-1 px-3">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          AI Conflict Warning
                        </Badge>
                      ) : policyEntry?.decision === "APPROVE" && (!financeEntry || financeEntry.decision === "APPROVE") ? (
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 gap-1.5 py-1 px-3">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          AI Recommended (Approved)
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-rose-500/10 text-rose-600 border-rose-500/30 gap-1.5 py-1 px-3">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          AI Flagged for Review
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-4 space-y-4">
                  {/* Request Description */}
                  {req.description && (
                    <div className="rounded-md bg-muted/20 p-3 text-sm text-foreground">
                      <span className="font-medium text-xs text-muted-foreground block mb-1">
                        Request Details:
                      </span>
                      {req.description}
                    </div>
                  )}

                  {/* Conflict Alert Banner */}
                  {isConflict && (
                    <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                      <div>
                        <span className="font-semibold block mb-0.5">AI Agent Conflict Detected</span>
                        Policy Agent and Finance Agent reached conflicting conclusions. Please review both reasoning logs carefully below before making your approval decision.
                      </div>
                    </div>
                  )}

                  {/* AI Agent Evaluations Section */}
                  <div className="grid gap-3 grid-cols-1 md:grid-cols-3">
                    {/* Policy Agent Box */}
                    <div className="rounded-md border border-border bg-card p-3 text-xs">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          <ShieldCheck className="h-4 w-4 text-blue-500" />
                          Policy Agent
                        </span>
                        {policyEntry ? (
                          <Badge
                            variant={policyEntry.decision === "APPROVE" ? "default" : "destructive"}
                            className="capitalize text-[10px]"
                          >
                            {policyEntry.decision}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            Pending
                          </Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground leading-relaxed">
                        {policyEntry?.reasoning ?? "Evaluating request compliance..."}
                      </p>
                    </div>

                    {/* IT Agent Box */}
                    <div className="rounded-md border border-border bg-card p-3 text-xs">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          <Laptop className="h-4 w-4 text-sky-500" />
                          IT Agent
                        </span>
                        {itEntry ? (
                          <Badge
                            variant={itEntry.decision === "APPROVE" ? "default" : "destructive"}
                            className="capitalize text-[10px]"
                          >
                            {itEntry.decision}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            N/A (Skipped)
                          </Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground leading-relaxed">
                        {itEntry?.reasoning ?? (["software", "equipment"].includes(req.type) ? "Evaluating IT & security compliance..." : "Technical IT review skipped for non-IT request type.")}
                      </p>
                    </div>

                    {/* Finance Agent Box */}
                    <div className="rounded-md border border-border bg-card p-3 text-xs">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          <DollarSign className="h-4 w-4 text-emerald-500" />
                          Finance Agent
                        </span>
                        {financeEntry ? (
                          <Badge
                            variant={financeEntry.decision === "APPROVE" ? "default" : "destructive"}
                            className="capitalize text-[10px]"
                          >
                            {financeEntry.decision}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            N/A (Non-Financial)
                          </Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground leading-relaxed">
                        {financeEntry?.reasoning ?? (req.amount === undefined ? "Budget evaluation not required for this request type." : "Evaluating department budget...")}
                      </p>
                    </div>
                  </div>

                  {/* Manager Action Buttons */}
                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
                    <Button
                      variant="outline"
                      className="border-rose-500/30 text-rose-600 hover:bg-rose-500/10 gap-1.5"
                      onClick={() => openRejectDialog(req._id)}
                      disabled={isSubmitting}
                    >
                      <X className="h-4 w-4" />
                      Reject Request
                    </Button>
                    <Button
                      className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                      onClick={() => handleApprove(req._id)}
                      disabled={isSubmitting}
                    >
                      {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      <Check className="h-4 w-4" />
                      Approve Request
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Rejection Reason Modal */}
      <Dialog
        open={Boolean(rejectingRequestId)}
        onOpenChange={(open) => {
          if (!open) {
            setRejectingRequestId(null);
            setRejectionReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <X className="h-5 w-5" />
              Reject Request
            </DialogTitle>
            <DialogDescription>
              A rejection reason is required before finalizing this decision. This will be preserved in the audit log and visible to the employee.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <Label htmlFor="rejectionReason">Manager Rejection Reason *</Label>
            <Textarea
              id="rejectionReason"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Budget constraints for current quarter, Insufficient project justification, Please resubmit with updated travel dates."
              rows={4}
              required
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setRejectingRequestId(null);
                setRejectionReason("");
              }}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmReject}
              disabled={isSubmitting || !rejectionReason.trim()}
              className="gap-1.5"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ManagerPendingApprovals;
