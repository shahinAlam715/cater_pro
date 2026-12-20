"use client";

import { createContext, useContext } from "react";

/**
 * Which sidebar view the dashboard home is showing (`overview`, `profile`,
 * `mybookings`, …) — provided by `app/dashboard/layout.tsx`.
 *
 * The sidebar acts like tabs: clicking a nav item swaps the right-hand
 * panel instead of scrolling one long page.
 */
export interface DashboardNavValue {
  /** Active view id (the `#hash` of the nav item). */
  active: string;
  setActive: (view: string) => void;
}

export const DashboardNavContext = createContext<DashboardNavValue | null>(null);

/** Sidebar view state — must be used under the dashboard layout. */
export function useDashboardNav(): DashboardNavValue {
  const value = useContext(DashboardNavContext);
  if (!value) {
    throw new Error("useDashboardNav must be used inside the dashboard layout");
  }
  return value;
}
