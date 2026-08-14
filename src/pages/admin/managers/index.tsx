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
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

const NONE = "__none__";

const AdminManagers = () => {
  const users = useQuery(api.users.listByTenant);
  const departments = useQuery(api.departments.listByTenant);
  const updateEmployee = useMutation(api.users.updateEmployee);

  if (users === undefined || departments === undefined) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Filter ONLY Manager role users
  const managers = users.filter((u) => u.role === "manager");

  const teamSize = (managerId: string) =>
    users.filter((u) => u.managerId === managerId).length;

  const handleDepartmentChange = async (userId: string, value: string) => {
    try {
      await updateEmployee({
        userId,
        departmentId: value === NONE ? null : value,
      });
      toast.success("Manager department updated!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update department");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Managers</h1>
        <p className="mt-1 text-muted-foreground">
          Assign department managers and oversee their direct team counts.
        </p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Team Size</TableHead>
            <TableHead>Role</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {managers.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                No managers yet. Promote a teammate from the Employees page.
              </TableCell>
            </TableRow>
          )}
          {managers.map((manager) => (
            <TableRow key={manager._id}>
              <TableCell className="font-medium text-foreground">
                {getUserDisplayName(manager)}
              </TableCell>
              <TableCell>{manager.email}</TableCell>
              <TableCell>
                <Select
                  value={manager.departmentId ?? NONE}
                  onValueChange={(value) => handleDepartmentChange(manager._id, value)}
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
                <Badge variant="outline" className="font-medium">
                  {teamSize(manager._id)} member{teamSize(manager._id) === 1 ? "" : "s"}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant="secondary" className="capitalize">
                  {manager.role}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default AdminManagers;
