import { ListChecks, LayoutGrid, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";

/**
 * Stripe Checkout failure/cancel landing page (`cancel_url`) — reached when
 * the customer backs out of the hosted payment page. No money was taken, so
 * the only actions are heading back to their bookings or browsing again.
 */
export const metadata: Metadata = {
  title: "Payment Not Completed",
  description: "Your CaterPro payment was cancelled or did not go through.",
};

export default function PaymentFailurePage() {
  return (
    <div className="flex flex-1 flex-col font-heading">
      <Navbar />

      <main className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg rounded-2xl border border-[#eaeaea] bg-white p-6 text-center sm:p-8">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#fef2f2]">
            <XCircle className="size-8 text-[#dc2626]" aria-hidden="true" />
          </span>

          <h1 className="mt-4 font-heading text-[26px] font-bold leading-[1.2] text-[#0a0a0a]">
            Payment not completed
          </h1>
          <p className="mx-auto mt-2 max-w-sm font-heading text-[15px] leading-[1.6] text-[#666666]">
            Your payment was cancelled or didn&apos;t go through, so you have not been charged.
            You can pay anytime after the Catering Manager marks the event as Completed.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/dashboard#mybookings"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#509101] px-6 py-3 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01]"
            >
              <ListChecks className="size-4" aria-hidden="true" />
              View My Bookings
            </Link>
            <Link
              href="/packages"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#eaeaea] px-6 py-3 font-heading text-[15px] font-semibold text-[#0a0a0a] transition-colors hover:bg-[#f9f9f9]"
            >
              <LayoutGrid className="size-4" aria-hidden="true" />
              Browse packages
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
