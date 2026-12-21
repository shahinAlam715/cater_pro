import { FadeIn } from "@/components/anim/fade-in";
import { Stagger, StaggerItem } from "@/components/anim/stagger";

const STEPS = [
  { step: "Step 1", title: "Explore packages" },
  { step: "Step 2", title: "Submit your requirements" },
  { step: "Step 3", title: "Confirm your booking" },
  { step: "Step 4", title: "Enjoy your event" },
] as const;

export function HowItWorks() {
  return (
    <section className="bg-[#f3f3f3] pb-12 pt-12">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <FadeIn>
          <h2 className="text-center font-heading text-[26px] font-bold leading-[1.26] text-[#0a0a0a] sm:text-[32px]">
            How CaterPro Works
          </h2>
        </FadeIn>

        <Stagger className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {STEPS.map((item) => (
            <StaggerItem key={item.step}>
              <div className="h-full rounded-xl border border-[#eaeaea] bg-white px-4 pb-6 pt-5 text-center">
                <p className="font-heading text-[16px] font-semibold leading-[1.26] text-[#509101]">
                  {item.step}
                </p>
                <p className="mt-1.5 font-heading text-[16px] font-semibold leading-[1.26] text-[#0a0a0a]">
                  {item.title}
                </p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
