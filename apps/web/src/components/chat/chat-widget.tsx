"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChefHat, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { useLanguage } from "@/lib/i18n/language-provider";
import { ChatConversation } from "./chat-panel";

/**
 * Site-wide **CaterPro Assistant** bubble — a static floating widget on the
 * bottom-right of every page (mounted once in `app/layout.tsx`).
 *
 * Closed it shows the standing greeting "How can I help you?" next to a
 * round FAB; clicking either opens a compact chat window that reuses the
 * exact same conversation component as `/assistant`. It hides itself on
 * `/assistant` so the full-screen chat never duplicates the widget.
 *
 * The window/bubble open and close with spring motion (bottom-right
 * origin), the FAB icon morphs between ChefHat and X — all disabled under
 * `prefers-reduced-motion`.
 */
export function ChatWidget() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  // Esc closes the window while it is open.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (pathname === "/assistant") return null;

  const spring = reduceMotion
    ? { duration: 0 }
    : ({ type: "spring", stiffness: 380, damping: 30 } as const);

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {/* Chat window */}
      <AnimatePresence>
        {open ? (
          <motion.div
            key="window"
            role="dialog"
            aria-label={t("chat.widget.dialogAria")}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 16 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
            transition={spring}
            style={{ transformOrigin: "bottom right" }}
            className="flex h-[min(72vh,560px)] w-[min(92vw,380px)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_16px_48px_rgba(0,0,0,0.2)]"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center gap-3 bg-[#509101] px-4 py-3">
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface/15"
                aria-hidden="true"
              >
                <ChefHat className="size-5 text-white" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-heading text-[15px] font-semibold leading-tight text-white">
                  {t("chat.brand")}
                </p>
                <p className="flex items-center gap-1.5 font-heading text-[12px] text-white/85">
                  <span className="size-1.5 rounded-full bg-[#bbf7d0]" aria-hidden="true" />
                  {t("chat.widget.status")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("chat.widget.closeAria")}
                className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-surface/15 hover:text-white"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Body — the shared conversation */}
            <div className="flex min-h-0 flex-1 flex-col bg-surface-2 p-3">
              <ChatConversation variant="widget" />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Greeting message + FAB */}
      <div className="flex items-center gap-3">
        <AnimatePresence initial={false}>
          {open ? null : (
            <motion.button
              key="greeting"
              type="button"
              onClick={() => setOpen(true)}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: 8 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={
                reduceMotion
                  ? { opacity: 0, transition: { duration: 0.15 } }
                  : { opacity: 0, scale: 0.9, y: 6, transition: { duration: 0.15 } }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 320, damping: 24, delay: 0.4 }
              }
              className="max-w-[230px] rounded-2xl rounded-br-sm border border-line bg-surface px-4 py-2.5 text-left font-heading text-[14px] font-semibold leading-snug text-ink shadow-[0_8px_24px_rgba(0,0,0,0.14)] transition-colors hover:bg-surface-brand"
            >
              {t("chat.widget.greeting")}
            </motion.button>
          )}
        </AnimatePresence>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label={
            open ? t("chat.widget.closeFullAria") : t("chat.widget.openAria")
          }
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[#509101] text-white shadow-[0_8px_24px_rgba(0,0,0,0.24)] transition-transform hover:scale-105 active:scale-95 motion-reduce:hover:scale-100"
        >
          <AnimatePresence mode="wait" initial={false}>
            {open ? (
              <motion.span
                key="close"
                initial={reduceMotion ? false : { rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { rotate: 90, opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex"
              >
                <X className="size-6" />
              </motion.span>
            ) : (
              <motion.span
                key="chat"
                initial={reduceMotion ? false : { rotate: 90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { rotate: -90, opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex"
              >
                <ChefHat className="size-6" />
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
    </div>
  );
}
