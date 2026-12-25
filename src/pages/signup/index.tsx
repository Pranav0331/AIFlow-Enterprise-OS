import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
import { useMutation } from "convex/react";
import { api } from "@/lib/convexApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2, Workflow, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

const Signup = () => {
  const navigate = useNavigate();
  const { signIn } = useAuthActions();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const createCompany = useMutation(api.tenants.createCompany);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // When the user successfully signs up we set `pendingCreate` to the
  // company name. An effect watches `isAuthenticated` and when it becomes
  // true and `pendingCreate` is set, it executes the `createCompany`
  // mutation exactly once. This avoids polling and relies on the
  // reactive `useConvexAuth()` state.
  const [pendingCreate, setPendingCreate] = useState<{ companyName: string; name: string } | null>(null);

  useEffect(() => {
    if (pendingCreate && isAuthenticated && !isLoading) {
      let cancelled = false;
      (async () => {
        try {
          await createCompany({ companyName: pendingCreate.companyName, name: pendingCreate.name });
          if (!cancelled) {
            setPendingCreate(null);
            navigate("/admin");
          }
        } catch (err) {
          if (!cancelled) {
            setPendingCreate(null);
            setIsSubmitting(false);
            toast.error(
              err instanceof Error ? err.message : "Could not create your company"
            );
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [pendingCreate, isAuthenticated, isLoading, createCompany, navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const companyName = String(formData.get("companyName") ?? "").trim();
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    setIsSubmitting(true);
    try {
      await signIn("password", { email, password, name, flow: "signUp" });

      // Do not call createCompany here. Instead set the pending company name
      // and name, letting the effect above call the mutation once `isAuthenticated`
      // becomes `true`.
      setPendingCreate({ companyName, name });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not create your company"
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-hero p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-gradient-primary text-primary-foreground shadow-elegant">
            <Workflow className="h-5 w-5" />
          </span>
          <CardTitle className="mt-2">Create your company</CardTitle>
          <CardDescription>
            You'll become the Admin of a new, isolated workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="companyName">Company name</Label>
              <Input id="companyName" name="companyName" required placeholder="Acme Inc." />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Your name</Label>
              <Input id="name" name="name" required placeholder="Jane Doe" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Work email</Label>
              <Input id="email" name="email" type="email" required placeholder="jane@acme.com" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm transition-colors"
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Company
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have a workspace?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Log in
            </Link>
          </p>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Joining a team?{" "}
            <Link to="/join" className="font-medium text-primary hover:underline">
              Use your company code
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Signup;
