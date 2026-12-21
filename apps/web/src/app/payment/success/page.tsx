import type { Metadata } from "next";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { PaymentSuccess } from "@/components/payments/payment-success";

/**
 * Stripe Checkout success landing page (`success_url`).
 *
 * Carries `session_id` + `booking_id` on the query and confirms the payment
 * server-side via `POST /api/v1/bookings/:id/pay/verify` before showing the
 * result — the client never decides that a payment happened.
 */
export const metadata: Metadata = {
  title: "Payment Successful",
  description: "Your CaterPro booking payment was confirmed.",
};

export default function PaymentSuccessPage() {
  return (
    <div className="flex flex-1 flex-col font-heading">
      <Navbar />

      <main className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg rounded-2xl border border-[#eaeaea] bg-white p-6 sm:p-8">
          <PaymentSuccess />
        </div>
      </main>

      <Footer />
    </div>
  );
}
