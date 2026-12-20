import type { Metadata } from "next";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { PackagesBrowser } from "@/components/packages/packages-browser";

export const metadata: Metadata = {
  title: "All Catering Packages",
  description:
    "Browse every published catering package — search by name, filter by category and price, and sort by price.",
};

export default function PackagesPage() {
  return (
    <div className="flex flex-1 flex-col font-heading">
      <Navbar />

      <main className="flex-1">
        <PackagesBrowser />
      </main>

      <Footer />
    </div>
  );
}
