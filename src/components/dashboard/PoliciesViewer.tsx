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
import { Loader2 } from "lucide-react";

/** Read-only policy list for employees and managers. */
const PoliciesViewer = () => {
  const policies = useQuery(api.policies.listActive);

  return (
    <div className="flex flex-col gap-6">
      {policies === undefined ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : policies.length === 0 ? (
        <Card className="border-dashed">
          <CardHeader className="items-center text-center">
            <CardTitle className="text-lg">No active policies</CardTitle>
            <CardDescription>
              Your company has not published any policies yet.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {policies.map((policy) => (
            <Card key={policy._id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="capitalize text-base">{policy.type}</CardTitle>
                  <Badge>Active</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs text-muted-foreground">
                  {JSON.stringify(policy.rules, null, 2)}
                </pre>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default PoliciesViewer;
