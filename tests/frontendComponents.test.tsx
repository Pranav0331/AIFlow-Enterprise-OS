import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mockUseConvexAuth = vi.fn();
const mockUseQuery = vi.fn();
const mockUseMutation = vi.fn();
const mockSignIn = vi.fn();
const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();

vi.mock("convex/react", () => ({
  useConvexAuth: () => mockUseConvexAuth(),
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
}));

vi.mock("@convex-dev/auth/react", () => ({
  useAuthActions: () => ({ signIn: mockSignIn, signOut: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: {
    error: (...args: unknown[]) => mockToastError(...args),
    success: (...args: unknown[]) => mockToastSuccess(...args),
  },
}));

import ProtectedRoute from "@/components/auth/ProtectedRoute";
import RoleProtectedRoute from "@/components/auth/RoleProtectedRoute";
import RoleRedirect from "@/components/auth/RoleRedirect";
import RequestsTable, { type RequestRow } from "@/components/dashboard/RequestsTable";
import NewRequestForm from "@/components/dashboard/NewRequestForm";
import Login from "@/pages/login";
import Signup from "@/pages/signup";

describe("Auth Route Guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ProtectedRoute handles loading, unauthenticated, and authenticated states", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });
    const { rerender } = render(
      <MemoryRouter initialEntries={["/secret"]}>
        <Routes>
          <Route path="/secret" element={<ProtectedRoute><div>Secret</div></ProtectedRoute>} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.queryByText("Secret")).not.toBeInTheDocument();
    expect(screen.queryByText("Login Page")).not.toBeInTheDocument();

    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: false });
    rerender(
      <MemoryRouter initialEntries={["/secret"]}>
        <Routes>
          <Route path="/secret" element={<ProtectedRoute><div>Secret</div></ProtectedRoute>} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText("Login Page")).toBeInTheDocument();

    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    render(
      <MemoryRouter initialEntries={["/secret"]}>
        <Routes>
          <Route path="/secret" element={<ProtectedRoute><div>Secret</div></ProtectedRoute>} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText("Secret")).toBeInTheDocument();
  });

  it("RoleProtectedRoute renders loading spinner and redirects unauthenticated users", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });
    const { rerender } = render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin" element={<RoleProtectedRoute allowed={["admin"]}><div>Admin Area</div></RoleProtectedRoute>} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.queryByText("Admin Area")).not.toBeInTheDocument();

    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: false });
    rerender(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin" element={<RoleProtectedRoute allowed={["admin"]}><div>Admin Area</div></RoleProtectedRoute>} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText("Login Page")).toBeInTheDocument();
  });

  it("RoleRedirect redirects unauthenticated visitors to login and handles loading", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });
    render(
      <MemoryRouter initialEntries={["/redirect"]}>
        <Routes>
          <Route path="/redirect" element={<RoleRedirect />} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.queryByText("Login Page")).not.toBeInTheDocument();

    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: false });
    render(
      <MemoryRouter initialEntries={["/redirect"]}>
        <Routes>
          <Route path="/redirect" element={<RoleRedirect />} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText("Login Page")).toBeInTheDocument();
  });

  it("RoleProtectedRoute enforces allowed roles and redirects mismatch", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseQuery.mockReturnValue({ role: "employee" });
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route
            path="/admin"
            element={
              <RoleProtectedRoute allowed={["admin"]}>
                <div>Admin Area</div>
              </RoleProtectedRoute>
            }
          />
          <Route path="/redirect" element={<div>Redirecting</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.queryByText("Admin Area")).not.toBeInTheDocument();
    expect(screen.getByText("Redirecting")).toBeInTheDocument();
  });

  it("RoleProtectedRoute renders children for authorized role", () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseQuery.mockReturnValue({ role: "admin" });
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route
            path="/admin"
            element={
              <RoleProtectedRoute allowed={["admin"]}>
                <div>Admin Area</div>
              </RoleProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText("Admin Area")).toBeInTheDocument();
  });

  it.each([
    ["admin", "Admin Home"],
    ["hr", "HR Home"],
    ["manager", "Manager Home"],
    ["employee", "Employee Home"],
    [undefined, "Signup Home"],
  ])("RoleRedirect routes role %s correctly", (role, expectedText) => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseQuery.mockReturnValue(role ? { role } : {});
    render(
      <MemoryRouter initialEntries={["/redirect"]}>
        <Routes>
          <Route path="/redirect" element={<RoleRedirect />} />
          <Route path="/admin" element={<div>Admin Home</div>} />
          <Route path="/hr" element={<div>HR Home</div>} />
          <Route path="/manager" element={<div>Manager Home</div>} />
          <Route path="/employee" element={<div>Employee Home</div>} />
          <Route path="/signup" element={<div>Signup Home</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText(expectedText)).toBeInTheDocument();
  });
});

describe("RequestsTable", () => {
  it("renders empty state", () => {
    render(<RequestsTable requests={[]} emptyLabel="Nothing here" />);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });

  it("shows approve/reject buttons for manager_review, toggles AI reasoning, and displays external links", async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn();
    const onReject = vi.fn();
    const rows: RequestRow[] = [
      {
        _id: "r1",
        type: "software",
        title: "JetBrains License",
        amount: 249,
        description: "IDE for backend work",
        status: "manager_review",
        employeeId: "u1",
        createdAt: Date.now(),
        _creationTime: Date.now(),
        reasoningLog: [
          { agent: "Policy Agent", decision: "APPROVE", reasoning: "Complies with policy", timestamp: Date.now() },
        ],
      },
      {
        _id: "r2",
        type: "equipment",
        status: "completed",
        employeeId: "u1",
        createdAt: Date.now(),
        _creationTime: Date.now(),
        externalActionProvider: "GitHub",
        externalActionSuccess: true,
        externalActionUrl: "https://github.com/org/repo/issues/1",
      },
      {
        _id: "r3",
        type: "expense",
        status: "action_failed",
        employeeId: "u1",
        createdAt: Date.now(),
        _creationTime: Date.now(),
        externalActionProvider: "Slack",
        externalActionSuccess: false,
        externalActionError: "Timeout",
      },
    ];

    render(
      <RequestsTable
        requests={rows}
        employeeNames={{ u1: "Alice" }}
        onApprove={onApprove}
        onReject={onReject}
        showReasoning
      />
    );

    expect(screen.getByText("JetBrains License")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /github resource/i })).toHaveAttribute(
      "href",
      "https://github.com/org/repo/issues/1"
    );
    expect(screen.getByText("Slack Failed")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^approve$/i }));
    expect(onApprove).toHaveBeenCalledWith("r1");

    await user.click(screen.getByRole("button", { name: /^reject$/i }));
    expect(onReject).toHaveBeenCalledWith("r1");

    // Expand reasoning row
    const expandButtons = screen.getAllByRole("button", { name: /expand reasoning/i });
    await user.click(expandButtons[0]);
    expect(screen.getByText("Policy Agent")).toBeInTheDocument();
    expect(screen.getByText("Complies with policy")).toBeInTheDocument();
  });
});

describe("NewRequestForm", () => {
  it("submits request and handles errors cleanly", async () => {
    const user = userEvent.setup();
    const createRequest = vi.fn().mockResolvedValueOnce("req_1").mockRejectedValueOnce(new Error("Server error"));
    mockUseMutation.mockReturnValue(createRequest);

    render(
      <MemoryRouter initialEntries={["/employee/new-request"]}>
        <Routes>
          <Route path="/employee/new-request" element={<NewRequestForm />} />
          <Route path="/employee/my-requests" element={<div>My Requests Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/title/i), "Annual PTO");
    await user.type(screen.getByLabelText(/description/i), "Summer break");
    await user.click(screen.getByRole("button", { name: /submit request/i }));

    await waitFor(() => {
      expect(createRequest).toHaveBeenCalledWith({
        type: "leave",
        title: "Annual PTO",
        amount: undefined,
        description: "Summer break",
      });
    });
    expect(mockToastSuccess).toHaveBeenCalledWith("Request submitted");
    expect(screen.getByText("My Requests Page")).toBeInTheDocument();
  });
});

describe("Login & Signup Pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: false });
  });

  it("Login validates email, toggles password visibility, and sanitizes auth errors", async () => {
    const user = userEvent.setup();
    mockSignIn.mockRejectedValueOnce(new Error("InvalidSecret: hash mismatch"));

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    const passwordInput = screen.getByLabelText(/^password$/i);
    await user.click(screen.getByRole("button", { name: /show password/i }));
    expect(passwordInput).toHaveAttribute("type", "text");

    await user.type(screen.getByLabelText(/email/i), "jane@acme.com");
    await user.type(passwordInput, "wrongpass");
    await user.click(screen.getByRole("button", { name: /^log in$/i }));

    await waitFor(() => {
      expect(screen.getByText("Incorrect password.")).toBeInTheDocument();
    });
    expect(mockToastError).toHaveBeenCalledWith("Incorrect password.");
  });

  it("Login handles user-not-found, invalid email, and generic error messages", async () => {
    const user = userEvent.setup();
    mockSignIn
      .mockRejectedValueOnce(new Error("User not found"))
      .mockRejectedValueOnce(new Error("Invalid email format"))
      .mockRejectedValueOnce(new Error("Unexpected internal failure"));

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    await user.type(emailInput, "nobody@acme.com");
    await user.type(passwordInput, "pass1234");
    await user.click(screen.getByRole("button", { name: /^log in$/i }));
    await waitFor(() => expect(screen.getByText("No account found with this email.")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /^log in$/i }));
    await waitFor(() => expect(screen.getByText("Please enter a valid email address.")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /^log in$/i }));
    await waitFor(() =>
      expect(screen.getByText("Incorrect login credentials. Please check your email and password.")).toBeInTheDocument()
    );
  });

  it("NewRequestForm shows error toast when submission rejects", async () => {
    const user = userEvent.setup();
    const createRequest = vi.fn().mockRejectedValueOnce(new Error("Server rejected"));
    mockUseMutation.mockReturnValue(createRequest);

    render(
      <MemoryRouter>
        <NewRequestForm />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/description/i), "Test request");
    await user.click(screen.getByRole("button", { name: /submit request/i }));
    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("Server rejected"));
  });

  it("Signup resets submitting state and shows error toast if createCompany fails", async () => {
    const user = userEvent.setup();
    const createCompany = vi.fn().mockRejectedValueOnce(new Error("Workspace creation failed"));
    mockUseMutation.mockReturnValue(createCompany);
    mockSignIn.mockResolvedValueOnce(undefined);

    const { rerender } = render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/company name/i), "Acme Inc");
    await user.type(screen.getByLabelText(/your name/i), "Jane");
    await user.type(screen.getByLabelText(/work email/i), "jane@acme.com");
    await user.type(screen.getByLabelText(/^password$/i), "password123");
    await user.click(screen.getByRole("button", { name: /create company/i }));

    // Simulate auth becoming ready after signUp
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    rerender(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Workspace creation failed");
    });
    expect(screen.getByRole("button", { name: /create company/i })).not.toBeDisabled();
  });
});
