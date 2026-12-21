"use client";

import { PackageOpen, RotateCcw, Search, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

import {
  PACKAGE_CATEGORIES,
  type CateringPackage,
  type CategoryRecord,
  type PackageSort,
  type PaginatedResponse,
} from "@caterpro/shared";

import { EmptyState } from "@/components/ui/empty-state";
import { PackageCard, PackageCardSkeleton } from "@/components/packages/package-card";
import { Stagger, StaggerItem } from "@/components/anim/stagger";
import { api } from "@/lib/api";

/** Cards per page — 2 rows of 4 on desktop, matching the design mockup. */
const PAGE_SIZE = 8;

/** Preset price ranges mapped to the API's minPrice/maxPrice. */
const PRICE_RANGES: Record<string, { label: string; min?: number; max?: number }> = {
  "": { label: "Price range" },
  "under-500": { label: "Under ৳500", max: 499 },
  "500-999": { label: "৳500 – ৳999", min: 500, max: 999 },
  "1000-1999": { label: "৳1000 – ৳1999", min: 1000, max: 1999 },
  "2000-plus": { label: "৳2000+", min: 2000 },
};

type BrowserState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; result: PaginatedResponse<CateringPackage> };

const selectClass =
  "h-11 cursor-pointer rounded-lg border border-[#eaeaea] bg-white px-3 font-heading text-[14px] font-medium text-[#050505] transition-colors focus:border-[#509101] focus:outline-none";

export function PackagesBrowser() {
  // Search box value vs. the debounced value that actually hits the API.
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [range, setRange] = useState("");
  const [sort, setSort] = useState<PackageSort>("price_asc");
  const [page, setPage] = useState(1);
  const [retryKey, setRetryKey] = useState(0);
  // False until the landing `?category=` param has been read from the URL —
  // keeps the first (unfiltered) fetch from ever firing.
  const [paramsRead, setParamsRead] = useState(false);
  const [state, setState] = useState<BrowserState>({ status: "loading" });
  // Category options (built-in + admin-added) — falls back to the static
  // list if the public categories endpoint is unreachable.
  const [catOptions, setCatOptions] = useState<string[]>([...PACKAGE_CATEGORIES]);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ data: CategoryRecord[] }>("/api/v1/categories")
      .then((result) => {
        if (!cancelled && result.data.length > 0) {
          setCatOptions(result.data.map((entry) => entry.name));
        }
      })
      .catch(() => {
        /* keep the built-in fallback */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isPristine =
    search === "" && category === "" && range === "" && sort === "price_asc" && page === 1;

  // Debounce the search box (300 ms) before it hits the API.
  useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return;

    const timer = setTimeout(() => {
      setState({ status: "loading" });
      setSearch(next);
      setPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, search]);

  // Landing filter: the home page's "Popular Catering Categories" cards link
  // to /packages?category=… — read it from the URL once, after hydration
  // (window only exists client-side; deferred into a microtask because
  // react-hooks/set-state-in-effect forbids synchronous setState in an
  // effect body — same reason payment-success defers its updates).
  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("category");
    queueMicrotask(() => {
      if (initial) setCategory(initial);
      setParamsRead(true);
    });
  }, []);

  // Fetch whenever the query changes (waits for the landing params above).
  useEffect(() => {
    if (!paramsRead) return;
    let cancelled = false;

    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (category) params.set("category", category);
    const bounds = PRICE_RANGES[range];
    if (bounds.min !== undefined) params.set("minPrice", String(bounds.min));
    if (bounds.max !== undefined) params.set("maxPrice", String(bounds.max));
    params.set("sort", sort);
    params.set("page", String(page));
    params.set("limit", String(PAGE_SIZE));

    api
      .get<PaginatedResponse<CateringPackage>>(`/api/v1/services?${params.toString()}`)
      .then((result) => {
        if (!cancelled) setState({ status: "ready", result });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [paramsRead, search, category, range, sort, page, retryKey]);

  /** Reset every filter back to defaults (the "clear filters" requirement). */
  const clearFilters = () => {
    setState({ status: "loading" });
    setSearchInput("");
    setSearch("");
    setCategory("");
    setRange("");
    setSort("price_asc");
    setPage(1);
    setRetryKey((key) => key + 1); // guarantees a refetch even if nothing changed
  };

  const goToPage = (nextPage: number) => {
    if (nextPage === page) return;
    setState({ status: "loading" });
    setPage(nextPage);
  };

  const result = state.status === "ready" ? state.result : null;
  const total = result?.total ?? 0;

  return (
    <div className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 lg:px-12">
      <h1 className="font-heading text-[26px] font-bold leading-[1.26] text-[#0a0a0a] sm:text-[32px]">
        All Catering Packages
      </h1>

      {/* Search · category · price · sort · clear */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:min-w-[240px] sm:flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#999999]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by package name"
            aria-label="Search by package name"
            className="h-11 w-full rounded-lg border border-[#eaeaea] bg-white pl-9 pr-3 font-heading text-[14px] text-[#050505] placeholder:text-[#999999] focus:border-[#509101] focus:outline-none"
          />
        </div>

        <select
          value={category}
          onChange={(event) => {
            setState({ status: "loading" });
            setCategory(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by catering category"
          className={`${selectClass} w-full sm:w-auto`}
        >
          <option value="">All categories</option>
          {catOptions.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select
          value={range}
          onChange={(event) => {
            setState({ status: "loading" });
            setRange(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by price range"
          className={`${selectClass} w-full sm:w-auto`}
        >
          {Object.entries(PRICE_RANGES).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(event) => {
            setState({ status: "loading" });
            setSort(event.target.value as PackageSort);
            setPage(1);
          }}
          aria-label="Sort packages by price"
          className={`${selectClass} w-full sm:w-auto`}
        >
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>

        <button
          type="button"
          onClick={clearFilters}
          disabled={isPristine && state.status !== "error"}
          className="h-11 w-full rounded-lg border border-[#eaeaea] bg-white px-4 font-heading text-[14px] font-semibold text-[#050505] transition-colors hover:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
        >
          Clear filters
        </button>
      </div>

      {/* Total number of packages matching the current filters */}
      <p
        className="mt-4 min-h-5 font-heading text-[14px] font-medium text-[#666666]"
        aria-live="polite"
      >
        {state.status === "ready"
          ? `${total} ${total === 1 ? "package" : "packages"} available`
          : state.status === "loading"
            ? "Loading packages…"
            : ""}
      </p>

      {state.status === "loading" && (
        <div
          className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          aria-busy="true"
          aria-label="Loading packages"
        >
          {Array.from({ length: PAGE_SIZE }).map((_, index) => (
            <PackageCardSkeleton key={index} />
          ))}
        </div>
      )}

      {state.status === "error" && (
        <div className="mt-3">
          <EmptyState
            icon={WifiOff}
            title="Couldn't load packages"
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
                <RotateCcw className="size-4" aria-hidden="true" />
                Try again
              </button>
            }
          />
        </div>
      )}

      {state.status === "ready" && total === 0 && (
        <div className="mt-3">
          <EmptyState
            icon={PackageOpen}
            title={isPristine ? "No packages yet" : "No packages match your filters"}
            description={
              isPristine
                ? "Catering packages will appear here as soon as managers publish them."
                : "Try a different search, price range, or category."
            }
            action={
              isPristine ? undefined : (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#509101] px-5 py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#457f01]"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Clear filters
                </button>
              )
            }
          />
        </div>
      )}

      {state.status === "ready" && total > 0 && (
        <>
          <Stagger className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {result?.data.map((pkg) => (
              <StaggerItem key={pkg._id}>
                <PackageCard pkg={pkg} />
              </StaggerItem>
            ))}
          </Stagger>

          {result && result.totalPages > 1 && (
            <nav
              className="mt-8 flex flex-wrap items-center justify-center gap-2"
              aria-label="Pagination"
            >
              <button
                type="button"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
                className="rounded-lg border border-[#eaeaea] bg-white px-4 py-2 font-heading text-[14px] font-semibold text-[#050505] transition-colors hover:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Prev
              </button>

              {Array.from({ length: result.totalPages }, (_, index) => index + 1).map((number) => (
                <button
                  key={number}
                  type="button"
                  onClick={() => goToPage(number)}
                  aria-current={number === page ? "page" : undefined}
                  className={
                    number === page
                      ? "size-10 rounded-lg bg-[#509101] font-heading text-[14px] font-semibold text-white"
                      : "size-10 rounded-lg border border-[#eaeaea] bg-white font-heading text-[14px] font-semibold text-[#050505] transition-colors hover:bg-[#f5f5f5]"
                  }
                >
                  {number}
                </button>
              ))}

              <button
                type="button"
                onClick={() => goToPage(page + 1)}
                disabled={page >= result.totalPages}
                className="rounded-lg border border-[#eaeaea] bg-white px-4 py-2 font-heading text-[14px] font-semibold text-[#050505] transition-colors hover:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
