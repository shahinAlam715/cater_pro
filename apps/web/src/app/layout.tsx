import type { Metadata } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";

import { AuthProvider } from "@/components/auth/auth-provider";
import { ChatWidget } from "@/components/chat/chat-widget";
import { Toaster } from "@/components/ui/sonner";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "CaterPro — Catering Service Management",
    template: "%s | CaterPro",
  },
  description:
    "CaterPro helps catering companies manage packages, booking requests, and payments in one secure platform.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <AuthProvider>{children}</AuthProvider>
        {/* Floating CaterPro Assistant bubble — bottom-right on every page. */}
        <ChatWidget />
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
