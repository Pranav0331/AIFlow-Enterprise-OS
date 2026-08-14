import { useLocation } from "react-router-dom";
import NewRequestForm from "@/components/dashboard/NewRequestForm";

const EmployeeNewRequest = () => {
  const location = useLocation();
  const redirectPath = location.pathname.startsWith("/manager")
    ? "/manager/my-requests"
    : "/employee/my-requests";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">New Request</h1>
        <p className="mt-1 text-muted-foreground">
          Submit a new leave, expense, or equipment request.
        </p>
      </div>
      <NewRequestForm redirectPath={redirectPath} />
    </div>
  );
};

export default EmployeeNewRequest;
