import type { Metadata } from "next";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { PaymentFailure } from "@/components/payments/payment-failure";

/**
 * Stripe Checkout failure/cancel landing page (`cancel_url`) — reached when
 * the customer backs out of the hosted payment page. No money was taken, so
 * the only actions are heading back to their bookings or browsing again.
 *
 * The visible copy lives in the `PaymentFailure` client component (this file
 * stays a Server Component for its `metadata` export).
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
        <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 text-center sm:p-8">
          <PaymentFailure />
        </div>
      </main>

      <Footer />
    </div>
  );
}
