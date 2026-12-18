"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";

export function Hero() {
  const { status } = useAuth();
  const reduceMotion = useReducedMotion();

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: reduceMotion ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay, ease: [0.21, 0.47, 0.32, 0.98] as const },
  });

  return (
    <section className="relative overflow-hidden border-b bg-gradient-to-b from-background to-muted/40">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
        <div className="max-w-2xl">
          <motion.p {...rise(0)} className="mb-4 text-sm font-medium text-muted-foreground">
            Catering Service Management Platform
          </motion.p>

          <motion.h1
            {...rise(0.08)}
            className="text-4xl font-semibold tracking-tight sm:text-5xl"
          >
            Run your catering business from one place.
          </motion.h1>

          <motion.p {...rise(0.16)} className="mt-5 text-lg text-muted-foreground">
            CaterPro brings packages, booking requests, event completion, and secure payments
            together — with role-based access for admins, catering managers, and customers.
          </motion.p>

          <motion.div {...rise(0.24)} className="mt-8 flex flex-wrap gap-3">
            {status === "authenticated" ? (
              <Button asChild>
                <Link href="/dashboard">
                  Go to dashboard
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild>
                  <Link href="/register">
                    Create an account
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/login">Sign in</Link>
                </Button>
              </>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
