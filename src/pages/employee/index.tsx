import { useQuery } from "convex/react";
import { api } from "@/lib/convexApi";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { employeeNavItems } from "@/components/dashboard/dashboardNav";
import { ArrowRight } from "lucide-react";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const EmployeeOverview = () => {
  const currentUser = useQuery(api.users.currentUser);
  const myRequests = useQuery(api.requests.listMine);
  const policies = useQuery(api.policies.listActive);

  const pendingCount = myRequests?.filter((r) => r.status === "pending").length ?? 0;
  const approvedCount = myRequests?.filter((r) => r.status === "approved").length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Welcome{currentUser?.name ? `, ${currentUser.name}` : ""}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Submit requests, track status, and review company policies.
        </p>
      </div>

      {currentUser?.role && currentUser.role !== "employee" && (
        <div className="rounded-lg border border-primary/20 bg-primary/10 p-4 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-primary" />
            <div>
              <div className="font-semibold text-foreground text-sm flex items-center gap-2">
                🎉 Promoted Role: <span className="capitalize text-primary font-bold">{currentUser.role}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                You have been promoted to {currentUser.role.toUpperCase()} in your workspace.
              </div>
            </div>
          </div>
          <Link to="/redirect">
            <Button size="sm" className="gap-1">
              Go to {currentUser.role.toUpperCase()} Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      )}

      {myRequests === undefined ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <CardDescription>Total requests</CardDescription>
                <CardTitle className="text-3xl">{myRequests.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Pending</CardDescription>
                <CardTitle className="text-3xl">{pendingCount}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Approved</CardDescription>
                <CardTitle className="text-3xl">{approvedCount}</CardTitle>
              </CardHeader>
            </Card>
          </div>
          <div>
            <h2 className="mb-3 text-lg font-medium text-foreground">Quick links</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {employeeNavItems.slice(0, 4).map((item) => (
                <Link key={item.path} to={item.path}>
                  <Card className="h-full transition-shadow hover:shadow-elegant">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between text-base">
                        {item.title}
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </CardTitle>
                      <CardDescription>{item.description}</CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
          {policies !== undefined && policies.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {policies.length} active company{" "}
              {policies.length === 1 ? "policy applies" : "policies apply"} to you.{" "}
              <Link to="/employee/policies" className="font-medium text-primary hover:underline">
                View policies
              </Link>
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default EmployeeOverview;
