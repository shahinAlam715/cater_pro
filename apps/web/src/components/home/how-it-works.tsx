"use client";

import { FadeIn } from "@/components/anim/fade-in";
import { Stagger, StaggerItem } from "@/components/anim/stagger";
import { useLanguage } from "@/lib/i18n/language-provider";

const STEPS = [
  { n: 1, titleKey: "site.home.how.step1" },
  { n: 2, titleKey: "site.home.how.step2" },
  { n: 3, titleKey: "site.home.how.step3" },
  { n: 4, titleKey: "site.home.how.step4" },
] as const;

export function HowItWorks() {
  const { t } = useLanguage();

  return (
    <section className="bg-surface-3 pb-12 pt-12">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <FadeIn>
          <h2 className="text-center font-heading text-[26px] font-bold leading-[1.26] text-ink sm:text-[32px]">
            {t("site.home.how.title")}
          </h2>
        </FadeIn>

        <Stagger className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {STEPS.map((item) => (
            <StaggerItem key={item.n}>
              <div className="h-full rounded-xl border border-line bg-surface px-4 pb-6 pt-5 text-center">
                <p className="font-heading text-[16px] font-semibold leading-[1.26] text-[#509101]">
                  {t("site.home.how.step")} {item.n}
                </p>
                <p className="mt-1.5 font-heading text-[16px] font-semibold leading-[1.26] text-ink">
                  {t(item.titleKey)}
                </p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
