import PoliciesViewer from "@/components/dashboard/PoliciesViewer";

const EmployeePolicies = () => (
  <div className="flex flex-col gap-6">
    <div>
      <h1 className="text-2xl font-semibold text-foreground">Company Policies</h1>
      <p className="mt-1 text-muted-foreground">
        Active policies that apply to you. Contact HR if you have questions.
      </p>
    </div>
    <PoliciesViewer />
  </div>
);

export default EmployeePolicies;
