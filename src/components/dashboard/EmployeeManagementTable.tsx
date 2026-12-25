import { useState, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/lib/convexApi";
import { getUserDisplayName } from "@/lib/userUtils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Building2, Pencil, Check, X } from "lucide-react";
import { toast } from "sonner";

const NONE = "__none__";
const CREATE_NEW_DEPT = "__create_new__";

/**
 * Shared employee roster for Admin and HR. Assign department, manager, role,
 * and active status. Admin/HR can promote joined employees to Manager or HR.
 */
const EmployeeManagementTable = () => {
  const currentUser = useQuery(api.users.currentUser);
  const users = useQuery(api.users.listByTenant);
  const departments = useQuery(api.departments.listByTenant);
  const managers = useQuery(api.users.listManagers);
  const updateEmployee = useMutation(api.users.updateEmployee);
  const updateRole = useMutation(api.users.updateRole);
  const createDepartment = useMutation(api.departments.create);
  const fixMissingNames = useMutation(api.users.fixMissingNames);

  useEffect(() => {
    if (currentUser?.role === "admin" || currentUser?.role === "hr") {
      fixMissingNames().catch(() => {});
    }
  }, [currentUser?.role, fixMissingNames]);

  const [isDeptDialogOpen, setIsDeptDialogOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");
  const [newDeptDesc, setNewDeptDesc] = useState("");
  const [isCreatingDept, setIsCreatingDept] = useState(false);
  const [pendingUserForDept, setPendingUserForDept] = useState<string | null>(null);

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);

  if (
    users === undefined ||
    departments === undefined ||
    managers === undefined ||
    currentUser === undefined
  ) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const handleCreateDepartmentSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newDeptName.trim()) {
      toast.error("Department name is required");
      return;
    }

    setIsCreatingDept(true);
    try {
      const deptId = await createDepartment({
        name: newDeptName.trim(),
        description: newDeptDesc.trim() || undefined,
      });

      toast.success(`Department "${newDeptName.trim()}" created!`);

      // If triggered while assigning a user
      if (pendingUserForDept && deptId) {
        await updateEmployee({
          userId: pendingUserForDept,
          departmentId: deptId,
        });
        toast.success("Employee assigned to new department!");
      }

      setNewDeptName("");
      setNewDeptDesc("");
      setPendingUserForDept(null);
      setIsDeptDialogOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create department");
    } finally {
      setIsCreatingDept(false);
    }
  };

  const handleDepartmentChange = async (userId: string, value: string) => {
    if (value === CREATE_NEW_DEPT) {
      setPendingUserForDept(userId);
      setIsDeptDialogOpen(true);
      return;
    }

    try {
      await updateEmployee({
        userId: userId,
        departmentId: value === NONE ? null : value,
      });
      toast.success("Department updated!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update department");
    }
  };

  const handleManagerChange = async (userId: string, value: string) => {
    try {
      await updateEmployee({
        userId: userId,
        managerId: value === NONE ? null : value,
      });
      toast.success("Manager assigned!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update manager");
    }
  };

  const handleActiveChange = async (userId: string, isActive: boolean) => {
    try {
      await updateEmployee({ userId: userId, isActive });
      toast.success("Status updated!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update status");
    }
  };

  const handleRoleChange = async (userId: string, role: string) => {
    try {
      await updateRole({
        userId: userId,
        role: role as "hr" | "manager" | "employee",
      });
      const roleLabel = role === "hr" ? "HR" : role === "manager" ? "Manager" : "Employee";
      toast.success(`Employee promoted to ${roleLabel}! Dashboard updated.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update role");
    }
  };

  const handleSaveName = async (userId: string) => {
    if (!editingName.trim()) {
      toast.error("Name cannot be empty");
      return;
    }
    setIsSavingName(true);
    try {
      await updateEmployee({
        userId,
        name: editingName.trim(),
      });
      toast.success("Employee name updated in Convex!");
      setEditingUserId(null);
      setEditingName("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update name");
    } finally {
      setIsSavingName(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header bar with Add Department Action */}
      <div className="flex items-center justify-between pb-2">
        <div className="text-sm text-muted-foreground">
          {departments.length === 0 ? (
            <span className="text-amber-500 font-medium flex items-center gap-1">
              ⚠️ No departments created yet. Click &quot;Add Department&quot; to create your first department.
            </span>
          ) : (
            <span>{departments.length} department{departments.length > 1 ? "s" : ""} available</span>
          )}
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setPendingUserForDept(null);
            setIsDeptDialogOpen(true);
          }}
          className="gap-2"
        >
          <Plus className="h-4 w-4" />
          Add Department
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Manager</TableHead>
            <TableHead>Active</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                No employees yet — share your company join code to invite them.
              </TableCell>
            </TableRow>
          )}
          {users.map((user) => {
            const isAdmin = user.role === "admin";
            const isSelf = user._id === currentUser?._id;
            const canEditRole = !isAdmin && !isSelf;

            return (
              <TableRow key={user._id}>
                <TableCell>
                  {editingUserId === user._id ? (
                    <div className="flex items-center gap-1">
                      <Input
                        className="h-8 text-sm max-w-[160px]"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveName(user._id);
                          if (e.key === "Escape") setEditingUserId(null);
                        }}
                        autoFocus
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                        onClick={() => handleSaveName(user._id)}
                        disabled={isSavingName}
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:bg-muted"
                        onClick={() => setEditingUserId(null)}
                        disabled={isSavingName}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="group flex items-center gap-2">
                      <div>
                        <div className="font-medium text-foreground">{getUserDisplayName(user)}</div>
                        <div className="text-xs text-muted-foreground">{user.email}</div>
                      </div>
                      {(currentUser?.role === "admin" || currentUser?.role === "hr") && (
                        <button
                          onClick={() => {
                            setEditingUserId(user._id);
                            setEditingName(user.name ?? "");
                          }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-muted-foreground hover:text-foreground rounded hover:bg-muted"
                          title="Edit stored name"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  {canEditRole ? (
                    <Select
                      value={user.role ?? "employee"}
                      onValueChange={(value) => handleRoleChange(user._id, value)}
                    >
                      <SelectTrigger className="w-[140px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hr">HR</SelectItem>
                        <SelectItem value="manager">Manager</SelectItem>
                        <SelectItem value="employee">Employee</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant="secondary" className="capitalize">
                      {user.role ?? "unassigned"}
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <Select
                    value={user.departmentId ?? NONE}
                    onValueChange={(value) => handleDepartmentChange(user._id, value)}
                    disabled={isAdmin}
                  >
                    <SelectTrigger className="w-[170px]">
                      <SelectValue placeholder="No department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>No department</SelectItem>
                      {departments.map((dept) => (
                        <SelectItem key={dept._id} value={dept._id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                      <SelectItem value={CREATE_NEW_DEPT} className="text-primary font-medium">
                        + Create department...
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Select
                    value={user.managerId ?? NONE}
                    onValueChange={(value) => handleManagerChange(user._id, value)}
                    disabled={isAdmin || user.role === "manager"}
                  >
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder="No manager" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>No manager</SelectItem>
                      {managers.map((manager) => (
                        <SelectItem key={manager._id} value={manager._id}>
                          {getUserDisplayName(manager)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Switch
                    checked={user.isActive ?? true}
                    disabled={isAdmin}
                    onCheckedChange={(checked) => handleActiveChange(user._id, checked)}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {/* Create Department Modal Dialog */}
      <Dialog open={isDeptDialogOpen} onOpenChange={setIsDeptDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleCreateDepartmentSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Create New Department
              </DialogTitle>
              <DialogDescription>
                Add a department to organize your team and manage request workflows.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="dept-name">Department Name *</Label>
                <Input
                  id="dept-name"
                  placeholder="e.g. Engineering, Sales, HR, Finance"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="dept-desc">Description (Optional)</Label>
                <Input
                  id="dept-desc"
                  placeholder="e.g. Product engineering & technology operations"
                  value={newDeptDesc}
                  onChange={(e) => setNewDeptDesc(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDeptDialogOpen(false)}
                disabled={isCreatingDept}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreatingDept || !newDeptName.trim()}>
                {isCreatingDept && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                Create Department
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EmployeeManagementTable;
