"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Building2, Phone, UtensilsCrossed, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import type {
  CateringPackage,
  FoodCategory,
  MenuItem,
  PackageDetailResponse,
  PackageManager,
} from "@caterpro/shared";

import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";

/**
 * Category-appropriate fallback photos for menu items without their own image
 * (all Unsplash URLs verified live). Keeps every menu card visually complete.
 */
const CATEGORY_IMAGES: Record<FoodCategory, string> = {
  Appetizer: "https://images.unsplash.com/photo-1541014741259-de529411b96a?auto=format&fit=crop&w=600&q=80",
  "Main Course": "https://images.unsplash.com/photo-1598103442097-8b74394b95c6?auto=format&fit=crop&w=600&q=80",
  Dessert: "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=600&q=80",
  Beverage: "https://images.unsplash.com/photo-1497534446932-c925b458314e?auto=format&fit=crop&w=600&q=80",
};

/** Own image when present, otherwise the category photo. */
const menuItemImage = (item: MenuItem): string => item.image || CATEGORY_IMAGES[item.category];

type DetailState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "notfound" }
  | { status: "ready"; pkg: CateringPackage; manager: PackageManager | null };

const backLinkClass =
  "inline-flex items-center gap-1.5 font-heading text-[14px] font-semibold text-[#509101] transition-colors hover:text-[#457f01]";

const sectionHeadingClass = "font-heading text-[22px] font-bold leading-[1.3] text-[#0a0a0a] sm:text-[24px]";

export function PackageDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [state, setState] = useState<DetailState>({ status: "loading" });
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    api
      .get<PackageDetailResponse>(`/api/v1/services/${id}`)
      .then((response) => {
        if (!cancelled) {
          setState({ status: "ready", pkg: response.data.package, manager: response.data.manager });
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 404) {
          setState({ status: "notfound" });
        } else {
          setState({ status: "error" });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, retryKey]);

  const backLink = (
    <Link href="/packages" className={backLinkClass}>
      <ArrowLeft className="size-4" aria-hidden="true" />
      All Catering Packages
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 lg:px-12" aria-busy="true">
        <Skeleton className="h-4 w-44 bg-[#e6e6e6]" />
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <Skeleton className="aspect-[4/3] w-full rounded-2xl bg-[#e6e6e6]" />
          <div className="space-y-4">
            <Skeleton className="h-9 w-3/4 bg-[#e6e6e6]" />
            <Skeleton className="h-4 w-full bg-[#e6e6e6]" />
            <Skeleton className="h-4 w-5/6 bg-[#e6e6e6]" />
            <Skeleton className="h-6 w-52 bg-[#e6e6e6]" />
            <Skeleton className="h-28 w-full rounded-xl bg-[#e6e6e6]" />
            <Skeleton className="h-12 w-56 rounded-lg bg-[#e6e6e6]" />
          </div>
        </div>
        <Skeleton className="mt-12 h-8 w-48 bg-[#e6e6e6]" />
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="aspect-[3/2] w-full rounded-2xl bg-[#e6e6e6]" />
          ))}
        </div>
      </div>
    );
  }

  if (state.status === "notfound") {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 lg:px-12">
        {backLink}
        <div className="mt-6">
          <EmptyState
            icon={UtensilsCrossed}
            title="Package not found"
            description="This catering package doesn't exist or is no longer available."
            action={
              <Link
                href="/packages"
                className="inline-block rounded-lg bg-[#509101] px-5 py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#457f01]"
              >
                Browse all packages
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 lg:px-12">
        {backLink}
        <div className="mt-6">
          <EmptyState
            icon={WifiOff}
            title="Couldn't load this package"
            description="The server didn't respond. Check that the API is running, then try again."
            action={
              <button
                type="button"
                onClick={() => {
                  setState({ status: "loading" });
                  setRetryKey((key) => key + 1);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#509101] px-5 py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#457f01]"
              >
                <WifiOff className="size-4" aria-hidden="true" />
                Try again
              </button>
            }
          />
        </div>
      </div>
    );
  }

  const { pkg, manager } = state;
  const businessName = manager?.businessName ?? manager?.name ?? "Catering partner";

  return (
    <div className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 lg:px-12">
      {backLink}

      {/* Overview: image + key facts + manager + booking */}
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#e6eddd]">
          {pkg.image ? (
            <Image
              src={pkg.image}
              alt={pkg.name}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          ) : (
            <span className="flex h-full items-center justify-center">
              <UtensilsCrossed className="size-12 text-[#509101]" aria-hidden="true" />
            </span>
          )}
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 font-heading text-[12px] font-semibold leading-[1.6] text-[#457f01]">
            {pkg.category}
          </span>
        </div>

        <div>
          <h1 className="font-heading text-[26px] font-bold leading-[1.2] text-[#0a0a0a] sm:text-[32px]">
            {pkg.name}
          </h1>

          <p className="mt-3 font-heading text-[15px] leading-[1.6] text-[#666666]">
            {pkg.description}
          </p>

          <p className="mt-4 font-heading text-[20px] font-semibold leading-[1.3] text-[#0a0a0a]">
            <span className="text-[#509101]">৳{pkg.pricePerPerson}</span>{" "}
            <span className="text-[14px] font-medium text-[#666666]">
              per person · min {pkg.minimumGuests} guests
            </span>
          </p>

          {/* Catering Manager / business information */}
          <div className="mt-5 rounded-xl border border-[#eaeaea] bg-[#f9f9f9] p-4">
            <div className="flex items-center gap-3">
              <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-[#e6eddd]">
                {manager?.businessImage ? (
                  <Image
                    src={manager.businessImage}
                    alt={businessName}
                    width={48}
                    height={48}
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center">
                    <Building2 className="size-5 text-[#509101]" aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-heading text-[15px] font-semibold text-[#0a0a0a]">
                  {businessName}
                </p>
                <p className="text-[13px] text-[#666666]">
                  Catering Manager
                  {manager?.address ? ` · ${manager.address}` : ""}
                </p>
              </div>
            </div>

            {manager?.businessDescription ? (
              <p className="mt-3 font-heading text-[14px] leading-[1.5] text-[#666666]">
                {manager.businessDescription}
              </p>
            ) : null}

            {manager?.phone ? (
              <p className="mt-2 flex items-center gap-2 font-heading text-[14px] font-medium text-[#5c5c5c]">
                <Phone className="size-4 text-[#509101]" aria-hidden="true" />
                {manager.phone}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() =>
              toast.info("Booking requests are coming soon.", {
                description:
                  "Online booking opens in a later release — for now, contact the caterer directly.",
              })
            }
            className="mt-5 w-full rounded-lg bg-[#509101] py-3.5 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01] sm:w-auto sm:px-10"
          >
            Book This Package
          </button>
        </div>
      </div>

      {/* Complete menu */}
      <section className="mt-12">
        <h2 className={sectionHeadingClass}>Included menu</h2>

        {pkg.menuItems.length === 0 ? (
          <p className="mt-4 font-heading text-[14px] text-[#666666]">
            No menu items are listed for this package yet.
          </p>
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pkg.menuItems.map((item, index) => (
              <article
                key={`${item.name}-${index}`}
                className="overflow-hidden rounded-2xl bg-[#f3f3f3]"
              >
                <div className="relative aspect-[3/2] w-full bg-[#e6eddd]">
                  <Image
                    src={menuItemImage(item)}
                    alt={item.name}
                    fill
                    sizes="(min-width: 1280px) 300px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>

                <div className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-heading text-[15px] font-semibold leading-[1.3] text-[#0a0a0a]">
                      {item.name}
                    </h3>
                    <span className="shrink-0 rounded-full bg-[#e6eddd] px-2.5 py-0.5 font-heading text-[12px] font-semibold leading-[1.6] text-[#457f01]">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-3 font-heading text-[13px] leading-[1.5] text-[#666666]">
                    {item.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Additional package information */}
      {pkg.additionalInformation ? (
        <section className="mt-10">
          <h2 className={sectionHeadingClass}>Additional information</h2>
          <p className="mt-4 rounded-xl border border-[#eaeaea] bg-[#f9f9f9] p-4 font-heading text-[14px] leading-[1.6] text-[#5c5c5c]">
            {pkg.additionalInformation}
          </p>
        </section>
      ) : null}
    </div>
  );
}
