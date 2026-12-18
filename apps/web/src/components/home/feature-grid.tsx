"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  ClipboardList,
  CreditCard,
  Package,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

const FEATURES: Feature[] = [
  {
    icon: Package,
    title: "Package management",
    description:
      "Catering managers create and publish packages; customers always browse the live catalog.",
  },
  {
    icon: ClipboardList,
    title: "Booking workflow",
    description:
      "Customers send booking requests, managers accept or reject them, and every event is tracked to completion.",
  },
  {
    icon: CreditCard,
    title: "Backend-calculated payments",
    description:
      "Amounts are computed by the API, and payment is only possible once an event is completed.",
  },
  {
    icon: ShieldCheck,
    title: "Role-based access",
    description:
      "Admins, catering managers, and customers each see exactly what their role permits — enforced on every request.",
  },
  {
    icon: Sparkles,
    title: "AI recommendations",
    description:
      "Gemini-powered package suggestions grounded in real catalog data, not generic answers.",
  },
  {
    icon: Users,
    title: "Three perspectives",
    description:
      "A dedicated workspace for platform admins, catering managers, and customers alike.",
  },
];

export function FeatureGrid() {
  const reduceMotion = useReducedMotion();

  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <div className="mb-10 max-w-2xl">
        <h2 className="text-2xl font-semibold tracking-tight">
          Everything catering operations need
        </h2>
        <p className="mt-2 text-muted-foreground">
          Authentication and role-based access are live today. Packages, bookings, and payments
          ship in the next milestones of this build.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature, index) => (
          <motion.div
            key={feature.title}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.4, delay: (index % 3) * 0.07 }}
            className="rounded-xl border bg-card p-5 text-card-foreground shadow-xs"
          >
            <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
              <feature.icon className="size-5 text-foreground" aria-hidden="true" />
            </span>
            <h3 className="mt-4 font-medium">{feature.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{feature.description}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
