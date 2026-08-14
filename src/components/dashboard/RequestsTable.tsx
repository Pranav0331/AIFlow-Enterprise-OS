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
import { Check, X, ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { Fragment, useState } from "react";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "secondary",
  policy_review: "outline",
  finance_review: "outline",
  manager_review: "outline",
  approved: "default",
  rejected: "destructive",
  action_failed: "destructive",
  completed: "default",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  policy_review: "Policy Review",
  finance_review: "Finance Review",
  manager_review: "Manager Review",
  approved: "Approved",
  rejected: "Rejected",
  action_failed: "Action Failed",
  completed: "Completed",
};

const TYPE_LABEL: Record<string, string> = {
  leave: "Leave",
  expense: "Expense",
  equipment: "Equipment",
  software: "Software",
  travel: "Travel",
  other: "Other",
};

export interface ReasoningEntry {
  agent: string;
  decision: string;
  reasoning: string;
  timestamp: number;
}

export interface RequestRow {
  _id: string;
  type: string;
  title?: string;
  amount?: number;
  description?: string;
  status:
    | "pending"
    | "policy_review"
    | "finance_review"
    | "manager_review"
    | "approved"
    | "rejected"
    | "action_failed"
    | "completed";
  employeeId: string;
  departmentId?: string;
  createdAt: number;
  reasoningLog?: ReasoningEntry[];
  _creationTime: number;
  externalActionProvider?: string;
  externalActionSuccess?: boolean;
  externalActionUrl?: string;
  externalActionError?: string;
}

interface RequestsTableProps {
  requests: RequestRow[];
  employeeNames?: Record<string, string>;
  onApprove?: (requestId: string) => void;
  onReject?: (requestId: string) => void;
  showReasoning?: boolean;
  emptyLabel?: string;
}

const ReasoningPanel = ({ entries }: { entries: ReasoningEntry[] }) => {
  if (entries.length === 0) {
    return (
      <p className="text-xs text-muted-foreground italic">
        No AI agent reasoning yet — decisions will appear here once agents run.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {entries.map((entry, index) => (
        <div key={index} className="rounded-md border border-border bg-muted/50 p-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-foreground">{entry.agent}</span>
            <Badge variant="outline" className="capitalize">
              {entry.decision}
            </Badge>
          </div>
          <p className="mt-1 text-muted-foreground">{entry.reasoning}</p>
        </div>
      ))}
    </div>
  );
};

const RequestsTable = ({
  requests,
  employeeNames,
  onApprove,
  onReject,
  showReasoning = false,
  emptyLabel = "No requests yet.",
}: RequestsTableProps) => {
  const actionable = Boolean(onApprove || onReject);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggleExpanded = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const colSpan =
    3 + (employeeNames ? 1 : 0) + (actionable ? 1 : 0) + (showReasoning ? 1 : 0);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {showReasoning && <TableHead className="w-8" />}
          <TableHead>Type</TableHead>
          <TableHead>Details</TableHead>
          {employeeNames && <TableHead>Employee</TableHead>}
          <TableHead>Status</TableHead>
          {actionable && <TableHead className="text-right">Actions</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {requests.length === 0 && (
          <TableRow>
            <TableCell colSpan={colSpan} className="text-center text-muted-foreground">
              {emptyLabel}
            </TableCell>
          </TableRow>
        )}
        {requests.map((request) => {
          const isOpen = expanded.has(request._id);
          const reasoning = request.reasoningLog ?? [];

          return (
            <Fragment key={request._id}>
              <TableRow>
                {showReasoning && (
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => toggleExpanded(request._id)}
                    >
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                  </TableCell>
                )}
                <TableCell>
                  <div className="font-medium text-foreground">
                    {request.title ? request.title : (TYPE_LABEL[request.type] ?? request.type)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Type: {TYPE_LABEL[request.type] ?? request.type}
                    {request.amount !== undefined && ` · $${request.amount.toLocaleString()}`}
                  </div>
                </TableCell>
                <TableCell>
                  {request.description ? (
                    <span className="text-sm text-muted-foreground">{request.description}</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {new Date(request.createdAt).toLocaleDateString()}
                    </span>
                  )}
                </TableCell>
                {employeeNames && (
                  <TableCell>{employeeNames[request.employeeId] ?? "Unknown"}</TableCell>
                )}
                <TableCell>
                  <div className="flex flex-col gap-1 items-start">
                    <Badge variant={STATUS_VARIANT[request.status]} className="capitalize">
                      {STATUS_LABEL[request.status] ?? request.status}
                    </Badge>
                    {request.externalActionProvider && (
                      request.externalActionSuccess ? (
                        <a
                          href={request.externalActionUrl || "#"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 hover:underline"
                        >
                          <span>{request.externalActionProvider} Resource</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span
                          className="text-[11px] text-destructive font-medium line-clamp-1"
                          title={request.externalActionError}
                        >
                          {request.externalActionProvider} Failed
                        </span>
                      )
                    )}
                  </div>
                </TableCell>
                {actionable && (
                  <TableCell className="text-right">
                    {request.status === "pending" ? (
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onApprove?.(request._id)}
                        >
                          <Check className="h-4 w-4" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onReject?.(request._id)}
                        >
                          <X className="h-4 w-4" />
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Reviewed</span>
                    )}
                  </TableCell>
                )}
              </TableRow>
              {showReasoning && isOpen && (
                <TableRow>
                  <TableCell colSpan={colSpan} className="bg-muted/30">
                    <p className="mb-2 text-xs font-medium text-foreground">
                      AI agent reasoning &amp; decision
                    </p>
                    <ReasoningPanel entries={reasoning} />
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
};

export default RequestsTable;
