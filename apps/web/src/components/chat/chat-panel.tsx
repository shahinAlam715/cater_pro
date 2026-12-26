"use client";

import type { ChatMessage } from "@caterpro/shared";
import { ChefHat, TriangleAlertIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { ApiError, api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/language-provider";

/** Greeting shown before the first message (client-side only). */
function welcomeMessage(t: (key: string) => string): ChatMessage {
  return { role: "assistant", content: t("chat.welcome") };
}

const SUGGESTIONS = [
  "chat.suggest.birthday",
  "chat.suggest.price",
  "chat.suggest.booking",
  "chat.suggest.menu",
] as const;

const MAX_MESSAGE_LENGTH = 2000;

const userBubbleClass =
  "ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#509101] px-4 py-2.5 font-heading text-[14px] leading-[1.6] text-white";
const assistantBubbleClass =
  "max-w-[85%] rounded-2xl rounded-bl-sm border border-line bg-surface px-4 py-2.5 font-heading text-[14px] leading-[1.6] text-ink";

interface ChatConversationProps {
  /**
   * `page` = the full-screen `/assistant` layout; `widget` = the floating
   * bottom-right bubble (tighter spacing, flexible height inside the window).
   */
  variant: "page" | "widget";
}

/**
 * The conversation itself — message list, thinking spinner, suggestion
 * chips, error banner + Retry and the composer — shared by the `/assistant`
 * page (`ChatPanel`) and the site-wide floating widget (`ChatWidget`).
 *
 * The client keeps the conversation and posts it to `POST /api/v1/chats` on
 * every turn (the server keeps nothing). Failures surface as an inline
 * banner with a Retry that re-sends the same history — the user's message is
 * never lost.
 */
export function ChatConversation({ variant }: ChatConversationProps) {
  const { t } = useLanguage();
  const compact = variant === "widget";
  const reduceMotion = useReducedMotion();
  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage(t)]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  /** Entrance for a freshly appended row — existing rows do not re-animate. */
  const rise = {
    initial: { opacity: 0, y: reduceMotion ? 0 : 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.3, ease: [0.21, 0.47, 0.32, 0.98] as const },
  };

  // Keep the newest message in view while the conversation grows. `scrollTo`
  // on the list itself (not scrollIntoView) so the widget never scrolls the
  // underlying page.
  useEffect(() => {
    const list = bottomRef.current?.parentElement;
    list?.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  /** Posts `current` to the API and appends the assistant's reply. */
  async function post(current: ChatMessage[]): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<{ data: { message: string } }>("/api/v1/chats", {
        messages: current,
      });
      setMessages([...current, { role: "assistant", content: response.data.message }]);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : t("chat.error"));
    } finally {
      setLoading(false);
    }
  }

  /** Sends a new user message (from the input or a suggestion chip). */
  function send(text: string): void {
    const content = text.trim();
    if (!content || loading) return;
    // The opening greeting is kept in state so it travels with the history
    // we post; re-translate it here in case the language changed since.
    const history =
      messages.length === 1 && messages[0].role === "assistant"
        ? [welcomeMessage(t)]
        : messages;
    const next = [...history, { role: "user", content } satisfies ChatMessage];
    setMessages(next);
    setInput("");
    void post(next);
  }

  /** Re-sends the conversation as-is after an error (history ends with the user). */
  function retry(): void {
    if (loading || messages.length === 0) return;
    void post(messages);
  }

  return (
    <>
      {/* Messages */}
      <div
        className={
          compact
            ? "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto"
            : "flex h-[min(56vh,520px)] flex-col gap-4 overflow-y-auto px-1"
        }
        role="log"
        aria-live="polite"
        aria-busy={loading}
      >
        {messages.map((message, index) => {
          // The untouched greeting is rendered from the dictionary so a
          // language switch takes effect without touching stored history.
          const isGreeting =
            index === 0 && messages.length === 1 && message.role === "assistant";
          return (
            <motion.div
              key={`${message.role}-${index}`}
              {...rise}
              className={message.role === "user" ? "flex" : "flex gap-2.5"}
            >
              {message.role === "assistant" ? (
                <span
                  className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#e6eddd]"
                  aria-hidden="true"
                >
                  <ChefHat className="size-4 text-[#509101]" />
                </span>
              ) : null}
              <p
                className={
                  message.role === "user" ? userBubbleClass : `${assistantBubbleClass} break-words`
                }
                style={{ whiteSpace: "pre-wrap" }}
              >
                {isGreeting ? t("chat.welcome") : message.content}
              </p>
            </motion.div>
          );
        })}

        {loading ? (
          <motion.div {...rise} className="flex gap-2.5">
            <span
              className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#e6eddd]"
              aria-hidden="true"
            >
              <ChefHat className="size-4 text-[#509101]" />
            </span>
            <p
              className={`${assistantBubbleClass} flex items-center gap-2 text-ink-2`}
              aria-label={t("chat.thinkingAria")}
            >
              <Spinner className="size-4 text-[#509101]" />
              {t("chat.thinking")}
            </p>
          </motion.div>
        ) : null}

        <div ref={bottomRef} />
      </div>

      {/* Quick suggestions (only before the conversation really starts) */}
      {messages.length <= 1 && !loading ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => send(t(suggestion))}
              className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-left font-heading text-[13px] font-medium text-[#457f01] transition-colors hover:bg-surface-brand"
            >
              {t(suggestion)}
            </button>
          ))}
        </div>
      ) : null}

      {/* Error banner + retry */}
      {error ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3">
          <p className="flex items-start gap-2 font-heading text-[13px] font-medium leading-[1.5] text-[#b91c1c]">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
          <button
            type="button"
            onClick={retry}
            disabled={loading}
            className="shrink-0 rounded-lg border border-[#dc2626] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white disabled:opacity-60"
          >
            {t("chat.retry")}
          </button>
        </div>
      ) : null}

      {/* Composer */}
      <form
        className="mt-4 flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
        }}
      >
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send(input);
            }
          }}
          rows={2}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={t("chat.placeholder")}
          aria-label={t("chat.composerAria")}
          className="min-h-[52px] flex-1 resize-none rounded-xl border border-line bg-surface px-4 py-3 font-heading text-[14px] leading-[1.5] text-ink placeholder:text-ink-3 focus:border-[#509101] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex h-[52px] items-center justify-center gap-2 rounded-xl bg-[#509101] px-5 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <Spinner className="size-4" /> : null}
          {loading ? t("chat.sending") : t("chat.send")}
        </button>
      </form>

      {compact ? (
        <p className="mt-2.5 text-center font-heading text-[11px] leading-[1.5] text-ink-3">
          {t("chat.widgetDisclaimer")}
        </p>
      ) : null}
    </>
  );
}

/**
 * Full-screen chat page body for `/assistant` (header + panel + footer note).
 */
export function ChatPanel() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto w-full max-w-[880px] px-5 py-8 sm:px-8">
      {/* Header */}
      <div className="mb-6 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#e6eddd]">
          <ChefHat className="size-7 text-[#509101]" aria-hidden="true" />
        </span>
        <h1 className="mt-3 font-heading text-[26px] font-bold leading-[1.2] text-ink sm:text-[30px]">
          {t("chat.brand")}
        </h1>
        <p className="mt-1.5 font-heading text-[15px] text-ink-2">
          {t("chat.headingSub")}
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-surface-2 p-4 sm:p-5">
        <ChatConversation variant="page" />

        <p className="mt-3 text-center font-heading text-[12px] text-ink-3">
          {t("chat.footerText")}{" "}
          <Link href="/packages" className="text-[#457f01] underline-offset-2 hover:underline">
            {t("chat.footerLink")}
          </Link>
        </p>
      </div>
    </div>
  );
}
