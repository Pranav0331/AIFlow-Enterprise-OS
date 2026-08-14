import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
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
import { Loader2, Workflow, Eye, EyeOff, AlertCircle } from "lucide-react";
import { toast } from "sonner";

/** Maps raw auth error strings to friendly user-facing messages. */
function sanitizeLoginError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const lower = msg.toLowerCase();

  if (
    lower.includes("invalid secret") ||
    lower.includes("invalid password") ||
    lower.includes("incorrect password") ||
    lower.includes("invalidsecret") ||
    lower.includes("password mismatch") ||
    lower.includes("wrong password")
  ) {
    return "Incorrect password.";
  }
  if (
    lower.includes("user not found") ||
    lower.includes("account not found") ||
    lower.includes("no user") ||
    lower.includes("does not exist") ||
    lower.includes("invalid account") ||
    lower.includes("could not find user") ||
    lower.includes("account with email")
  ) {
    return "No account found with this email.";
  }
  if (lower.includes("invalid email")) {
    return "Please enter a valid email address.";
  }

  // Generic fallback without showing raw stack traces or internal Convex strings
  return "Incorrect login credentials. Please check your email and password.";
}

const Login = () => {
  const navigate = useNavigate();
  const { signIn } = useAuthActions();
  const { isAuthenticated, isLoading } = useConvexAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // If user is already authenticated, redirect to role dashboard
  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      navigate("/redirect", { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    // Client-side email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      const friendlyError = "Please enter a valid email address.";
      setErrorMessage(friendlyError);
      toast.error(friendlyError);
      return;
    }

    if (!password) {
      const friendlyError = "Password is required.";
      setErrorMessage(friendlyError);
      toast.error(friendlyError);
      return;
    }

    setIsSubmitting(true);
    try {
      await signIn("password", { email, password, flow: "signIn" });
      navigate("/redirect", { replace: true });
    } catch (error) {
      const friendlyError = sanitizeLoginError(error);
      setErrorMessage(friendlyError);
      toast.error(friendlyError);
    } finally {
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
          <CardTitle className="mt-2">Welcome back</CardTitle>
          <CardDescription>Log in to your company workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            {errorMessage && (
              <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                placeholder="jane@acme.com"
                onChange={() => setErrorMessage(null)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  className="pr-10"
                  onChange={() => setErrorMessage(null)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Log in
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Don't have a workspace yet?{" "}
            <Link to="/signup" className="font-medium text-primary hover:underline">
              Create Company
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

export default Login;
