import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useNavigate } from "react-router-dom";
import { useAuthActions } from "@convex-dev/auth/react";
import { api } from "@/lib/convexApi";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, RefreshCw, Copy, AlertTriangle, Trash2 } from "lucide-react";
import { toast } from "sonner";

const CompanyAccess = () => {
  const navigate = useNavigate();
  const { signOut } = useAuthActions();
  const company = useQuery(api.tenants.getCompanyAccess);
  const regenerate = useMutation(api.tenants.regenerateJoinCode);
  const deleteCompany = useMutation(api.tenants.deleteCompany);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Code copied to clipboard");
    } catch {
      toast.error("Could not copy code");
    }
  };

  const handleRegenerate = async () => {
    try {
      await regenerate({});
      toast.success("Join code regenerated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not regenerate code");
    }
  };

  const handleDeleteCompany = async () => {
    if (!company || isDeleting) return;

    setIsDeleting(true);
    try {
      await deleteCompany({ confirmCompanyName: confirmName });
      toast.success("Company deleted successfully");
      setIsDeleteDialogOpen(false);
      await signOut();
      navigate("/login");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete company");
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Company Access</h1>
        <p className="mt-1 text-muted-foreground">
          Share your company join code so teammates can sign up as employees.
          Promote them to Manager or HR from the Employees page.
        </p>
      </div>

      {company === undefined ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : company ? (
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="text-base">{company.name}</CardTitle>
            <CardDescription>
              Plan: {company.plan} · Anyone with this code joins as Employee
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="rounded-md border border-border bg-muted px-4 py-3 text-center font-mono text-2xl tracking-widest text-foreground">
              {company.joinCode}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => handleCopy(company.joinCode)}
              >
                <Copy className="h-4 w-4" />
                Copy code
              </Button>
              <Button variant="outline" className="flex-1" onClick={handleRegenerate}>
                <RefreshCw className="h-4 w-4" />
                Regenerate
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <p className="text-muted-foreground">Could not load company details.</p>
      )}

      {company && (
        <Card className="max-w-md border-destructive/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Danger Zone
            </CardTitle>
            <CardDescription>
              Permanently delete this company and all of its data. This action cannot be undone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmName("");
                setIsDeleteDialogOpen(true);
              }}
            >
              <Trash2 className="h-4 w-4" />
              Delete Company
            </Button>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={isDeleteDialogOpen}
        onOpenChange={(open) => {
          if (!isDeleting) {
            setIsDeleteDialogOpen(open);
            if (!open) setConfirmName("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Delete "{company?.name}"
            </DialogTitle>
            <DialogDescription>
              This will permanently delete all departments, policies, requests, AI agents,
              budgets, and audit logs for this company. Employees will keep their accounts but
              lose access to this workspace. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <Label htmlFor="confirmCompanyName">
              Type <span className="font-semibold text-foreground">{company?.name}</span> to
              confirm
            </Label>
            <Input
              id="confirmCompanyName"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={company?.name}
              autoComplete="off"
              disabled={isDeleting}
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteCompany}
              disabled={isDeleting || confirmName !== company?.name}
              className="gap-1.5"
            >
              {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete Company
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CompanyAccess;
