"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface StaggerProps {
  children: ReactNode;
  className?: string;
  /** Seconds between each child's entrance. */
  gap?: number;
  /** Seconds before the first child starts. */
  delay?: number;
}

/**
 * Scroll-triggered staggered reveal for grids — category cards, package
 * cards, how-it-works steps rise in sequence once the container enters the
 * viewport (once only). Children are plain `StaggerItem`s.
 *
 * Respects `prefers-reduced-motion` (items only fade, no rise) — the same
 * contract as `FadeIn`.
 */
export function Stagger({ children, className, gap = 0.08, delay = 0 }: StaggerProps) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: gap, delayChildren: delay } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: reduceMotion ? 0 : 18 },
        show: { opacity: 1, y: 0 },
      }}
      transition={{ duration: 0.45, ease: [0.21, 0.47, 0.32, 0.98] as const }}
    >
      {children}
    </motion.div>
  );
}
