"use client";

import { ListChecks, LayoutGrid, XCircle } from "lucide-react";
import Link from "next/link";

import { useLanguage } from "@/lib/i18n/language-provider";

/**
 * Result panel for `/payment/failure` (the Stripe Checkout `cancel_url`
 * landing). Lives in its own client component because the page itself stays a
 * Server Component — it exports `metadata`, which Next.js only supports on
 * the server.
 */
export function PaymentFailure() {
  const { t } = useLanguage();

  return (
    <>
      <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#fef2f2]">
        <XCircle className="size-8 text-[#dc2626]" aria-hidden="true" />
      </span>

      <h1 className="mt-4 font-heading text-[26px] font-bold leading-[1.2] text-ink">
        {t("shop.pay.failure.title")}
      </h1>
      <p className="mx-auto mt-2 max-w-sm font-heading text-[15px] leading-[1.6] text-ink-2">
        {t("shop.pay.failure.desc")}
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          href="/dashboard#mybookings"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#509101] px-6 py-3 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01]"
        >
          <ListChecks className="size-4" aria-hidden="true" />
          {t("shop.pay.view-bookings")}
        </Link>
        <Link
          href="/packages"
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-line px-6 py-3 font-heading text-[15px] font-semibold text-ink transition-colors hover:bg-surface-2"
        >
          <LayoutGrid className="size-4" aria-hidden="true" />
          {t("shop.pay.browse")}
        </Link>
      </div>
    </>
  );
}
