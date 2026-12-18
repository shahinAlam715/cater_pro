"use client";

import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=1200&q=80";

export function Hero() {
  const reduceMotion = useReducedMotion();

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: reduceMotion ? 0 : 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.55, delay, ease: [0.21, 0.47, 0.32, 0.98] as const },
  });

  return (
    <section className="pb-[70px] pt-[50px]">
      <div className="mx-auto grid w-full max-w-[1280px] items-start gap-8 px-5 sm:px-8 lg:grid-cols-[570fr_581fr] lg:px-12">
        <div className="lg:mt-[18px]">
          <motion.span
            {...rise(0)}
            className="inline-block rounded-full bg-[#509101] px-[18px] py-2.5 font-heading text-[14px] font-semibold leading-[1.4] text-white"
          >
            Get 10% off your first order
          </motion.span>

          <motion.h1
            {...rise(0.08)}
            className="mt-5 font-heading text-[34px] font-bold leading-[1.11] text-[#0a0a0a] sm:text-[44px] lg:text-[52px]"
          >
            <span className="block text-[#509101]">Premium Catering</span>
            <span className="block">for every event, in one place</span>
          </motion.h1>

          <motion.p {...rise(0.16)} className="mt-3 text-[17px] leading-[1.3] text-[#525252]">
            Explore verified catering partners, pick a fixed-price package and pay only after
            the service is delivered.
          </motion.p>

          <motion.div {...rise(0.24)} className="mt-[18px] flex flex-wrap gap-1.5">
            <Link
              href="/#packages"
              className="rounded-[10px] bg-[#050505] px-[18px] py-2.5 font-heading text-[14px] font-semibold leading-[1.4] text-white transition-colors hover:bg-[#1f1f1f]"
            >
              Explore Catering Services
            </Link>
            <Link
              href="/register"
              className="rounded-[10px] border border-[#eaeaea] bg-white px-4 py-[9px] font-heading text-[14px] font-semibold leading-[1.4] text-[#050505] transition-colors hover:bg-[#f5f5f5]"
            >
              Become a Catering Partner
            </Link>
          </motion.div>
        </div>

        <motion.div
          {...rise(0.12)}
          className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl bg-[#e6eddd] lg:aspect-[1.463]"
        >
          <Image
            src={HERO_IMAGE}
            alt="Catering buffet laid out with a selection of fresh dishes"
            fill
            priority
            sizes="(min-width: 1024px) 580px, 100vw"
            className="object-cover"
          />
        </motion.div>
      </div>
    </section>
  );
}
