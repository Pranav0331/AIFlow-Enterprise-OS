import { useQuery } from "convex/react";
import { api } from "@/lib/convexApi";
import RequestsTable from "@/components/dashboard/RequestsTable";
import { buildTeamNames } from "@/lib/teamNames";
import { Loader2 } from "lucide-react";

const ManagerRequestHistory = () => {
  const requests = useQuery(api.requests.listForManagerDepartment);
  const team = useQuery(api.users.listMyTeam);
  const employeeNames = buildTeamNames(team);

  const reviewed =
    requests?.filter(
      (r) =>
        r.status === "approved" ||
        r.status === "rejected" ||
        r.status === "completed" ||
        r.status === "action_failed"
    ) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Request History</h1>
        <p className="mt-1 text-muted-foreground">
          Department requests you&apos;ve already reviewed.
        </p>
      </div>

      {requests === undefined || team === undefined ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <RequestsTable
          requests={reviewed}
          employeeNames={employeeNames}
          showReasoning
          emptyLabel="No reviewed requests yet."
        />
      )}
    </div>
  );
};

export default ManagerRequestHistory;
