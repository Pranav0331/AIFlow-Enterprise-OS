import { useState } from "react";
import { useQuery, useAction } from "convex/react";
import { api } from "@/lib/convexApi";
import type { Id } from "../../../../convex/_generated/dataModel";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Loader2,
  ExternalLink,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  FileText,
  Bot,
  UserCheck,
  Building2,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

const AuditTrail = () => {
  const requests = useQuery(api.notion.listAuditTrail);
  const syncRequestAction = useAction(api.notion.syncRequestToNotion);
  const syncAllAction = useAction(api.notion.syncAllTenantRequests);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [syncingIds, setSyncingIds] = useState<Record<string, boolean>>({});
  const [isSyncingAll, setIsSyncingAll] = useState(false);

  if (requests === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const handleRetrySync = async (requestId: string) => {
    setSyncingIds((prev) => ({ ...prev, [requestId]: true }));
    try {
      const res = await syncRequestAction({ requestId: requestId as Id<"requests"> });
      if (res.success) {
        toast.success("Synced record to Notion successfully!");
      } else {
        toast.error(`Notion Sync Error: ${res.error}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to trigger Notion sync");
    } finally {
      setSyncingIds((prev) => ({ ...prev, [requestId]: false }));
    }
  };

  const handleSyncAll = async () => {
    setIsSyncingAll(true);
    try {
      const results = await syncAllAction({});
      const failed = results.filter((r) => !r.success);
      if (failed.length > 0) {
        toast.warning(
          `Synced ${results.length - failed.length}/${results.length} records. ${failed.length} failed. Check error messages below.`
        );
      } else {
        toast.success(`Successfully synced all ${results.length} requests to Notion!`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to bulk sync Notion records");
    } finally {
      setIsSyncingAll(false);
    }
  };

  const filteredRequests = requests.filter((r) => {
    const term = searchTerm.toLowerCase();
    return (
      r.title?.toLowerCase().includes(term) ||
      r.employeeName.toLowerCase().includes(term) ||
      r.employeeEmail.toLowerCase().includes(term) ||
      r.type.toLowerCase().includes(term) ||
      r.status.toLowerCase().includes(term) ||
      r.departmentName.toLowerCase().includes(term)
    );
  });

  const selectedRequest = requests.find((r) => r._id === selectedRequestId);

  const syncedCount = requests.filter((r) => r.notionSyncStatus === "synced").length;
  const failedCount = requests.filter((r) => r.notionSyncStatus === "failed").length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Notion Audit Trail</h1>
          <p className="mt-1 text-muted-foreground">
            Human-readable audit log synced live to Notion database for workspace governance.
          </p>
        </div>
        <Button
          onClick={handleSyncAll}
          disabled={isSyncingAll || requests.length === 0}
          className="gap-2 shrink-0"
        >
          {isSyncingAll ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Sync All to Notion
        </Button>
      </div>

      {/* Metrics Bar */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Total Audit Records</CardDescription>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <CardTitle className="text-3xl font-bold">{requests.length}</CardTitle>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Synced to Notion</CardDescription>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <CardTitle className="text-3xl font-bold text-emerald-600">{syncedCount}</CardTitle>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Notion Sync Errors</CardDescription>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <CardTitle className="text-3xl font-bold text-amber-600">{failedCount}</CardTitle>
          </CardContent>
        </Card>
      </div>

      {/* Search & Roster */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Request Memory & Audit Logs</CardTitle>
              <CardDescription>
                Fast Convex data view linked with server-synchronized Notion pages.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search employee, status, type..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request & Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Type & Amount</TableHead>
                <TableHead>Request Status</TableHead>
                <TableHead>Notion Sync Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRequests.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No requests found matching your query.
                  </TableCell>
                </TableRow>
              )}
              {filteredRequests.map((r) => {
                const isSyncing = syncingIds[r._id];
                const isSynced = r.notionSyncStatus === "synced" && Boolean(r.notionPageUrl);
                const isFailed = r.notionSyncStatus === "failed";

                return (
                  <TableRow key={r._id} className="hover:bg-muted/50 cursor-pointer">
                    <TableCell onClick={() => setSelectedRequestId(r._id)}>
                      <div className="font-medium text-foreground">
                        {r.title || `${r.type.toUpperCase()} Request`}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {r.employeeName} ({r.employeeEmail})
                      </div>
                    </TableCell>
                    <TableCell onClick={() => setSelectedRequestId(r._id)}>
                      <Badge variant="outline" className="font-normal">
                        {r.departmentName}
                      </Badge>
                    </TableCell>
                    <TableCell onClick={() => setSelectedRequestId(r._id)}>
                      <div className="text-sm font-medium capitalize">{r.type}</div>
                      {r.amount !== undefined && (
                        <div className="text-xs text-muted-foreground">
                          ${r.amount.toLocaleString()}
                        </div>
                      )}
                    </TableCell>
                    <TableCell onClick={() => setSelectedRequestId(r._id)}>
                      <Badge
                        variant="secondary"
                        className={
                          r.status === "approved"
                            ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 capitalize"
                            : r.status === "rejected"
                              ? "bg-destructive/10 text-destructive border-destructive/20 capitalize"
                              : "capitalize"
                        }
                      >
                        {r.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {isSynced ? (
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 gap-1 font-normal">
                          <CheckCircle2 className="h-3 w-3" />
                          Synced
                        </Badge>
                      ) : isFailed ? (
                        <div className="flex flex-col gap-1">
                          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 gap-1 font-normal">
                            <XCircle className="h-3 w-3" />
                            Sync Failed
                          </Badge>
                          {r.notionSyncError && (
                            <span className="text-[10px] text-destructive line-clamp-1 max-w-[180px]" title={r.notionSyncError}>
                              {r.notionSyncError}
                            </span>
                          )}
                        </div>
                      ) : (
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 gap-1 font-normal">
                          <Clock className="h-3 w-3" />
                          Pending Sync
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      {isSynced && r.notionPageUrl ? (
                        <Button
                          size="sm"
                          variant="outline"
                          asChild
                          className="gap-1.5 text-xs text-primary hover:text-primary"
                        >
                          <a href={r.notionPageUrl} target="_blank" rel="noopener noreferrer">
                            Open in Notion
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRetrySync(r._id)}
                          disabled={isSyncing}
                          className="gap-1 text-xs"
                        >
                          {isSyncing ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          Retry Sync
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Detailed Audit Dialog */}
      {selectedRequest && (
        <Dialog open={Boolean(selectedRequestId)} onOpenChange={(open) => !open && setSelectedRequestId(null)}>
          <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                {selectedRequest.title || `${selectedRequest.type.toUpperCase()} Request`}
              </DialogTitle>
              <DialogDescription>
                Submitted on {format(selectedRequest.createdAt, "PPP 'at' p")} by {selectedRequest.employeeName}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-6 py-2">
              {/* Top Overview Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 bg-muted/40 p-3 rounded-lg border text-xs">
                <div>
                  <span className="text-muted-foreground block">Employee</span>
                  <span className="font-semibold text-foreground">{selectedRequest.employeeName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Department</span>
                  <span className="font-semibold text-foreground">{selectedRequest.departmentName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Type & Amount</span>
                  <span className="font-semibold text-foreground capitalize">
                    {selectedRequest.type} {selectedRequest.amount !== undefined ? `($${selectedRequest.amount})` : ""}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Status</span>
                  <span className="font-semibold text-foreground capitalize">{selectedRequest.status.replace("_", " ")}</span>
                </div>
              </div>

              {/* Description */}
              {selectedRequest.description && (
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                    Request Description
                  </h4>
                  <p className="text-sm bg-muted/30 p-3 rounded-md border text-foreground">
                    {selectedRequest.description}
                  </p>
                </div>
              )}

              {/* Notion Memory Link & Status */}
              <div className="rounded-lg border p-4 bg-primary/5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-medium text-sm">
                    <Building2 className="h-4 w-4 text-primary" />
                    Notion Memory Layer
                  </div>
                  {selectedRequest.notionPageUrl ? (
                    <Button size="sm" variant="default" asChild className="gap-1.5 text-xs">
                      <a href={selectedRequest.notionPageUrl} target="_blank" rel="noopener noreferrer">
                        Open in Notion
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRetrySync(selectedRequest._id)}
                      disabled={syncingIds[selectedRequest._id]}
                      className="gap-1 text-xs"
                    >
                      {syncingIds[selectedRequest._id] ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      Sync to Notion
                    </Button>
                  )}
                </div>

                {selectedRequest.notionSyncError && (
                  <div className="p-2.5 rounded bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">Sync Failure Reason:</span>
                      <p className="mt-0.5 font-mono text-[11px]">{selectedRequest.notionSyncError}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Agent & Manager Reasoning Timeline */}
              <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                  AI Agent & Manager Decision Timeline
                </h4>
                <div className="space-y-3">
                  {(selectedRequest.reasoningLog ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No reasoning entries logged yet.</p>
                  ) : (
                    selectedRequest.reasoningLog?.map((entry, idx) => (
                      <div key={idx} className="p-3 rounded-lg border bg-card text-xs space-y-1">
                        <div className="flex items-center justify-between font-medium">
                          <span className="flex items-center gap-1.5 text-foreground">
                            {entry.agent.includes("Manager") ? (
                              <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Bot className="h-3.5 w-3.5 text-primary" />
                            )}
                            {entry.agent}
                          </span>
                          <Badge
                            variant={
                              entry.decision === "APPROVE" || entry.decision === "APPROVED"
                                ? "default"
                                : entry.decision === "REJECT" || entry.decision === "REJECTED"
                                  ? "destructive"
                                  : entry.decision === "CONFLICT"
                                    ? "destructive"
                                    : "secondary"
                            }
                            className="text-[10px] px-1.5 py-0"
                          >
                            {entry.decision}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground text-xs">{entry.reasoning}</p>
                        <span className="text-[10px] text-muted-foreground/70 block text-right">
                          {format(entry.timestamp, "p, MMM d")}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default AuditTrail;
