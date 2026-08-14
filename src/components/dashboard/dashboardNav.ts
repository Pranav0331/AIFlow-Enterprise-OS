import {
  Users,
  UserCog,
  UserPlus,
  Building2,
  ScrollText,
  Inbox,
  Bot,
  BarChart3,
  ShieldCheck,
  KeyRound,
  Clock,
  History,
  FilePlus2,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface DashboardNavItem {
  title: string;
  path: string;
  icon: LucideIcon;
  description: string;
}

/** Admin dashboard workspace sections. */
export const adminNavItems: DashboardNavItem[] = [
  {
    title: "Company Access",
    path: "/admin/company-access",
    icon: KeyRound,
    description: "Share your company join code so teammates can sign up.",
  },
  {
    title: "Employees",
    path: "/admin/employees",
    icon: Users,
    description: "Manage people, roles, and departments.",
  },
  {
    title: "HR",
    path: "/admin/hr",
    icon: UserPlus,
    description: "Promote teammates to HR, Manager, or Employee roles.",
  },
  {
    title: "Managers",
    path: "/admin/managers",
    icon: UserCog,
    description: "Assign managers and oversee their teams.",
  },
  {
    title: "Departments",
    path: "/admin/departments",
    icon: Building2,
    description: "Organize your company into departments.",
  },
  {
    title: "Policies",
    path: "/admin/policies",
    icon: ScrollText,
    description: "Define the rules AI agents and staff operate under.",
  },
  {
    title: "Requests",
    path: "/admin/requests",
    icon: Inbox,
    description: "Track approvals moving through your workspace.",
  },
  {
    title: "AI Agents",
    path: "/admin/agents",
    icon: Bot,
    description: "Configure the AI agents working for your company.",
  },
  {
    title: "Analytics",
    path: "/admin/analytics",
    icon: BarChart3,
    description: "Monitor how your company operates over time.",
  },
  {
    title: "Audit Trail",
    path: "/admin/audit-trail",
    icon: ShieldCheck,
    description: "Review every decision and approval on record.",
  },
];

/** HR dashboard workspace sections. */
export const hrNavItems: DashboardNavItem[] = [
  {
    title: "Employees",
    path: "/hr/employees",
    icon: Users,
    description: "Manage people, roles, and departments.",
  },
  {
    title: "Departments",
    path: "/hr/departments",
    icon: Building2,
    description: "Organize your company into departments.",
  },
  {
    title: "Requests",
    path: "/hr/requests",
    icon: Inbox,
    description: "Review and action employee requests.",
  },
  {
    title: "Policies",
    path: "/hr/policies",
    icon: ScrollText,
    description: "View and edit company policies.",
  },
];

/** Manager dashboard — employee self-service plus team management. */
export const managerNavItems: DashboardNavItem[] = [
  {
    title: "New Request",
    path: "/manager/new-request",
    icon: FilePlus2,
    description: "Submit a new leave, expense, or equipment request.",
  },
  {
    title: "My Requests",
    path: "/manager/my-requests",
    icon: Inbox,
    description: "See every request you've submitted.",
  },
  {
    title: "Request Status",
    path: "/manager/request-status",
    icon: Clock,
    description: "Track your requests grouped by status.",
  },
  {
    title: "My Profile",
    path: "/manager/my-profile",
    icon: UserRound,
    description: "View your profile, department, and manager.",
  },
  {
    title: "Policies",
    path: "/manager/policies",
    icon: ScrollText,
    description: "Company policies that apply to you.",
  },
  {
    title: "My Team",
    path: "/manager",
    icon: Users,
    description: "People in your department.",
  },
  {
    title: "Pending Approvals",
    path: "/manager/pending-approvals",
    icon: Clock,
    description: "Approve or reject your department's pending requests.",
  },
  {
    title: "Team Requests",
    path: "/manager/team-requests",
    icon: Inbox,
    description: "See every request from your department.",
  },
  {
    title: "Request History",
    path: "/manager/request-history",
    icon: History,
    description: "Requests you've already reviewed.",
  },
];

/** Employee dashboard workspace sections. */
export const employeeNavItems: DashboardNavItem[] = [
  {
    title: "New Request",
    path: "/employee/new-request",
    icon: FilePlus2,
    description: "Submit a new leave, expense, or equipment request.",
  },
  {
    title: "My Requests",
    path: "/employee/my-requests",
    icon: Inbox,
    description: "See every request you've submitted.",
  },
  {
    title: "Request Status",
    path: "/employee/request-status",
    icon: Clock,
    description: "Track your requests grouped by status.",
  },
  {
    title: "My Profile",
    path: "/employee/my-profile",
    icon: UserRound,
    description: "View your profile, department, and manager.",
  },
  {
    title: "Policies",
    path: "/employee/policies",
    icon: ScrollText,
    description: "Company policies that apply to you.",
  },
];
