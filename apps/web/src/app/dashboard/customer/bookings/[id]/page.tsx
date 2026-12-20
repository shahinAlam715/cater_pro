import type { Metadata } from "next";

import { BookingDetails } from "@/components/bookings/booking-details";

export const metadata: Metadata = {
  title: "Booking Details",
  description:
    "Track your catering booking — event details, package menu, progress, and payment.",
};

export default function BookingDetailsPage() {
  return <BookingDetails />;
}
