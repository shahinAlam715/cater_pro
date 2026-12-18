import Image from "next/image";
import Link from "next/link";

import { FadeIn } from "@/components/anim/fade-in";

const PACKAGES = [
  {
    name: "Royal Wedding Feast",
    price: "৳850",
    meta: "/ person · min 100 guests",
    image:
      "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=700&q=80",
    alt: "Festive biryani served in a copper bowl for a wedding feast",
  },
  {
    name: "Executive Lunch Box",
    price: "৳320",
    meta: "/ person · min 30 guests",
    image:
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=700&q=80",
    alt: "Healthy executive lunch bowl with grilled salmon and vegetables",
  },
  {
    name: "Birthday Pasta Party",
    price: "৳450",
    meta: "/ person · min 40 guests",
    image:
      "https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=700&q=80",
    alt: "Pasta dish prepared for a birthday party",
  },
  {
    name: "Garden Grill Outdoor",
    price: "৳600",
    meta: "/ person · min 50 guests",
    image:
      "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=700&q=80",
    alt: "Grilled meat platter for an outdoor garden event",
  },
] as const;

export function FeaturedPackages() {
  return (
    <section id="packages" className="pb-12 pt-0">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <FadeIn>
          <h2 className="font-heading text-[26px] font-bold leading-[1.26] text-[#0a0a0a] sm:text-[32px]">
            Featured Catering Packages
          </h2>

          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PACKAGES.map((pkg) => (
              <article
                key={pkg.name}
                className="overflow-hidden rounded-2xl bg-[#f3f3f3]"
              >
                <div className="relative aspect-[15/8] w-full bg-[#e6eddd]">
                  <Image
                    src={pkg.image}
                    alt={pkg.alt}
                    fill
                    sizes="(min-width: 1024px) 280px, (min-width: 640px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="px-3.5 pb-3.5 pt-3">
                  <h3 className="font-heading text-[16px] font-semibold leading-[1.26] text-[#0a0a0a]">
                    {pkg.name}
                  </h3>
                  <p className="mt-[3px] font-heading text-[14px] font-medium leading-[1.26] text-[#666666]">
                    <span className="text-[#5c5c5c]">{pkg.price}</span> {pkg.meta}
                  </p>
                  <Link
                    href="/register"
                    className="mt-[10px] block rounded-lg bg-[#509101] py-2.5 text-center font-heading text-[14px] font-semibold leading-[1.4] text-white transition-colors hover:bg-[#457f01]"
                  >
                    View Details
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
