"use client";

import Image from "next/image";

import { FadeIn } from "@/components/anim/fade-in";
import { useLanguage } from "@/lib/i18n/language-provider";

const RIDER_IMAGE =
  "https://images.unsplash.com/photo-1526367790999-0150786686a2?auto=format&fit=crop&w=1200&q=80";

export function WhyChoose() {
  const { t } = useLanguage();

  return (
    <section id="why-choose" className="py-12">
      <div className="mx-auto grid w-full max-w-[1280px] items-start gap-8 px-5 sm:px-8 lg:grid-cols-[570fr_581fr] lg:px-12">
        <FadeIn className="lg:pt-6">
          <p className="font-heading text-[20px] font-semibold leading-[1.26] text-[#509101]">
            {t("site.home.why.eyebrow")}
          </p>
          <h2 className="mt-3 font-heading text-[32px] font-bold leading-[1.26] text-ink sm:text-[36px] lg:text-[40px]">
            {t("site.home.why.title")}
          </h2>
          <p className="mt-4 text-[16px] font-medium leading-[1.25] text-ink-2">
            {t("site.home.why.points")}
          </p>
        </FadeIn>

        <FadeIn
          delay={0.1}
          className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#e6eddd] lg:aspect-[9/4]"
        >
          <Image
            src={RIDER_IMAGE}
            alt={t("site.home.why.imageAlt")}
            fill
            sizes="(min-width: 1024px) 580px, 100vw"
            className="object-cover"
          />
        </FadeIn>
      </div>
    </section>
  );
}
