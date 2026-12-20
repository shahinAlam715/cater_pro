"use client";

import type {
  Booking,
  BookingListResponse,
  CateringPackage,
  PaginatedResponse,
  PaymentRecord,
  UserListItem,
  UserProfile,
} from "@caterpro/shared";
import {
  Crown,
  Package,
  Receipt,
  TrendingUp,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "@/components/bookings/booking-status";
import {
  BarChart,
  DashboardHeader,
  DataTable,
  Section,
  StatCard,
  compactMoney,
  formatDate,
  formatDateTime,
  money,
  monthlyTotals,
  shortId,
  type Column,
} from "@/components/dashboard/dashboard-parts";
import { useDashboardNav } from "@/components/dashboard/dashboard-nav";
import { ProfileEditor } from "@/components/dashboard/profile-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type AdminData = {
  bookings: Booking[];
  users: UserListItem[];
  packages: CateringPackage[];
  payments: PaymentRecord[];
};

/** Small coloured pill for an account status. */
function StatusPill({ status }: { status: string }) {
  const active = status === "active";
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 font-heading text-[12px] font-semibold",
        active ? "bg-[#e6eddd] text-[#457f01]" : "bg-[#fee2e2] text-[#b91c1c]",
      )}
    >
      {active ? "Active" : status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

/**
 * Admin dashboard (`Admin Dashboard.pdf`): platform KPIs, monthly revenue,
 * most popular packages, and the managers / customers / packages /
 * categories / bookings / transactions tables.
 */
export function AdminDashboard({ user }: { user: UserProfile }) {
  const [data, setData] = useState<AdminData | null>(null);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const { active } = useDashboardNav();

  const load = useCallback(() => {
    let cancelled = false;

    Promise.all([
      api.get<BookingListResponse>("/api/v1/bookings"),
      api.get<{ data: UserListItem[] }>("/api/v1/users"),
      api.get<PaginatedResponse<CateringPackage>>("/api/v1/services?limit=100"),
      api.get<{ data: PaymentRecord[] }>("/api/v1/payments"),
    ])
      .then(([bookings, users, services, payments]) => {
        if (cancelled) return;
        setData({
          bookings: bookings.data,
          users: users.data,
          packages: services.data,
          payments: payments.data,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setData(null);
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => load(), [load, retryKey]);

  const bookings = data?.bookings ?? [];
  const users = data?.users ?? [];
  const packages = data?.packages ?? [];
  const payments = data?.payments ?? [];

  const customers = users.filter((entry) => entry.role === "customer");
  const managers = users.filter((entry) => entry.role === "manager");
  const revenue = payments
    .filter((payment) => payment.paymentStatus === "paid")
    .reduce((sum, payment) => sum + payment.amount, 0);
  const revenueSeries = monthlyTotals(
    payments
      .filter((payment) => payment.paymentStatus === "paid")
      .map((payment) => ({
        date: payment.paidAt ?? payment.createdAt ?? "",
        amount: payment.amount,
      })),
  );

  const countBy = (idOf: (row: Booking) => string): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const booking of bookings) {
      const key = idOf(booking);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  };

  const bookingsByPackage = countBy((booking) => booking.packageId);
  const bookingsByManager = countBy((booking) => booking.managerId);
  const bookingsByCustomer = countBy((booking) => booking.customerId);

  const packageById = new Map(packages.map((pkg) => [String(pkg._id), pkg]));
  const userById = new Map(users.map((entry) => [String(entry._id), entry]));

  /** Most booked packages, top 5 (deleted packages collapse into one bucket). */
  const popular = [...bookingsByPackage.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([packageId, count]) => ({
      packageId,
      name: packageById.get(packageId)?.name ?? "Removed package",
      count,
    }));

  const categories = new Map<string, { packages: number; priceSum: number }>();
  for (const pkg of packages) {
    const entry = categories.get(pkg.category) ?? { packages: 0, priceSum: 0 };
    entry.packages += 1;
    entry.priceSum += pkg.pricePerPerson;
    categories.set(pkg.category, entry);
  }
  const categoryRows = [...categories.entries()]
    .map(([category, entry]) => ({
      category,
      packages: entry.packages,
      average: Math.round(entry.priceSum / entry.packages),
    }))
    .sort((a, b) => b.packages - a.packages);

  /* ---------------- columns ---------------- */

  const popularColumns: Column<(typeof popular)[number]>[] = [
    {
      key: "name",
      header: "Package",
      render: (row) => <span className="font-semibold">{row.name}</span>,
    },
    {
      key: "bookings",
      header: "Bookings",
      className: "text-right",
      render: (row) => String(row.count),
    },
  ];

  const managerColumns: Column<UserListItem>[] = [
    {
      key: "name",
      header: "Name",
      render: (entry) => (
        <div>
          <p className="font-semibold">{entry.businessName || entry.name}</p>
          <p className="text-[13px] text-[#666666]">{entry.email}</p>
        </div>
      ),
    },
    {
      key: "packages",
      header: "Packages",
      className: "text-right",
      render: (entry) =>
        String(packages.filter((pkg) => pkg.managerId === String(entry._id)).length),
    },
    {
      key: "bookings",
      header: "Bookings",
      className: "text-right",
      render: (entry) => String(bookingsByManager.get(String(entry._id)) ?? 0),
    },
    {
      key: "status",
      header: "Status",
      render: (entry) => <StatusPill status={entry.status ?? "active"} />,
    },
  ];

  const customerColumns: Column<UserListItem>[] = [
    {
      key: "name",
      header: "Name",
      render: (entry) => (
        <div>
          <p className="font-semibold">{entry.name}</p>
          <p className="text-[13px] text-[#666666]">{entry.email}</p>
        </div>
      ),
    },
    {
      key: "bookings",
      header: "Bookings",
      className: "text-right",
      render: (entry) => String(bookingsByCustomer.get(String(entry._id)) ?? 0),
    },
    {
      key: "joined",
      header: "Joined",
      render: (entry) => (entry.createdAt ? formatDate(entry.createdAt) : "—"),
    },
    {
      key: "status",
      header: "Status",
      render: (entry) => <StatusPill status={entry.status ?? "active"} />,
    },
  ];

  const packageColumns: Column<CateringPackage>[] = [
    {
      key: "name",
      header: "Package",
      render: (pkg) => (
        <div>
          <p className="font-semibold">{pkg.name}</p>
          <p className="text-[13px] text-[#666666]">
            {userById.get(pkg.managerId)?.businessName ||
              userById.get(pkg.managerId)?.name ||
              "Unassigned"}
          </p>
        </div>
      ),
    },
    { key: "category", header: "Category", render: (pkg) => pkg.category },
    {
      key: "price",
      header: "Price / person",
      className: "text-right",
      render: (pkg) => <span className="font-semibold">৳{money(pkg.pricePerPerson)}</span>,
    },
    {
      key: "bookings",
      header: "Bookings",
      className: "text-right",
      render: (pkg) => String(bookingsByPackage.get(String(pkg._id)) ?? 0),
    },
    {
      key: "status",
      header: "Status",
      render: (pkg) => (
        <span
          className={cn(
            "font-heading text-[13px] font-semibold",
            pkg.isAvailable ? "text-[#457f01]" : "text-[#6b7280]",
          )}
        >
          {pkg.isAvailable ? "Available" : "Unavailable"}
        </span>
      ),
    },
  ];

  const categoryColumns: Column<(typeof categoryRows)[number]>[] = [
    { key: "category", header: "Category", render: (row) => row.category },
    {
      key: "packages",
      header: "Packages",
      className: "text-right",
      render: (row) => String(row.packages),
    },
    {
      key: "average",
      header: "Avg price",
      className: "text-right",
      render: (row) => <span className="font-semibold">৳{money(row.average)}</span>,
    },
  ];

  const bookingColumns: Column<Booking>[] = [
    {
      key: "booking",
      header: "Booking",
      render: (booking) => (
        <div>
          <p className="font-semibold">{shortId(booking._id)}</p>
          <p className="text-[13px] text-[#666666]">
            {booking.packageName ?? "Catering package"}
          </p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (booking) => booking.customerName ?? "—",
    },
    {
      key: "date",
      header: "Date",
      render: (booking) => formatDate(booking.eventDate),
    },
    {
      key: "total",
      header: "Total",
      className: "text-right",
      render: (booking) => <span className="font-semibold">৳{money(booking.totalAmount)}</span>,
    },
    {
      key: "payment",
      header: "Payment",
      render: (booking) => <PaymentStatusBadge status={booking.paymentStatus} />,
    },
    {
      key: "status",
      header: "Status",
      render: (booking) => <BookingStatusBadge status={booking.bookingStatus} />,
    },
  ];

  const transactionColumns: Column<PaymentRecord>[] = [
    {
      key: "transaction",
      header: "Transaction",
      render: (payment) => (
        <div>
          <p className="font-semibold">{payment.transactionId}</p>
          <p className="text-[13px] text-[#666666]">{shortId(payment.bookingId)}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      className: "text-right",
      render: (payment) => <span className="font-semibold">৳{money(payment.amount)}</span>,
    },
    {
      key: "method",
      header: "Method",
      render: (payment) => payment.paymentMethod,
    },
    {
      key: "date",
      header: "Date",
      render: (payment) =>
        payment.paidAt || payment.createdAt
          ? formatDateTime(payment.paidAt ?? payment.createdAt!)
          : "—",
    },
    {
      key: "status",
      header: "Status",
      render: (payment) => <PaymentStatusBadge status={payment.paymentStatus} />,
    },
  ];

  /* ---------------- render ---------------- */

  const loading = data === null && !failed;

  // Profile only needs the session user — available even while the rest
  // of the dashboard data is loading or failed.
  if (active === "profile") {
    return <ProfileEditor user={user} />;
  }

  if (failed) {
    return (
      <div className="space-y-6">
        <DashboardHeader title="Platform Overview" user={user} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed p-6">
          <p className="flex items-center gap-2 font-heading text-[14px] text-[#6b7280]">
            Couldn&apos;t load platform data.
          </p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setRetryKey((key) => key + 1);
            }}
            className="font-heading text-[13px] font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  /* ---------------- Managers ---------------- */

  if (active === "managers") {
    return (
      <Section id="managers" title="Managers" description="Catering managers on the platform.">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={managerColumns}
            rows={managers}
            rowKey={(entry) => String(entry._id)}
            minWidth={560}
            emptyIcon={Crown}
            emptyTitle="No managers yet"
            emptyDescription="Accounts promoted to Catering Manager will appear here."
          />
        )}
      </Section>
    );
  }

  if (active === "customers") {
    return (
      <Section id="customers" title="Customers" description="Registered customer accounts.">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={customerColumns}
            rows={customers}
            rowKey={(entry) => String(entry._id)}
            minWidth={560}
            emptyIcon={UsersRound}
            emptyTitle="No customers yet"
            emptyDescription="Registered customers will appear here."
          />
        )}
      </Section>
    );
  }

  if (active === "packages") {
    return (
      <Section id="packages" title="Packages" description="Every catering package on the platform.">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={packageColumns}
            rows={packages}
            rowKey={(pkg) => String(pkg._id)}
            minWidth={720}
            emptyIcon={Package}
            emptyTitle="No packages yet"
            emptyDescription="Catering packages will appear here."
          />
        )}
      </Section>
    );
  }

  if (active === "categories") {
    return (
      <Section id="categories" title="Categories" description="Packages grouped by event category.">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-10 w-full rounded-lg bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={categoryColumns}
            rows={categoryRows}
            rowKey={(row) => row.category}
            minWidth={420}
            emptyIcon={Package}
            emptyTitle="No categories yet"
            emptyDescription="Categories appear once packages are added."
          />
        )}
      </Section>
    );
  }

  if (active === "bookings") {
    return (
      <Section
        id="bookings"
        title="All bookings"
        description="Every booking request across the platform."
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={bookingColumns}
            rows={bookings}
            rowKey={(booking) => booking._id}
            minWidth={860}
            emptyIcon={Receipt}
            emptyTitle="No bookings yet"
            emptyDescription="Booking requests will appear here as customers submit them."
          />
        )}
      </Section>
    );
  }

  if (active === "transactions") {
    return (
      <Section id="transactions" title="Transactions" description="Payment records across the platform.">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={transactionColumns}
            rows={payments}
            rowKey={(payment) => payment._id}
            minWidth={720}
            emptyIcon={Wallet}
            emptyTitle="No transactions yet"
            emptyDescription="Payments for completed events will be listed here."
          />
        )}
      </Section>
    );
  }

  /* ---------------- Overview (default) ---------------- */

  return (
    <div className="space-y-6">
      <DashboardHeader title="Platform Overview" user={user} />

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {loading ? (
          [0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-24 rounded-2xl bg-[#e6e6e6]" />
          ))
        ) : (
          <>
            <StatCard label="Customers" value={String(customers.length)} icon={Users} />
            <StatCard label="Managers" value={String(managers.length)} icon={Crown} />
            <StatCard label="Bookings" value={String(bookings.length)} icon={Receipt} />
            <StatCard label="Revenue" value={`৳${compactMoney(revenue)}`} icon={Wallet} />
          </>
        )}
      </div>

      {/* Revenue chart + most popular packages */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          id="revenue"
          title="Monthly revenue"
          description="Payments received over the last six months."
        >
          {loading ? (
            <Skeleton className="h-48 w-full rounded-xl bg-[#f0f0f0]" aria-busy="true" />
          ) : payments.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center font-heading text-[14px] text-[#6b7280]">
              No payments recorded yet.
            </p>
          ) : (
            <BarChart data={revenueSeries} />
          )}
        </Section>

        <Section
          id="popular"
          title="Most popular packages"
          description="Ranked by booking count."
        >
          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((row) => (
                <Skeleton key={row} className="h-10 w-full rounded-lg bg-[#f0f0f0]" />
              ))}
            </div>
          ) : (
            <DataTable
              columns={popularColumns}
              rows={popular}
              rowKey={(row) => row.packageId}
              minWidth={280}
              emptyIcon={TrendingUp}
              emptyTitle="No bookings yet"
              emptyDescription="Package rankings appear once bookings come in."
            />
          )}
        </Section>
      </div>
    </div>
  );
}
