import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation } from "convex/react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/convexApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface NewRequestFormProps {
  redirectPath?: string;
}

/** Shared new-request form for employee and manager dashboards. */
const NewRequestForm = ({ redirectPath = "/employee/my-requests" }: NewRequestFormProps) => {
  const navigate = useNavigate();
  const createRequest = useMutation(api.requests.create);
  const [type, setType] = useState("leave");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const title = String(formData.get("title") ?? "").trim();
    const amountRaw = String(formData.get("amount") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const amount = amountRaw ? Number(amountRaw) : undefined;

    setIsSubmitting(true);
    try {
      await createRequest({
        type: type as "leave" | "expense" | "equipment" | "software" | "travel" | "other",
        title: title || undefined,
        amount,
        description: description || undefined,
      });
      toast.success("Request submitted");
      navigate(redirectPath);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit request");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle className="text-base">Request details</CardTitle>
        <CardDescription>Your manager and HR will review this request.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="title">Title (optional)</Label>
            <Input id="title" name="title" placeholder="e.g. Annual Leave, New Macbook, Conference Trip" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="type">Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="leave">Leave</SelectItem>
                <SelectItem value="expense">Expense</SelectItem>
                <SelectItem value="equipment">Equipment</SelectItem>
                <SelectItem value="software">Software</SelectItem>
                <SelectItem value="travel">Travel</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {(type === "expense" || type === "equipment" || type === "software" || type === "travel") && (
            <div className="space-y-2">
              <Label htmlFor="amount">Amount ($)</Label>
              <Input id="amount" name="amount" type="number" min="0" step="0.01" placeholder="0.00" />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" name="description" placeholder="Describe your request" required />
          </div>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit request
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default NewRequestForm;
