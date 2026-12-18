import { Briefcase, Cake, Heart, TreePine, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { FadeIn } from "@/components/anim/fade-in";

const CATEGORIES: ReadonlyArray<{ label: string; icon: LucideIcon }> = [
  { label: "Wedding", icon: Heart },
  { label: "Corporate", icon: Briefcase },
  { label: "Birthday Party", icon: Cake },
  { label: "Outdoor Event", icon: TreePine },
  { label: "Family Gathering", icon: Users },
];

export function Categories() {
  return (
    <section className="pb-12 pt-12">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <FadeIn>
          <h2 className="font-heading text-[26px] font-bold leading-[1.26] text-[#0a0a0a] sm:text-[32px]">
            Popular Catering Categories
          </h2>

          <div className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORIES.map(({ label, icon: Icon }) => (
              <div
                key={label}
                className="rounded-xl border border-[#eaeaea] bg-white p-5"
              >
                <div className="flex h-[60px] items-center justify-center rounded-[10px] bg-[#e6eddd]">
                  <Icon className="size-7 text-[#509101]" strokeWidth={2} aria-hidden="true" />
                </div>
                <p className="mt-2 text-center font-heading text-[16px] font-semibold leading-[1.4] text-[#0a0a0a]">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
