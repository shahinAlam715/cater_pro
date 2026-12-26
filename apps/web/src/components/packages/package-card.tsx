"use client";

import Image from "next/image";
import Link from "next/link";
import { UtensilsCrossed } from "lucide-react";

import type { CateringPackage } from "@caterpro/shared";

import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/lib/i18n/language-provider";

interface PackageCardProps {
  pkg: CateringPackage;
}

/**
 * Package card used by the home featured section and the All Packages grid.
 * "View Details" always links to the package's detail page.
 */
export function PackageCard({ pkg }: PackageCardProps) {
  const { t } = useLanguage();

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl bg-surface-3 motion-safe:transition-all motion-safe:duration-300 motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-[0_16px_32px_rgba(0,0,0,0.1)]">
      <div className="relative aspect-[15/8] w-full overflow-hidden bg-[#e6eddd]">
        {pkg.image ? (
          <Image
            src={pkg.image}
            alt={pkg.name}
            fill
            sizes="(min-width: 1280px) 300px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
          />
        ) : (
          <span className="flex h-full items-center justify-center">
            <UtensilsCrossed className="size-8 text-[#509101]" aria-hidden="true" />
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-3.5 pb-3.5 pt-3">
        <span className="w-fit rounded-full bg-[#e6eddd] px-2.5 py-0.5 font-heading text-[12px] font-semibold leading-[1.6] text-[#457f01]">
          {pkg.category}
        </span>

        <h3 className="mt-2 font-heading text-[16px] font-semibold leading-[1.26] text-ink">
          {pkg.name}
        </h3>

        <p className="mt-1 line-clamp-2 font-heading text-[14px] font-normal leading-[1.5] text-ink-2">
          {pkg.description}
        </p>

        <p className="mt-2 font-heading text-[14px] font-medium leading-[1.26] text-ink-2">
          <span className="text-ink-2">৳{pkg.pricePerPerson}</span> / {t("shop.pkg.person")} ·{" "}
          {t("shop.pkg.min")} {pkg.minimumGuests} {t("shop.pkg.guests")}
        </p>

        <div className="mt-auto pt-3">
          <Link
            href={`/packages/${pkg._id}`}
            className="block rounded-lg bg-[#509101] px-3 py-2.5 text-center font-heading text-[14px] font-semibold leading-[1.4] text-white transition-colors hover:bg-[#457f01]"
          >
            {t("shop.pkg.view-details")}
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Loading placeholder matching `PackageCard`'s layout. */
export function PackageCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-surface-3" aria-hidden="true">
      <Skeleton className="aspect-[15/8] w-full rounded-none bg-skeleton" />
      <div className="space-y-2.5 px-3.5 pb-3.5 pt-3">
        <Skeleton className="h-4 w-3/4 bg-skeleton" />
        <Skeleton className="h-3 w-full bg-skeleton" />
        <Skeleton className="h-3 w-2/3 bg-skeleton" />
        <Skeleton className="h-9 w-full rounded-lg bg-skeleton" />
      </div>
    </div>
  );
}
