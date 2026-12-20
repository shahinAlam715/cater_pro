"use client";

import { useAuth } from "@/components/auth/auth-provider";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { CustomerDashboard } from "@/components/dashboard/customer-dashboard";
import { ManagerDashboard } from "@/components/dashboard/manager-dashboard";

/**
 * Role-based dashboard home — one design per role, matching the PDFs in
 * `apps/web/public` (Customer / Manager / Admin Dashboard.pdf). The sidebar
 * and header live in the dashboard layout; each component reads
 * `useDashboardNav()` and renders only the active view (KPI overview,
 * tables, profile editor, …).
 */
export default function DashboardPage() {
  const { user } = useAuth();

  if (!user) return null; // layout renders the skeleton until the session resolves

  if (user.role === "manager") return <ManagerDashboard user={user} />;
  if (user.role === "admin") return <AdminDashboard user={user} />;
  return <CustomerDashboard user={user} />;
}
