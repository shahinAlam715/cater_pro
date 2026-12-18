"use client";

import { ROLE_LABELS, type RbacResponse, type Role } from "@caterpro/shared";
import {
  Check,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  Package,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

interface Panel {
  icon: LucideIcon;
  title: string;
  emptyTitle: string;
  description: string;
}

/**
 * Role workspaces. The capability list is fetched from the API's RBAC
 * endpoint for the signed-in role, so the UI always reflects real rules.
 */
const PANELS: Record<Role, Panel[]> = {
  customer: [
    {
      icon: ClipboardList,
      title: "My bookings",
      emptyTitle: "No bookings yet",
      description: "Booking requests you send to catering managers will appear here with their live status.",
    },
    {
      icon: Wallet,
      title: "Payment history",
      emptyTitle: "No payments yet",
      description: "Once an event is completed, your receipts and payment status show up here.",
    },
  ],
  manager: [
    {
      icon: Package,
      title: "My packages",
      emptyTitle: "No packages yet",
      description: "Create catering packages, set your pricing, and publish them for customers to browse.",
    },
    {
      icon: Inbox,
      title: "Booking requests",
      emptyTitle: "No requests yet",
      description: "Incoming requests for your packages arrive here so you can accept or reject them.",
    },
  ],
  admin: [
    {
      icon: Users,
      title: "User management",
      emptyTitle: "No actions taken yet",
      description: "Review accounts and promote trusted customers to catering managers.",
    },
    {
      icon: LayoutDashboard,
      title: "Platform overview",
      emptyTitle: "No activity yet",
      description: "Packages, bookings, and payment activity across the whole platform will be summarized here.",
    },
  ],
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();

  const [rbacResult, setRbacResult] = useState<{
    userId: string;
    data?: RbacResponse;
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    api
      .get<RbacResponse>(`/api/rbac/${user.role}`)
      .then((data) => {
        if (!cancelled) setRbacResult({ userId: user.id, data });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setRbacResult({
            userId: user.id,
            error: error instanceof Error ? error.message : "Could not load your permissions.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!user) return null; // layout renders the skeleton until the session resolves

  // Derived loading state: data for a different user (or none yet) = loading.
  const rbacState: "loading" | "ready" | "error" = !rbacResult
    ? "loading"
    : rbacResult.userId !== user.id
      ? "loading"
      : rbacResult.error
        ? "error"
        : "ready";
  const rbac = rbacResult?.data ?? null;
  const rbacError = rbacResult?.error ?? "";

  const firstName = user.name.split(/\s+/)[0] || user.email;
  const panels = PANELS[user.role];
  const memberSince = new Date(user.createdAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <h1 className="text-2xl font-semibold tracking-tight">
          {greeting()}, {firstName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{ROLE_LABELS[user.role]}</span>{" "}
          · {user.email} · member since {memberSince}
        </p>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2">
        {panels.map((panel, index) => (
          <motion.div
            key={panel.title}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.06 * index }}
          >
            <Card className="h-full">
              <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
                    <panel.icon className="size-4" aria-hidden="true" />
                  </span>
                  <CardTitle className="text-base">{panel.title}</CardTitle>
                </div>
                <Badge variant="secondary">Coming soon</Badge>
              </CardHeader>
              <CardContent>
                <EmptyState
                  icon={panel.icon}
                  title={panel.emptyTitle}
                  description={panel.description}
                  className="border-0 p-2 text-left"
                />
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.14 }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4" aria-hidden="true" />
              What your role can do
            </CardTitle>
            <CardDescription>
              Verified live by the API for the {ROLE_LABELS[user.role]} role.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {rbacState === "loading" ? (
              <ul className="space-y-2.5" aria-busy="true">
                {[0, 1, 2].map((row) => (
                  <li key={row}>
                    <Skeleton className="h-5 w-full max-w-lg" />
                  </li>
                ))}
              </ul>
            ) : rbacState === "error" ? (
              <p className="text-sm text-muted-foreground">{rbacError}</p>
            ) : (
              <ul className="space-y-2.5">
                {rbac?.capabilities.map((capability) => (
                  <li key={capability} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{capability}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
