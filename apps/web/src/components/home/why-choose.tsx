import Image from "next/image";

import { FadeIn } from "@/components/anim/fade-in";

const RIDER_IMAGE =
  "https://images.unsplash.com/photo-1526367790999-0150786686a2?auto=format&fit=crop&w=1200&q=80";

export function WhyChoose() {
  return (
    <section id="why-choose" className="bg-[#050505] py-12">
      <div className="mx-auto grid w-full max-w-[1280px] items-start gap-8 px-5 sm:px-8 lg:grid-cols-[570fr_581fr] lg:px-12">
        <FadeIn className="lg:pt-6">
          <p className="font-heading text-[20px] font-semibold leading-[1.26] text-[#509101]">
            Why choose CaterPro?
          </p>
          <h2 className="mt-3 font-heading text-[32px] font-bold leading-[1.26] text-white sm:text-[36px] lg:text-[40px]">
            The catering with the royal touch
          </h2>
          <p className="mt-4 text-[16px] font-medium leading-[1.25] text-[#d4d4d4]">
            Verified partners · Flexible packages · Transparent pricing · Easy booking ·
            Secure payments
          </p>
        </FadeIn>

        <FadeIn
          delay={0.1}
          className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#e6eddd] lg:aspect-[9/4]"
        >
          <Image
            src={RIDER_IMAGE}
            alt="Delivery rider transporting a CaterPro food order"
            fill
            sizes="(min-width: 1024px) 580px, 100vw"
            className="object-cover"
          />
        </FadeIn>
      </div>
    </section>
  );
}
