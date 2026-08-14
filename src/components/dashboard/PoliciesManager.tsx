import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/lib/convexApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

/** Shared policy manager used by Admin and HR (view/edit). */
const PoliciesManager = () => {
  const policies = useQuery(api.policies.listByTenant);
  const createPolicy = useMutation(api.policies.create);
  const updatePolicy = useMutation(api.policies.update);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [policyType, setPolicyType] = useState("leave");

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const rulesText = String(formData.get("rules") ?? "").trim();
    if (!rulesText) return;

    let rules: unknown;
    try {
      rules = JSON.parse(rulesText);
    } catch {
      toast.error("Rules must be valid JSON");
      return;
    }

    setIsSubmitting(true);
    try {
      await createPolicy({ type: policyType, rules, active: false });
      event.currentTarget.reset();
      toast.success("Policy created");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create policy");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActiveChange = async (policyId: string, active: boolean) => {
    try {
      await updatePolicy({ policyId: policyId, active });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update policy");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleCreate} className="flex flex-col gap-2 lg:flex-row lg:items-start">
        <Select value={policyType} onValueChange={setPolicyType}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="leave">Leave</SelectItem>
            <SelectItem value="expense">Expense</SelectItem>
            <SelectItem value="equipment">Equipment</SelectItem>
            <SelectItem value="general">General</SelectItem>
          </SelectContent>
        </Select>
        <Textarea
          name="rules"
          placeholder='Rules as JSON, e.g. {"maxDays": 20, "requiresApproval": true}'
          required
          className="min-h-[80px] lg:max-w-md"
        />
        <Button type="submit" disabled={isSubmitting} className="shrink-0">
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Add policy
        </Button>
      </form>

      {policies === undefined ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : policies.length === 0 ? (
        <Card className="border-dashed">
          <CardHeader className="items-center text-center">
            <CardTitle className="text-lg">No policies yet</CardTitle>
            <CardDescription>Create your first policy above.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {policies.map((policy) => (
            <Card key={policy._id}>
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="capitalize text-base">{policy.type}</CardTitle>
                  <Badge variant={policy.active ? "default" : "secondary"}>
                    {policy.active ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <CardDescription className="font-mono text-xs">
                  {JSON.stringify(policy.rules, null, 2)}
                </CardDescription>
                <Select
                  value={policy.active ? "active" : "inactive"}
                  onValueChange={(value) => handleActiveChange(policy._id, value === "active")}
                >
                  <SelectTrigger className="w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default PoliciesManager;
