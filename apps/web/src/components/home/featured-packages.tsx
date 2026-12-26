"use client";

import Link from "next/link";
import { ChefHat, RotateCcw, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

import type { CateringPackage, PaginatedResponse } from "@caterpro/shared";

import { FadeIn } from "@/components/anim/fade-in";
import { Stagger, StaggerItem } from "@/components/anim/stagger";
import { EmptyState } from "@/components/ui/empty-state";
import { PackageCard, PackageCardSkeleton } from "@/components/packages/package-card";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/language-provider";

/** Featured packages shown on the home page — the API caps the list at 4. */
const FEATURED_QUERY = "/api/v1/services?featured=true&limit=4";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; packages: CateringPackage[] };

export function FeaturedPackages() {
  const { t } = useLanguage();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    api
      .get<PaginatedResponse<CateringPackage>>(FEATURED_QUERY)
      .then((result) => {
        if (!cancelled) setState({ status: "ready", packages: result.data });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const retry = () => {
    setState({ status: "loading" });
    setReloadKey((key) => key + 1);
  };

  const allPackagesButton = (
    <Link
      href="/packages"
      className="inline-block rounded-lg border border-[#509101] px-6 py-2.5 font-heading text-[14px] font-semibold leading-[1.4] text-[#509101] transition-colors hover:bg-[#509101] hover:text-white"
    >
      {t("site.home.feat.viewAll")}
    </Link>
  );

  return (
    <section id="packages" className="pb-12 pt-0">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <FadeIn>
          <h2 className="font-heading text-[26px] font-bold leading-[1.26] text-ink sm:text-[32px]">
            {t("site.home.feat.title")}
          </h2>

          {state.status === "loading" && (
            <div
              className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
              aria-busy="true"
              aria-label={t("site.home.feat.loadingAria")}
            >
              {Array.from({ length: 4 }).map((_, index) => (
                <PackageCardSkeleton key={index} />
              ))}
            </div>
          )}

          {state.status === "error" && (
            <div className="mt-5">
              <EmptyState
                icon={WifiOff}
                title={t("site.home.feat.errorTitle")}
                description={t("site.home.feat.errorDesc")}
                action={
                  <button
                    type="button"
                    onClick={retry}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#509101] px-5 py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#457f01]"
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    {t("site.home.feat.retry")}
                  </button>
                }
              />
            </div>
          )}

          {state.status === "ready" && state.packages.length === 0 && (
            <div className="mt-5">
              <EmptyState
                icon={ChefHat}
                title={t("site.home.feat.emptyTitle")}
                description={t("site.home.feat.emptyDesc")}
              />
            </div>
          )}

          {state.status === "ready" && state.packages.length > 0 && (
            <Stagger className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {state.packages.map((pkg) => (
                <StaggerItem key={pkg._id}>
                  <PackageCard pkg={pkg} />
                </StaggerItem>
              ))}
            </Stagger>
          )}

          <div className="mt-7 flex justify-center">{allPackagesButton}</div>
        </FadeIn>
      </div>
    </section>
  );
}
