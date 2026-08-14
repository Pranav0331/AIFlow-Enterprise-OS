import { useQuery, useMutation } from "convex/react";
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
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

const NONE = "__none__";

const AdminHr = () => {
  const users = useQuery(api.users.listByTenant);
  const departments = useQuery(api.departments.listByTenant);
  const updateEmployee = useMutation(api.users.updateEmployee);
  const updateRole = useMutation(api.users.updateRole);

  if (users === undefined || departments === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Filter ONLY HR role users
  const hrMembers = users.filter((u) => u.role === "hr");

  const handleDepartmentChange = async (userId: string, value: string) => {
    try {
      await updateEmployee({
        userId,
        departmentId: value === NONE ? null : value,
      });
      toast.success("HR department updated!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update department");
    }
  };

  const handleRoleChange = async (userId: string, role: string) => {
    try {
      await updateRole({
        userId,
        role: role as "hr" | "manager" | "employee",
      });
      toast.success("Role updated!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update role");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">HR Team</h1>
        <p className="mt-1 text-muted-foreground">
          HR specialists roster and department assignments.
        </p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Role</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {hrMembers.length === 0 && (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                No HR team members assigned yet. Promote an employee to HR on the Employees page.
              </TableCell>
            </TableRow>
          )}
          {hrMembers.map((user) => (
            <TableRow key={user._id}>
              <TableCell className="font-medium text-foreground">
                {getUserDisplayName(user)}
              </TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                <Select
                  value={user.departmentId ?? NONE}
                  onValueChange={(value) => handleDepartmentChange(user._id, value)}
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
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                <Select
                  value={user.role ?? "hr"}
                  onValueChange={(value) => handleRoleChange(user._id, value)}
                >
                  <SelectTrigger className="w-[130px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hr">HR</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="employee">Employee</SelectItem>
                  </SelectContent>
                </Select>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default AdminHr;
