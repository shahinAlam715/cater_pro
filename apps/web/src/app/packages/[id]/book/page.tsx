import type { Metadata } from "next";

import { BookingForm } from "@/components/bookings/booking-form";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";

export const metadata: Metadata = {
  title: "Book a Package",
  description:
    "Submit a booking request — event details, guest count, and the full price summary. No advance payment.",
};

export default function BookPackagePage() {
  return (
    <div className="flex flex-1 flex-col font-heading">
      <Navbar />

      <main className="flex-1">
        <BookingForm />
      </main>

      <Footer />
    </div>
  );
}
