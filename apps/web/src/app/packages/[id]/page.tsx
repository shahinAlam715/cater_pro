import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { PackageDetail } from "@/components/packages/package-detail";

export default function PackageDetailPage() {
  return (
    <div className="flex flex-1 flex-col font-heading">
      <Navbar />

      <main className="flex-1">
        <PackageDetail />
      </main>

      <Footer />
    </div>
  );
}
