import type { Metadata } from "next";

import { ChatPanel } from "@/components/chat/chat-panel";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";

/**
 * **CaterPro Assistant** — the public AI chatbot page.
 *
 * The heavy lifting happens in `POST /api/v1/chats` (Gemini, live package
 * data, rate limiting — all server-side). This page is just the shell:
 * navbar, the chat panel and the footer, like the other public pages.
 */
export const metadata: Metadata = {
  title: "AI Catering Assistant",
  description:
    "Chat with CaterPro Assistant — get catering package suggestions, pricing, menu ideas and booking/payment answers for your event.",
};

export default function AssistantPage() {
  return (
    <div className="flex min-h-screen flex-col font-heading">
      <Navbar />

      <main className="flex flex-1 flex-col">
        <ChatPanel />
      </main>

      <Footer />
    </div>
  );
}
