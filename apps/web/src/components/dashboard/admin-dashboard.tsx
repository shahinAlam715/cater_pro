"use client";

import type {
  Booking,
  BookingListResponse,
  CateringPackage,
  CategoryRecord,
  PaginatedResponse,
  PaymentRecord,
  Role,
  UserListItem,
  UserProfile,
} from "@caterpro/shared";
import { adminCreateUserSchema, categorySchema, BOOKING_STATUSES, ROLES } from "@caterpro/shared";
import {
  Crown,
  Eye,
  Inbox,
  Layers,
  Package,
  Receipt,
  TrendingUp,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { BookingStatusBadge, PaymentStatusBadge } from "@/components/bookings/booking-status";
import {
  BarChart,
  DashboardHeader,
  DataTable,
  Section,
  StatCard,
  compactMoney,
  formatDate,
  money,
  monthlyTotals,
  shortId,
  type Column,
} from "@/components/dashboard/dashboard-parts";
import { useDashboardNav } from "@/components/dashboard/dashboard-nav";
import { ProfileEditor } from "@/components/dashboard/profile-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/language-provider";
import { zodFieldErrors } from "@/lib/validation";
import { cn } from "@/lib/utils";

type AdminData = {
  bookings: Booking[];
  users: UserListItem[];
  packages: CateringPackage[];
  payments: PaymentRecord[];
  categories: CategoryRecord[];
};

const inputClass =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 font-heading text-[15px] text-ink placeholder:text-ink-3 focus:border-[#509101] focus:outline-none disabled:bg-surface-2 disabled:text-ink-3";

const labelClass = "block font-heading text-[14px] font-semibold text-ink";

const errorClass = "mt-1 font-heading text-[13px] text-[#dc2626]";

const buttonPrimary =
  "inline-flex items-center gap-1.5 rounded-lg bg-[#509101] px-4 py-2 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:cursor-not-allowed disabled:opacity-60";

const buttonGhost =
  "rounded-lg border border-line bg-surface px-3 py-1.5 font-heading text-[13px] font-semibold text-ink transition-colors hover:bg-surface-hover disabled:opacity-60";

const buttonDanger =
  "rounded-lg border border-[#dc2626] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white disabled:opacity-60";

/** Small coloured pill for an account status. */
function StatusPill({ status }: { status: string }) {
  const { t } = useLanguage();
  const active = status === "active";
  const statusKey = `adm.accountStatus.${status}`;
  const statusLabel = t(statusKey);
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 font-heading text-[12px] font-semibold",
        active ? "bg-[#e6eddd] text-[#457f01]" : "bg-[#fef3c7] text-[#92400e]",
      )}
    >
      {statusLabel === statusKey ? status.charAt(0).toUpperCase() + status.slice(1) : statusLabel}
    </span>
  );
}

/**
 * Payment cell for the bookings table (`Admin All Bookings.pdf`): Paid /
 * Awaiting Payment (completed but unpaid) / Unpaid — plus the matching
 * client-side filter value.
 */
type PaymentLabel = "paid" | "awaiting" | "unpaid";

const PAYMENT_LABELS: Record<PaymentLabel, { key: string; className: string }> = {
  paid: { key: "status.paid", className: "bg-[#e6eddd] text-[#457f01]" },
  awaiting: { key: "status.awaiting", className: "bg-[#fef3c7] text-[#92400e]" },
  unpaid: { key: "status.unpaid", className: "bg-[#fef3c7] text-[#92400e]" },
};

function paymentLabelOf(booking: Booking): PaymentLabel {
  if (booking.paymentStatus === "paid") return "paid";
  if (booking.bookingStatus === "completed") return "awaiting";
  return "unpaid";
}

const METHOD_LABELS: Record<string, string> = {
  sslcommerz: "SSLCommerz",
  simulated: "adm.transactions.methodSimulated",
  stripe: "Stripe",
};

const methodLabel = (method: string): string => METHOD_LABELS[method] ?? method;

const skeletonRows = (
  <div className="space-y-3" aria-busy="true">
    {[0, 1].map((row) => (
      <Skeleton key={row} className="h-14 w-full rounded-xl bg-skeleton" />
    ))}
  </div>
);

/** Filter row above an admin table (search box + selects, per the PDFs). */
function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      {children}
    </div>
  );
}

/** Lightweight modal used by every "View" action. */
function ViewDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-heading text-[17px] font-bold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("adm.dialog.close")}
            className="rounded-lg p-1.5 text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Definition rows inside the View dialog. */
function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line py-2.5 last:border-0">
      <dt className="font-heading text-[13px] text-ink-2">{label}</dt>
      <dd className="text-right font-heading text-[14px] font-semibold text-ink">{value}</dd>
    </div>
  );
}

/**
 * Admin dashboard (the `Admin *.pdf` set): platform overview with the
 * managers table, manager/customer account management (Add manager,
 * Activate/Deactivate, Change role, View), package Hide/Remove, category
 * CRUD, filtered all-bookings, and the transactions KPIs.
 */
export function AdminDashboard({ user }: { user: UserProfile }) {
  const { t } = useLanguage();
  const [data, setData] = useState<AdminData | null>(null);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  /** Row currently being mutated (status/role/package action buttons). */
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const { active } = useDashboardNav();

  /* ---------------- view-local filters ---------------- */
  const [managerSearch, setManagerSearch] = useState("");
  const [managerStatus, setManagerStatus] = useState("all");
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerRole, setCustomerRole] = useState("all");
  const [pkgSearch, setPkgSearch] = useState("");
  const [pkgCategory, setPkgCategory] = useState("all");
  const [pkgVisibility, setPkgVisibility] = useState("all");
  const [bkSearch, setBkSearch] = useState("");
  const [bkManager, setBkManager] = useState("all");
  const [bkDate, setBkDate] = useState("");
  const [bkPayment, setBkPayment] = useState("all");
  const [bkStatus, setBkStatus] = useState("all");

  /* ---------------- dialogs & forms ---------------- */
  const [viewUser, setViewUser] = useState<UserListItem | null>(null);
  const [addManagerOpen, setAddManagerOpen] = useState(false);
  const [managerForm, setManagerForm] = useState({ name: "", email: "", password: "", role: "manager" });
  const [managerFormErrors, setManagerFormErrors] = useState<Record<string, string>>({});
  const [savingManager, setSavingManager] = useState(false);

  const emptyCategoryForm = { id: "", name: "", icon: "", description: "" };
  const [catForm, setCatForm] = useState(emptyCategoryForm);
  const [catErrors, setCatErrors] = useState<Record<string, string>>({});
  const [savingCategory, setSavingCategory] = useState(false);
  const [uploadingIcon, setUploadingIcon] = useState(false);

  const load = useCallback(() => {
    let cancelled = false;

    Promise.all([
      api.get<BookingListResponse>("/api/v1/bookings"),
      api.get<{ data: UserListItem[] }>("/api/v1/users"),
      api.get<PaginatedResponse<CateringPackage>>("/api/v1/services?limit=100"),
      api.get<{ data: PaymentRecord[] }>("/api/v1/payments"),
      api.get<{ data: CategoryRecord[] }>("/api/v1/categories"),
    ])
      .then(([bookings, users, services, payments, categories]) => {
        if (cancelled) return;
        setData({
          bookings: bookings.data,
          users: users.data,
          packages: services.data,
          payments: payments.data,
          categories: categories.data,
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

  const refresh = () => setRetryKey((key) => key + 1);

  /* ---------------- generic row mutation ---------------- */

  async function mutate(key: string, run: () => Promise<unknown>, successMessage: string) {
    setBusyKey(key);
    try {
      await run();
      toast.success(successMessage);
      refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t("adm.toast.updateFailed"));
    } finally {
      setBusyKey(null);
    }
  }

  const setUserStatus = (entry: UserListItem, status: "active" | "inactive") =>
    mutate(
      `status-${entry._id}`,
      () => api.patch(`/api/admin/users/${entry._id}/status`, { status }),
      `${entry.name} ${status === "active" ? t("adm.toast.activated") : t("adm.toast.deactivated")}`,
    );

  const setUserRole = (entry: UserListItem, role: Role) =>
    mutate(
      `role-${entry._id}`,
      () => api.patch(`/api/admin/users/${entry._id}/role`, { role }),
      `${entry.name} ${t("adm.toast.isNow")} ${t(`role.${role}`)}${t("adm.toast.sentenceEnd")}`,
    );

  /* ---------------- add manager ---------------- */

  async function handleAddManager(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = adminCreateUserSchema.safeParse(managerForm);
    if (!parsed.success) {
      const errors = zodFieldErrors(parsed.error);
      setManagerFormErrors(errors);
      const first = parsed.error.issues[0];
      toast.error(first ? `${first.path.join(".")}: ${first.message}` : t("adm.form.fixFields"));
      return;
    }
    setManagerFormErrors({});

    setSavingManager(true);
    try {
      await api.post("/api/admin/users", parsed.data);
      toast.success(
        `${parsed.data.name} ${t("adm.toast.createdAs")} ${t(`role.${parsed.data.role}`)}${t("adm.toast.createdSuffix")}`,
      );
      setManagerForm({ name: "", email: "", password: "", role: "manager" });
      setAddManagerOpen(false);
      refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t("adm.toast.accountCreateFailed"));
    } finally {
      setSavingManager(false);
    }
  }

  /* ---------------- category form ---------------- */

  async function handleCategorySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = categorySchema.safeParse({
      name: catForm.name,
      icon: catForm.icon,
      description: catForm.description,
    });
    if (!parsed.success) {
      const errors = zodFieldErrors(parsed.error);
      setCatErrors(errors);
      const first = parsed.error.issues[0];
      toast.error(first ? `${first.path.join(".")}: ${first.message}` : t("adm.form.fixFields"));
      return;
    }
    setCatErrors({});

    setSavingCategory(true);
    try {
      if (catForm.id) {
        await api.patch(`/api/v1/categories/${catForm.id}`, parsed.data);
        toast.success(t("adm.toast.categoryUpdated"));
      } else {
        await api.post("/api/v1/categories", parsed.data);
        toast.success(t("adm.toast.categoryAdded"));
      }
      setCatForm({ ...emptyCategoryForm });
      refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t("adm.toast.categorySaveFailed"));
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleCategoryDelete(entry: CategoryRecord) {
    const confirmed = window.confirm(
      `${t("adm.confirm.deleteCategoryBefore")} "${entry.name}"${t("adm.confirm.deleteCategoryAfter")}`,
    );
    if (!confirmed) return;
    await mutate(
      `cat-${entry._id}`,
      () => api.delete(`/api/v1/categories/${entry._id}`),
      `${t("adm.col.category")} "${entry.name}"${t("adm.toast.categoryDeletedAfter")}`,
    );
  }

  async function handleIconUpload(file: File) {
    setUploadingIcon(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body: form });
      const body = (await response.json().catch(() => null)) as
        | { url?: string; error?: { message?: string } }
        | null;
      if (!response.ok || !body?.url) {
        throw new Error(body?.error?.message ?? t("adm.toast.uploadFailedRetry"));
      }
      setCatForm((current) => ({ ...current, icon: body.url! }));
      toast.success(t("adm.toast.iconUploaded"));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("adm.toast.uploadFailed"));
    } finally {
      setUploadingIcon(false);
    }
  }

  /* ---------------- derived data ---------------- */

  const bookings = data?.bookings ?? [];
  const users = data?.users ?? [];
  const packages = data?.packages ?? [];
  const payments = data?.payments ?? [];
  const categories = data?.categories ?? [];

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

  /** Display name for any user id (business name first, like the PDFs). */
  const displayName = (id: string): string => {
    const entry = userById.get(String(id));
    if (!entry) return "—";
    return entry.businessName || entry.name;
  };

  /** Most booked packages, top 5 (deleted packages collapse into one bucket). */
  const popular = [...bookingsByPackage.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([packageId, count]) => ({
      packageId,
      name: packageById.get(packageId)?.name ?? t("adm.overview.removedPackage"),
      count,
    }));

  const categoriesAgg = new Map<string, { packages: number; priceSum: number }>();
  for (const pkg of packages) {
    const entry = categoriesAgg.get(pkg.category) ?? { packages: 0, priceSum: 0 };
    entry.packages += 1;
    entry.priceSum += pkg.pricePerPerson;
    categoriesAgg.set(pkg.category, entry);
  }

  /* ---------------- filter derivations ---------------- */

  const managerRows = managers.filter((entry) => {
    const needle = managerSearch.trim().toLowerCase();
    const matchesSearch =
      !needle ||
      entry.name.toLowerCase().includes(needle) ||
      entry.email.toLowerCase().includes(needle) ||
      (entry.businessName ?? "").toLowerCase().includes(needle);
    const matchesStatus = managerStatus === "all" || (entry.status ?? "active") === managerStatus;
    return matchesSearch && matchesStatus;
  });

  const customerRows = customers.filter((entry) => {
    const needle = customerSearch.trim().toLowerCase();
    const matchesSearch =
      !needle || entry.name.toLowerCase().includes(needle) || entry.email.toLowerCase().includes(needle);
    const matchesRole = customerRole === "all" || entry.role === customerRole;
    return matchesSearch && matchesRole;
  });

  const adminPackageRows = packages.filter((pkg) => {
    const needle = pkgSearch.trim().toLowerCase();
    const matchesSearch = !needle || pkg.name.toLowerCase().includes(needle);
    const matchesCategory = pkgCategory === "all" || pkg.category === pkgCategory;
    const matchesVisibility =
      pkgVisibility === "all" ||
      (pkgVisibility === "active" ? pkg.isAvailable : !pkg.isAvailable);
    return matchesSearch && matchesCategory && matchesVisibility;
  });

  const bookingRows = bookings.filter((booking) => {
    const needle = bkSearch.trim().toLowerCase();
    const matchesSearch =
      !needle ||
      (booking.customerName ?? "").toLowerCase().includes(needle) ||
      (booking.packageName ?? "").toLowerCase().includes(needle) ||
      shortId(booking._id).toLowerCase().includes(needle);
    const matchesManager = bkManager === "all" || String(booking.managerId) === bkManager;
    const matchesDate = !bkDate || booking.eventDate.slice(0, 10) === bkDate;
    const matchesPayment = bkPayment === "all" || paymentLabelOf(booking) === bkPayment;
    const matchesStatus = bkStatus === "all" || booking.bookingStatus === bkStatus;
    return matchesSearch && matchesManager && matchesDate && matchesPayment && matchesStatus;
  });

  const bookingById = new Map(bookings.map((booking) => [booking._id, booking]));
  const paidPayments = payments.filter((payment) => payment.paymentStatus === "paid");
  const pendingPayments = payments.filter((payment) => payment.paymentStatus === "pending");
  const failedPayments = payments.filter(
    (payment) => payment.paymentStatus === "failed" || payment.paymentStatus === "refunded",
  );

  /* ---------------- columns ---------------- */

  const popularColumns: Column<(typeof popular)[number]>[] = [
    {
      key: "name",
      header: t("adm.col.package"),
      render: (row) => <span className="font-semibold">{row.name}</span>,
    },
    {
      key: "bookings",
      header: t("adm.col.bookings"),
      className: "text-right",
      render: (row) => String(row.count),
    },
  ];

  /** Overview managers table (`Admin Dashboard.pdf`: Name/Packages/Bookings/Status). */
  const overviewManagerColumns: Column<UserListItem>[] = [
    {
      key: "name",
      header: t("adm.col.name"),
      render: (entry) => <span className="font-semibold">{entry.businessName || entry.name}</span>,
    },
    {
      key: "packages",
      header: t("adm.col.packages"),
      className: "text-right",
      render: (entry) =>
        String(packages.filter((pkg) => pkg.managerId === String(entry._id)).length),
    },
    {
      key: "bookings",
      header: t("adm.col.bookings"),
      className: "text-right",
      render: (entry) => String(bookingsByManager.get(String(entry._id)) ?? 0),
    },
    {
      key: "status",
      header: t("adm.col.status"),
      render: (entry) => <StatusPill status={entry.status ?? "active"} />,
    },
  ];

  /** Full managers table (`Admin Managers.pdf`: … + Actions View/Deactivate). */
  const managerColumns: Column<UserListItem>[] = [
    {
      key: "name",
      header: t("adm.col.name"),
      render: (entry) => <span className="font-semibold">{entry.businessName || entry.name}</span>,
    },
    { key: "email", header: t("adm.col.email"), render: (entry) => entry.email },
    {
      key: "packages",
      header: t("adm.col.packages"),
      className: "text-right",
      render: (entry) =>
        String(packages.filter((pkg) => pkg.managerId === String(entry._id)).length),
    },
    {
      key: "bookings",
      header: t("adm.col.bookings"),
      className: "text-right",
      render: (entry) => String(bookingsByManager.get(String(entry._id)) ?? 0),
    },
    {
      key: "status",
      header: t("adm.col.status"),
      render: (entry) => <StatusPill status={entry.status ?? "active"} />,
    },
    {
      key: "actions",
      header: t("adm.col.actions"),
      className: "text-right",
      render: (entry) => {
        const active = (entry.status ?? "active") === "active";
        const busy = busyKey === `status-${entry._id}`;
        return (
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setViewUser(entry)} className={buttonGhost}>
              <Eye className="mr-1 inline size-3.5" aria-hidden="true" />
              {t("adm.action.view")}
            </button>
            {active ? (
              <button
                type="button"
                onClick={() => void setUserStatus(entry, "inactive")}
                disabled={busy}
                className={buttonDanger}
              >
                {t("adm.action.deactivate")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void setUserStatus(entry, "active")}
                disabled={busy}
                className="rounded-lg bg-[#509101] px-3 py-1.5 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:opacity-60"
              >
                {t("adm.action.activate")}
              </button>
            )}
          </div>
        );
      },
    },
  ];

  /** Customers table (`Admin Customers.pdf`: Role/Bookings/Change role/View). */
  const customerColumns: Column<UserListItem>[] = [
    {
      key: "name",
      header: t("adm.col.name"),
      render: (entry) => <span className="font-semibold">{entry.name}</span>,
    },
    { key: "email", header: t("adm.col.email"), render: (entry) => entry.email },
    { key: "role", header: t("adm.col.role"), render: (entry) => t(`role.${entry.role}`) },
    {
      key: "bookings",
      header: t("adm.col.bookings"),
      className: "text-right",
      render: (entry) => String(bookingsByCustomer.get(String(entry._id)) ?? 0),
    },
    {
      key: "change-role",
      header: t("adm.col.changeRole"),
      render: (entry) => {
        const busy = busyKey === `role-${entry._id}`;
        const isSelf = entry._id === user.id;
        return (
          <select
            value={entry.role}
            disabled={busy || isSelf}
            aria-label={`${t("adm.customers.changeRoleAria")} ${entry.name}`}
            title={isSelf ? t("adm.customers.selfRoleLocked") : undefined}
            onChange={(event) => void setUserRole(entry, event.target.value as Role)}
            className="h-9 rounded-lg border border-line bg-surface px-2 font-heading text-[13px] text-ink focus:border-[#509101] focus:outline-none disabled:bg-surface-2 disabled:text-ink-3"
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {t(`role.${role}`)}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      key: "view",
      header: t("adm.action.view"),
      className: "text-right",
      render: (entry) => (
        <button type="button" onClick={() => setViewUser(entry)} className={buttonGhost}>
          {t("adm.action.view")}
        </button>
      ),
    },
  ];

  /** Packages table (`Admin Packages.pdf`: Visibility + View/Hide/Remove). */
  const adminPackageColumns: Column<CateringPackage>[] = [
    {
      key: "name",
      header: t("adm.col.package"),
      render: (pkg) => <span className="font-semibold">{pkg.name}</span>,
    },
    { key: "category", header: t("adm.col.category"), render: (pkg) => pkg.category },
    {
      key: "price",
      header: t("adm.col.price"),
      className: "text-right",
      render: (pkg) => <span className="font-semibold">৳{money(pkg.pricePerPerson)}</span>,
    },
    { key: "manager", header: t("adm.col.manager"), render: (pkg) => displayName(pkg.managerId) },
    {
      key: "visibility",
      header: t("adm.col.visibility"),
      render: (pkg) => (
        <span
          className={cn(
            "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 font-heading text-[12px] font-semibold",
            pkg.isAvailable ? "bg-[#e6eddd] text-[#457f01]" : "bg-[#fef3c7] text-[#92400e]",
          )}
        >
          {pkg.isAvailable ? t("adm.pkg.active") : t("adm.pkg.hidden")}
        </span>
      ),
    },
    {
      key: "actions",
      header: t("adm.col.actions"),
      className: "text-right",
      render: (pkg) => {
        const id = String(pkg._id);
        const busy = busyKey === `pkg-${id}`;
        return (
          <div className="flex items-center justify-end gap-2">
            <Link href={`/packages/${id}`} className={buttonGhost}>
              {t("adm.action.view")}
            </Link>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void mutate(
                  `pkg-${id}`,
                  () => api.patch(`/api/v1/services/${id}`, { isAvailable: !pkg.isAvailable }),
                  pkg.isAvailable
                    ? `"${pkg.name}"${t("adm.packages.hiddenToast")}`
                    : `"${pkg.name}"${t("adm.packages.visibleToast")}`,
                )
              }
              className={buttonGhost}
            >
              {pkg.isAvailable ? t("adm.action.hide") : t("adm.action.show")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const confirmed = window.confirm(
                  `${t("adm.packages.removeConfirmBefore")} "${pkg.name}"${t("adm.packages.removeConfirmAfter")}`,
                );
                if (!confirmed) return;
                void mutate(
                  `pkg-${id}`,
                  () => api.delete(`/api/v1/services/${id}`),
                  `"${pkg.name}"${t("adm.packages.removedToast")}`,
                );
              }}
              className={buttonDanger}
            >
              {t("adm.action.remove")}
            </button>
          </div>
        );
      },
    },
  ];

  /** Categories table (`Admin Categories.pdf`: Icon/Name/Description/Actions). */
  const categoryColumns: Column<CategoryRecord>[] = [
    {
      key: "icon",
      header: t("adm.col.icon"),
      render: (entry) =>
        entry.icon ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote category icon (ImgBB/Unsplash), no next/image host config for arbitrary URLs
          <img
            src={entry.icon}
            alt=""
            className="size-8 rounded-lg border border-line object-cover"
          />
        ) : (
          <span className="font-heading text-[13px] text-ink-3">{t("adm.col.icon")}</span>
        ),
    },
    {
      key: "name",
      header: t("adm.col.name"),
      render: (entry) => (
        <span className="font-semibold">
          {entry.name}
          {entry.builtIn && (
            <span className="ml-2 font-heading text-[12px] font-medium text-ink-3">
              {t("adm.categories.builtIn")}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "description",
      header: t("adm.col.description"),
      render: (entry) => entry.description || "—",
    },
    {
      key: "actions",
      header: t("adm.col.actions"),
      className: "text-right",
      render: (entry) => {
        const busy = busyKey === `cat-${entry._id}`;
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setCatErrors({});
                setCatForm({
                  id: entry._id,
                  name: entry.name,
                  icon: entry.icon ?? "",
                  description: entry.description ?? "",
                });
              }}
              className={buttonGhost}
            >
              {t("adm.action.edit")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCategoryDelete(entry)}
              className={buttonDanger}
            >
              {t("adm.action.delete")}
            </button>
          </div>
        );
      },
    },
  ];

  /** All bookings table (`Admin All Bookings.pdf` + View link). */
  const bookingColumns: Column<Booking>[] = [
    {
      key: "id",
      header: "ID",
      render: (booking) => <span className="font-semibold">{shortId(booking._id)}</span>,
    },
    {
      key: "customer",
      header: t("adm.col.customer"),
      render: (booking) => booking.customerName ?? "—",
    },
    {
      key: "package",
      header: t("adm.col.package"),
      render: (booking) => booking.packageName ?? "—",
    },
    {
      key: "manager",
      header: t("adm.col.manager"),
      render: (booking) => displayName(booking.managerId),
    },
    { key: "date", header: t("adm.col.date"), render: (booking) => formatDate(booking.eventDate) },
    {
      key: "total",
      header: t("adm.col.total"),
      className: "text-right",
      render: (booking) => <span className="font-semibold">৳{money(booking.totalAmount)}</span>,
    },
    {
      key: "payment",
      header: t("adm.col.payment"),
      render: (booking) => {
        const label = PAYMENT_LABELS[paymentLabelOf(booking)];
        return (
          <span
            className={cn(
              "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 font-heading text-[12px] font-semibold",
              label.className,
            )}
          >
            {t(label.key)}
          </span>
        );
      },
    },
    {
      key: "status",
      header: t("adm.col.status"),
      render: (booking) => <BookingStatusBadge status={booking.bookingStatus} />,
    },
    {
      key: "view",
      header: t("adm.action.view"),
      className: "text-right",
      render: (booking) => (
        <Link href={`/dashboard/customer/bookings/${booking._id}`} className={buttonGhost}>
          {t("adm.action.view")}
        </Link>
      ),
    },
  ];

  /** Transactions table (`Admin Transactions.pdf` + View link). */
  const transactionColumns: Column<PaymentRecord>[] = [
    {
      key: "transaction",
      header: t("adm.col.transaction"),
      render: (payment) => (
        <div>
          <p className="font-semibold">{payment.transactionId}</p>
          <p className="text-[13px] text-ink-2">{shortId(payment.bookingId)}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: t("adm.col.customer"),
      render: (payment) =>
        bookingById.get(payment.bookingId)?.customerName ??
        (payment.customerId ? displayName(payment.customerId) : "—"),
    },
    {
      key: "manager",
      header: t("adm.col.manager"),
      render: (payment) => (payment.managerId ? displayName(payment.managerId) : "—"),
    },
    {
      key: "amount",
      header: t("adm.col.amount"),
      className: "text-right",
      render: (payment) => <span className="font-semibold">৳{money(payment.amount)}</span>,
    },
    {
      key: "method",
      header: t("adm.col.method"),
      render: (payment) => t(methodLabel(payment.paymentMethod)),
    },
    {
      key: "status",
      header: t("adm.col.status"),
      render: (payment) => <PaymentStatusBadge status={payment.paymentStatus} />,
    },
    {
      key: "view",
      header: t("adm.action.view"),
      className: "text-right",
      render: (payment) => (
        <Link href={`/dashboard/customer/bookings/${payment.bookingId}`} className={buttonGhost}>
          {t("adm.action.view")}
        </Link>
      ),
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
        <DashboardHeader title={t("adm.overview.title")} user={user} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed p-6">
          <p className="flex items-center gap-2 font-heading text-[14px] text-ink-2">
            <WifiOff className="size-4" aria-hidden="true" />
            {t("adm.overview.failed")}
          </p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              refresh();
            }}
            className="font-heading text-[13px] font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            {t("adm.overview.tryAgain")}
          </button>
        </div>
      </div>
    );
  }

  /* ---------------- Managers ---------------- */

  if (active === "managers") {
    return (
      <div className="space-y-6">
        <Section
          id="managers"
          title={t("adm.managers.title")}
          description={t("adm.managers.desc")}
          action={
            <button
              type="button"
              onClick={() => setAddManagerOpen((open) => !open)}
              className={buttonPrimary}
            >
              <UserPlus className="size-4" aria-hidden="true" />
              {t("adm.managers.add")}
            </button>
          }
        >
          {addManagerOpen && (
            <form
              onSubmit={handleAddManager}
              noValidate
              className="mb-5 rounded-xl border border-line bg-surface-2 p-4"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="font-heading text-[15px] font-bold text-ink">
                  {t("adm.managers.add")}
                </p>
                <button
                  type="button"
                  onClick={() => setAddManagerOpen(false)}
                  aria-label={t("adm.managers.closeForm")}
                  className="rounded-lg p-1.5 text-ink-2 transition-colors hover:bg-skeleton hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="am-name" className={labelClass}>
                    {t("adm.col.name")}
                  </label>
                  <input
                    id="am-name"
                    type="text"
                    value={managerForm.name}
                    onChange={(event) => setManagerForm({ ...managerForm, name: event.target.value })}
                    placeholder={t("adm.managers.namePlaceholder")}
                    aria-invalid={managerFormErrors.name ? true : undefined}
                    className={`${inputClass} mt-2 ${managerFormErrors.name ? "border-[#dc2626]" : ""}`}
                  />
                  {managerFormErrors.name && <p className={errorClass}>{managerFormErrors.name}</p>}
                </div>
                <div>
                  <label htmlFor="am-email" className={labelClass}>
                    {t("adm.col.email")}
                  </label>
                  <input
                    id="am-email"
                    type="email"
                    value={managerForm.email}
                    onChange={(event) => setManagerForm({ ...managerForm, email: event.target.value })}
                    placeholder="anwar@mail.com"
                    aria-invalid={managerFormErrors.email ? true : undefined}
                    className={`${inputClass} mt-2 ${managerFormErrors.email ? "border-[#dc2626]" : ""}`}
                  />
                  {managerFormErrors.email && <p className={errorClass}>{managerFormErrors.email}</p>}
                </div>
                <div>
                  <label htmlFor="am-password" className={labelClass}>
                    {t("adm.field.password")}
                  </label>
                  <input
                    id="am-password"
                    type="password"
                    value={managerForm.password}
                    onChange={(event) =>
                      setManagerForm({ ...managerForm, password: event.target.value })
                    }
                    placeholder={t("adm.managers.passwordPlaceholder")}
                    aria-invalid={managerFormErrors.password ? true : undefined}
                    className={`${inputClass} mt-2 ${managerFormErrors.password ? "border-[#dc2626]" : ""}`}
                  />
                  {managerFormErrors.password && (
                    <p className={errorClass}>{managerFormErrors.password}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="am-role" className={labelClass}>
                    {t("adm.col.role")}
                  </label>
                  <select
                    id="am-role"
                    value={managerForm.role}
                    onChange={(event) => setManagerForm({ ...managerForm, role: event.target.value })}
                    className={`${inputClass} mt-2`}
                  >
                    <option value="manager">{t("role.manager")}</option>
                    <option value="customer">{t("role.customer")}</option>
                    <option value="admin">{t("role.admin")}</option>
                  </select>
                </div>
              </div>

              <button type="submit" disabled={savingManager} className={`${buttonPrimary} mt-4`}>
                {savingManager ? t("adm.managers.creating") : t("adm.managers.createAccount")}
              </button>
            </form>
          )}

          <FilterBar>
            <input
              type="search"
              value={managerSearch}
              onChange={(event) => setManagerSearch(event.target.value)}
              placeholder={t("adm.managers.search")}
              aria-label={t("adm.managers.search")}
              className={`${inputClass} sm:max-w-xs`}
            />
            <select
              value={managerStatus}
              onChange={(event) => setManagerStatus(event.target.value)}
              aria-label={t("adm.managers.statusAria")}
              className={`${inputClass} sm:max-w-[200px]`}
            >
              <option value="all">{t("adm.managers.allStatus")}</option>
              <option value="active">{t("adm.accountStatus.active")}</option>
              <option value="inactive">{t("adm.accountStatus.inactive")}</option>
              <option value="suspended">{t("adm.accountStatus.suspended")}</option>
            </select>
          </FilterBar>

          {loading ? (
            skeletonRows
          ) : (
            <DataTable
              columns={managerColumns}
              rows={managerRows}
              rowKey={(entry) => String(entry._id)}
              minWidth={860}
              emptyIcon={Crown}
              emptyTitle={t("adm.managers.emptyTitle")}
              emptyDescription={t("adm.managers.emptyDesc")}
            />
          )}
        </Section>

        {viewUser && (
          <ViewDialog title={t("adm.managers.detailsTitle")} onClose={() => setViewUser(null)}>
            <dl>
              <DetailRow label={t("adm.col.name")} value={viewUser.businessName || viewUser.name} />
              <DetailRow label={t("adm.col.email")} value={viewUser.email} />
              <DetailRow
                label={t("adm.col.status")}
                value={<StatusPill status={viewUser.status ?? "active"} />}
              />
              <DetailRow
                label={t("adm.col.packages")}
                value={String(packages.filter((pkg) => pkg.managerId === String(viewUser._id)).length)}
              />
              <DetailRow
                label={t("adm.col.bookings")}
                value={String(bookingsByManager.get(String(viewUser._id)) ?? 0)}
              />
              <DetailRow
                label={t("adm.col.joined")}
                value={viewUser.createdAt ? formatDate(viewUser.createdAt) : "—"}
              />
            </dl>
          </ViewDialog>
        )}
      </div>
    );
  }

  /* ---------------- Customers ---------------- */

  if (active === "customers") {
    return (
      <div className="space-y-6">
        <Section
          id="customers"
          title={t("adm.customers.title")}
          description={t("adm.customers.desc")}
        >
          <FilterBar>
            <input
              type="search"
              value={customerSearch}
              onChange={(event) => setCustomerSearch(event.target.value)}
              placeholder={t("adm.customers.searchPlaceholder")}
              aria-label={t("adm.customers.searchAria")}
              className={`${inputClass} sm:max-w-xs`}
            />
            <select
              value={customerRole}
              onChange={(event) => setCustomerRole(event.target.value)}
              aria-label={t("adm.customers.roleAria")}
              className={`${inputClass} sm:max-w-[200px]`}
            >
              <option value="all">{t("adm.customers.allRoles")}</option>
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {t(`role.${role}`)}
                </option>
              ))}
            </select>
          </FilterBar>

          {loading ? (
            skeletonRows
          ) : (
            <DataTable
              columns={customerColumns}
              rows={customerRows}
              rowKey={(entry) => String(entry._id)}
              minWidth={860}
              emptyIcon={UsersRound}
              emptyTitle={t("adm.customers.emptyTitle")}
              emptyDescription={t("adm.customers.emptyDesc")}
            />
          )}
        </Section>

        {viewUser && (
          <ViewDialog title={t("adm.customers.detailsTitle")} onClose={() => setViewUser(null)}>
            <dl>
              <DetailRow label={t("adm.col.name")} value={viewUser.name} />
              <DetailRow label={t("adm.col.email")} value={viewUser.email} />
              <DetailRow label={t("adm.col.role")} value={t(`role.${viewUser.role}`)} />
              <DetailRow
                label={t("adm.col.status")}
                value={<StatusPill status={viewUser.status ?? "active"} />}
              />
              <DetailRow
                label={t("adm.col.bookings")}
                value={String(bookingsByCustomer.get(String(viewUser._id)) ?? 0)}
              />
              <DetailRow
                label={t("adm.col.joined")}
                value={viewUser.createdAt ? formatDate(viewUser.createdAt) : "—"}
              />
            </dl>
          </ViewDialog>
        )}
      </div>
    );
  }

  /* ---------------- Packages ---------------- */

  if (active === "packages") {
    return (
      <Section
        id="packages"
        title={t("adm.packages.title")}
        description={t("adm.packages.desc")}
      >
        <FilterBar>
          <input
            type="search"
            value={pkgSearch}
            onChange={(event) => setPkgSearch(event.target.value)}
            placeholder={t("adm.packages.search")}
            aria-label={t("adm.packages.search")}
            className={`${inputClass} sm:max-w-xs`}
          />
          <select
            value={pkgCategory}
            onChange={(event) => setPkgCategory(event.target.value)}
            aria-label={t("adm.packages.categoryAria")}
            className={`${inputClass} sm:max-w-[220px]`}
          >
            <option value="all">{t("adm.packages.allCategories")}</option>
            {categories.map((entry) => (
              <option key={entry._id} value={entry.name}>
                {entry.name}
              </option>
            ))}
          </select>
          <select
            value={pkgVisibility}
            onChange={(event) => setPkgVisibility(event.target.value)}
            aria-label={t("adm.packages.visibilityAria")}
            className={`${inputClass} sm:max-w-[200px]`}
          >
            <option value="all">{t("adm.packages.visibilityAll")}</option>
            <option value="active">{t("adm.pkg.active")}</option>
            <option value="hidden">{t("adm.pkg.hidden")}</option>
          </select>
        </FilterBar>

        {loading ? (
          skeletonRows
        ) : (
          <DataTable
            columns={adminPackageColumns}
            rows={adminPackageRows}
            rowKey={(pkg) => String(pkg._id)}
            minWidth={900}
            emptyIcon={Package}
            emptyTitle={t("adm.packages.emptyTitle")}
            emptyDescription={t("adm.packages.emptyDesc")}
          />
        )}
      </Section>
    );
  }

  /* ---------------- Categories ---------------- */

  if (active === "categories") {
    return (
      <div className="space-y-6">
        <Section
          id="categories"
          title={t("adm.categories.title")}
          description={t("adm.categories.desc")}
          action={
            <button
              type="button"
              onClick={() => {
                setCatErrors({});
                setCatForm({ ...emptyCategoryForm });
              }}
              className={buttonPrimary}
            >
              {t("adm.categories.add")}
            </button>
          }
        >
          {loading ? (
            skeletonRows
          ) : (
            <DataTable
              columns={categoryColumns}
              rows={categories}
              rowKey={(entry) => entry._id}
              minWidth={760}
              emptyIcon={Layers}
              emptyTitle={t("adm.categories.emptyTitle")}
              emptyDescription={t("adm.categories.emptyDesc")}
            />
          )}

          <form
            onSubmit={handleCategorySubmit}
            noValidate
            className="mt-5 rounded-xl border border-line p-4 sm:p-5"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-heading text-[17px] font-bold text-ink">
                {catForm.id ? t("adm.categories.editTitle") : t("adm.categories.add")}
              </h2>
              {catForm.id && (
                <button
                  type="button"
                  onClick={() => {
                    setCatErrors({});
                    setCatForm({ ...emptyCategoryForm });
                  }}
                  className="font-heading text-[13px] font-semibold text-[#509101] underline-offset-4 hover:underline"
                >
                  {t("adm.categories.newCategory")}
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cat-name" className={labelClass}>
                  {t("adm.col.name")}
                </label>
                <input
                  id="cat-name"
                  type="text"
                  value={catForm.name}
                  onChange={(event) => setCatForm({ ...catForm, name: event.target.value })}
                  placeholder={t("adm.categories.namePlaceholder")}
                  aria-invalid={catErrors.name ? true : undefined}
                  className={`${inputClass} mt-2 ${catErrors.name ? "border-[#dc2626]" : ""}`}
                />
                {catErrors.name && <p className={errorClass}>{catErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="cat-icon" className={labelClass}>
                  {t("adm.categories.iconLabel")}
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    id="cat-icon"
                    type="text"
                    value={catForm.icon}
                    onChange={(event) => setCatForm({ ...catForm, icon: event.target.value })}
                    placeholder={t("adm.categories.iconPlaceholder")}
                    className={inputClass}
                  />
                  <label
                    className={`${buttonPrimary} shrink-0 cursor-pointer`}
                    aria-disabled={uploadingIcon}
                  >
                    {uploadingIcon ? t("adm.categories.uploading") : t("adm.categories.upload")}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      disabled={uploadingIcon}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void handleIconUpload(file);
                      }}
                    />
                  </label>
                </div>
                {catErrors.icon && <p className={errorClass}>{catErrors.icon}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="cat-description" className={labelClass}>
                  {t("adm.col.description")}
                </label>
                <input
                  id="cat-description"
                  type="text"
                  value={catForm.description}
                  onChange={(event) => setCatForm({ ...catForm, description: event.target.value })}
                  placeholder={t("adm.categories.descriptionPlaceholder")}
                  aria-invalid={catErrors.description ? true : undefined}
                  className={`${inputClass} mt-2 ${catErrors.description ? "border-[#dc2626]" : ""}`}
                />
                {catErrors.description && (
                  <p className={errorClass}>{catErrors.description}</p>
                )}
              </div>
            </div>

            <button type="submit" disabled={savingCategory} className={`${buttonPrimary} mt-4`}>
              {savingCategory ? t("adm.categories.saving") : t("adm.categories.save")}
            </button>
          </form>
        </Section>
      </div>
    );
  }

  /* ---------------- All bookings ---------------- */

  if (active === "bookings") {
    return (
      <Section
        id="bookings"
        title={t("adm.bookings.title")}
        description={t("adm.bookings.desc")}
      >
        <FilterBar>
          <input
            type="search"
            value={bkSearch}
            onChange={(event) => setBkSearch(event.target.value)}
            placeholder={t("adm.bookings.searchPlaceholder")}
            aria-label={t("adm.bookings.searchAria")}
            className={`${inputClass} sm:max-w-[200px]`}
          />
          <select
            value={bkManager}
            onChange={(event) => setBkManager(event.target.value)}
            aria-label={t("adm.bookings.managerAria")}
            className={`${inputClass} sm:max-w-[200px]`}
          >
            <option value="all">{t("adm.col.manager")}</option>
            {managers.map((entry) => (
              <option key={entry._id} value={String(entry._id)}>
                {entry.businessName || entry.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={bkDate}
            onChange={(event) => setBkDate(event.target.value)}
            aria-label={t("adm.bookings.dateAria")}
            className={`${inputClass} sm:max-w-[190px]`}
          />
          <select
            value={bkPayment}
            onChange={(event) => setBkPayment(event.target.value)}
            aria-label={t("adm.bookings.paymentAria")}
            className={`${inputClass} sm:max-w-[210px]`}
          >
            <option value="all">{t("adm.bookings.paymentAll")}</option>
            <option value="paid">{t("status.paid")}</option>
            <option value="awaiting">{t("status.awaiting")}</option>
            <option value="unpaid">{t("status.unpaid")}</option>
          </select>
          <select
            value={bkStatus}
            onChange={(event) => setBkStatus(event.target.value)}
            aria-label={t("adm.bookings.statusAria")}
            className={`${inputClass} sm:max-w-[200px]`}
          >
            <option value="all">{t("adm.bookings.statusAll")}</option>
            {BOOKING_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`status.${status}`)}
              </option>
            ))}
          </select>
        </FilterBar>

        {loading ? (
          skeletonRows
        ) : (
          <DataTable
            columns={bookingColumns}
            rows={bookingRows}
            rowKey={(booking) => booking._id}
            minWidth={1040}
            emptyIcon={Inbox}
            emptyTitle={t("adm.bookings.emptyTitle")}
            emptyDescription={t("adm.bookings.emptyDesc")}
          />
        )}
      </Section>
    );
  }

  /* ---------------- Transactions ---------------- */

  if (active === "transactions") {
    return (
      <Section
        id="transactions"
        title={t("adm.transactions.title")}
        description={t("adm.transactions.desc")}
      >
        {loading ? (
          skeletonRows
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard
                label={t("adm.transactions.totalRevenue")}
                value={`৳${compactMoney(revenue)}`}
                icon={Wallet}
              />
              <StatCard
                label={t("adm.transactions.successful")}
                value={String(paidPayments.length)}
                icon={Receipt}
              />
              <StatCard
                label={t("adm.transactions.pending")}
                value={String(pendingPayments.length)}
                icon={TrendingUp}
              />
              <StatCard
                label={t("adm.transactions.failedRefunded")}
                value={String(failedPayments.length)}
                icon={Inbox}
              />
            </div>

            <div className="mt-5">
              <DataTable
                columns={transactionColumns}
                rows={payments}
                rowKey={(payment) => payment._id}
                minWidth={940}
                emptyIcon={Wallet}
                emptyTitle={t("adm.transactions.emptyTitle")}
                emptyDescription={t("adm.transactions.emptyDesc")}
              />
            </div>
          </>
        )}
      </Section>
    );
  }

  /* ---------------- Overview (default) ---------------- */

  return (
    <div className="space-y-6">
      <DashboardHeader title={t("adm.overview.title")} user={user} />

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {loading ? (
          [0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-24 rounded-2xl bg-skeleton" />
          ))
        ) : (
          <>
            <StatCard
              label={t("adm.overview.kpiCustomers")}
              value={String(customers.length)}
              icon={Users}
            />
            <StatCard
              label={t("adm.overview.kpiManagers")}
              value={String(managers.length)}
              icon={Crown}
            />
            <StatCard
              label={t("adm.overview.kpiBookings")}
              value={String(bookings.length)}
              icon={Receipt}
            />
            <StatCard
              label={t("adm.overview.kpiRevenue")}
              value={`৳${compactMoney(revenue)}`}
              icon={Wallet}
            />
          </>
        )}
      </div>

      {/* Revenue chart + most popular packages */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          id="revenue"
          title={t("adm.overview.monthlyRevenue")}
          description={t("adm.overview.monthlyRevenueDesc")}
        >
          {loading ? (
            <Skeleton className="h-48 w-full rounded-xl bg-skeleton" aria-busy="true" />
          ) : payments.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center font-heading text-[14px] text-ink-2">
              {t("adm.overview.noPayments")}
            </p>
          ) : (
            <BarChart data={revenueSeries} />
          )}
        </Section>

        <Section
          id="popular"
          title={t("adm.overview.popular")}
          description={t("adm.overview.popularDesc")}
        >
          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((row) => (
                <Skeleton key={row} className="h-10 w-full rounded-lg bg-skeleton" />
              ))}
            </div>
          ) : (
            <DataTable
              columns={popularColumns}
              rows={popular}
              rowKey={(row) => row.packageId}
              minWidth={280}
              emptyIcon={TrendingUp}
              emptyTitle={t("adm.overview.popularEmpty")}
              emptyDescription={t("adm.overview.popularEmptyDesc")}
            />
          )}
        </Section>
      </div>

      {/* Managers overview table */}
      <Section
        id="managers-overview"
        title={t("adm.overview.managers")}
        description={t("adm.overview.managersDesc")}
      >
        {loading ? (
          skeletonRows
        ) : (
          <DataTable
            columns={overviewManagerColumns}
            rows={managers}
            rowKey={(entry) => String(entry._id)}
            minWidth={560}
            emptyIcon={Crown}
            emptyTitle={t("adm.managers.emptyTitle")}
            emptyDescription={t("adm.managers.emptyDesc")}
          />
        )}
      </Section>
    </div>
  );
}
