"use client";

import { Briefcase, Cake, Heart, TreePine, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { FadeIn } from "@/components/anim/fade-in";
import { Stagger, StaggerItem } from "@/components/anim/stagger";
import { useLanguage } from "@/lib/i18n/language-provider";

/**
 * Popular categories on the landing page — each card deep-links into the
 * all-packages browser pre-filtered via `?category=<value>`. `value` is the
 * real category name (`PACKAGE_CATEGORIES` in shared), so the filter select
 * on `/packages` matches it exactly; the label stays the short display name
 * from the design.
 */
const CATEGORIES: ReadonlyArray<{
  labelKey: string;
  ariaKey: string;
  value: string;
  icon: LucideIcon;
}> = [
  {
    labelKey: "site.home.cat.wedding",
    ariaKey: "site.home.cat.wedding.aria",
    value: "Wedding Catering",
    icon: Heart,
  },
  {
    labelKey: "site.home.cat.corporate",
    ariaKey: "site.home.cat.corporate.aria",
    value: "Corporate Catering",
    icon: Briefcase,
  },
  {
    labelKey: "site.home.cat.birthday",
    ariaKey: "site.home.cat.birthday.aria",
    value: "Birthday Catering",
    icon: Cake,
  },
  {
    labelKey: "site.home.cat.outdoor",
    ariaKey: "site.home.cat.outdoor.aria",
    value: "Outdoor Catering",
    icon: TreePine,
  },
  {
    labelKey: "site.home.cat.family",
    ariaKey: "site.home.cat.family.aria",
    value: "Family Gathering",
    icon: Users,
  },
];

export function Categories() {
  const { t } = useLanguage();

  return (
    <section className="pb-12 pt-12">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <FadeIn>
          <h2 className="font-heading text-[26px] font-bold leading-[1.26] text-ink sm:text-[32px]">
            {t("site.home.cat.title")}
          </h2>
        </FadeIn>

        <Stagger className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map(({ labelKey, ariaKey, value, icon: Icon }) => (
            <StaggerItem key={labelKey}>
              <Link
                href={`/packages?category=${encodeURIComponent(value)}`}
                aria-label={t(ariaKey)}
                className="group block h-full rounded-xl border border-line bg-surface p-5 transition-all hover:-translate-y-0.5 hover:border-[#509101] hover:shadow-[0_10px_24px_rgba(80,145,1,0.14)] motion-reduce:hover:translate-y-0"
              >
                <div className="flex h-[60px] items-center justify-center rounded-[10px] bg-[#e6eddd] transition-colors group-hover:bg-[#dbe9cc]">
                  <Icon className="size-7 text-[#509101]" strokeWidth={2} aria-hidden="true" />
                </div>
                <p className="mt-2 text-center font-heading text-[16px] font-semibold leading-[1.4] text-ink">
                  {t(labelKey)}
                </p>
                <p className="mt-1 text-center font-heading text-[13px] font-medium text-[#509101]">
                  {t("site.home.cat.view")}
                </p>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
