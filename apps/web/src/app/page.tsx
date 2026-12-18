import { Categories } from "@/components/home/categories";
import { FeaturedPackages } from "@/components/home/featured-packages";
import { Hero } from "@/components/home/hero";
import { HowItWorks } from "@/components/home/how-it-works";
import { WhyChoose } from "@/components/home/why-choose";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col font-heading">
      <Navbar />

      <main className="flex-1">
        <Hero />
        <FeaturedPackages />
        <HowItWorks />
        <Categories />
        <WhyChoose />
      </main>

      <Footer />
    </div>
  );
}
