"use client";

import { ChefHat, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { ChatConversation } from "./chat-panel";

/**
 * Site-wide **CaterPro Assistant** bubble — a static floating widget on the
 * bottom-right of every page (mounted once in `app/layout.tsx`).
 *
 * Closed it shows the standing greeting "How can I help you?" next to a
 * round FAB; clicking either opens a compact chat window that reuses the
 * exact same conversation component as `/assistant`. It hides itself on
 * `/assistant` so the full-screen chat never duplicates the widget.
 */
export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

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

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {/* Chat window */}
      {open ? (
        <div
          role="dialog"
          aria-label="CaterPro Assistant chat"
          className="flex h-[min(72vh,560px)] w-[min(92vw,380px)] flex-col overflow-hidden rounded-2xl border border-[#eaeaea] bg-white shadow-[0_16px_48px_rgba(0,0,0,0.2)]"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center gap-3 bg-[#509101] px-4 py-3">
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15"
              aria-hidden="true"
            >
              <ChefHat className="size-5 text-white" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-heading text-[15px] font-semibold leading-tight text-white">
                CaterPro Assistant
              </p>
              <p className="flex items-center gap-1.5 font-heading text-[12px] text-white/85">
                <span className="size-1.5 rounded-full bg-[#bbf7d0]" aria-hidden="true" />
                Online · replies from live package data
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Body — the shared conversation */}
          <div className="flex min-h-0 flex-1 flex-col bg-[#f9f9f9] p-3">
            <ChatConversation variant="widget" />
          </div>
        </div>
      ) : null}

      {/* Greeting message + FAB */}
      <div className="flex items-center gap-3">
        {open ? null : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="max-w-[230px] rounded-2xl rounded-br-sm border border-[#eaeaea] bg-white px-4 py-2.5 text-left font-heading text-[14px] font-semibold leading-snug text-[#0a0a0a] shadow-[0_8px_24px_rgba(0,0,0,0.14)] transition-colors hover:bg-[#f4f8ee]"
          >
            How can I help you?
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label={open ? "Close CaterPro Assistant" : "Open CaterPro Assistant"}
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[#509101] text-white shadow-[0_8px_24px_rgba(0,0,0,0.24)] transition-transform hover:scale-105 active:scale-95"
        >
          {open ? <X className="size-6" /> : <ChefHat className="size-6" />}
        </button>
      </div>
    </div>
  );
}
