import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/lib/convexApi";
import { getUserDisplayName } from "@/lib/userUtils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, UserRound, Pencil, Check, X } from "lucide-react";
import { toast } from "sonner";

const EmployeeMyProfile = () => {
  const currentUser = useQuery(api.users.currentUser);
  const departments = useQuery(api.departments.listByTenant);
  const users = useQuery(api.users.listByTenant);
  const updateProfile = useMutation(api.users.updateProfile);

  const [isEditing, setIsEditing] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const department = departments?.find((d) => d._id === currentUser?.departmentId);
  const manager = users?.find((u) => u._id === currentUser?.managerId);

  const handleSaveProfileName = async () => {
    if (!nameInput.trim()) {
      toast.error("Name cannot be empty");
      return;
    }
    setIsSaving(true);
    try {
      await updateProfile({ name: nameInput.trim() });
      toast.success("Profile name updated!");
      setIsEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update name");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">My Profile</h1>
        <p className="mt-1 text-muted-foreground">
          Your profile, department, and manager.
        </p>
      </div>

      {currentUser === undefined ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <Card className="max-w-lg">
          <CardHeader className="flex-row items-center gap-4 space-y-0">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <UserRound className="h-6 w-6" />
            </span>
            <div className="flex-1">
              {isEditing ? (
                <div className="flex items-center gap-1.5 mt-1">
                  <Input
                    className="h-8 text-sm"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveProfileName();
                      if (e.key === "Escape") setIsEditing(false);
                    }}
                    autoFocus
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                    onClick={handleSaveProfileName}
                    disabled={isSaving}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-muted-foreground hover:bg-muted"
                    onClick={() => setIsEditing(false)}
                    disabled={isSaving}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <CardTitle>{getUserDisplayName(currentUser)}</CardTitle>
                  <button
                    onClick={() => {
                      setNameInput(currentUser?.name ?? "");
                      setIsEditing(true);
                    }}
                    className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-muted transition-colors"
                    title="Edit your name"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <CardDescription className="mt-0.5">{currentUser?.email}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-muted-foreground">Role</span>
              <Badge variant="secondary" className="capitalize">
                {currentUser?.role ?? "unassigned"}
              </Badge>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-muted-foreground">Department</span>
              <span className="font-medium text-foreground">
                {department?.name ?? "Unassigned"}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-muted-foreground">Manager</span>
              <span className="font-medium text-foreground">
                {manager ? getUserDisplayName(manager) : "Unassigned"}
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default EmployeeMyProfile;
