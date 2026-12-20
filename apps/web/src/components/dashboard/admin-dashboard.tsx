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
import {
  adminCreateUserSchema,
  categorySchema,
  BOOKING_STATUSES,
  ROLES,
  ROLE_LABELS,
} from "@caterpro/shared";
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

import {
  BookingStatusBadge,
  BOOKING_STATUS_LABELS,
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
  money,
  monthlyTotals,
  shortId,
  type Column,
} from "@/components/dashboard/dashboard-parts";
import { useDashboardNav } from "@/components/dashboard/dashboard-nav";
import { ProfileEditor } from "@/components/dashboard/profile-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";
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
  "h-11 w-full rounded-lg border border-[#eaeaea] bg-white px-3 font-heading text-[15px] text-[#050505] placeholder:text-[#999999] focus:border-[#509101] focus:outline-none disabled:bg-[#f9f9f9] disabled:text-[#999999]";

const labelClass = "block font-heading text-[14px] font-semibold text-[#0a0a0a]";

const errorClass = "mt-1 font-heading text-[13px] text-[#dc2626]";

const buttonPrimary =
  "inline-flex items-center gap-1.5 rounded-lg bg-[#509101] px-4 py-2 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:cursor-not-allowed disabled:opacity-60";

const buttonGhost =
  "rounded-lg border border-[#e5e7eb] bg-white px-3 py-1.5 font-heading text-[13px] font-semibold text-[#0a0a0a] transition-colors hover:bg-[#f3f4f6] disabled:opacity-60";

const buttonDanger =
  "rounded-lg border border-[#dc2626] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white disabled:opacity-60";

/** Small coloured pill for an account status. */
function StatusPill({ status }: { status: string }) {
  const active = status === "active";
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 font-heading text-[12px] font-semibold",
        active ? "bg-[#e6eddd] text-[#457f01]" : "bg-[#fef3c7] text-[#92400e]",
      )}
    >
      {active ? "Active" : status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

/**
 * Payment cell for the bookings table (`Admin All Bookings.pdf`): Paid /
 * Awaiting Payment (completed but unpaid) / Unpaid — plus the matching
 * client-side filter value.
 */
type PaymentLabel = "paid" | "awaiting" | "unpaid";

const PAYMENT_LABELS: Record<PaymentLabel, { text: string; className: string }> = {
  paid: { text: "Paid", className: "bg-[#e6eddd] text-[#457f01]" },
  awaiting: { text: "Awaiting Payment", className: "bg-[#fef3c7] text-[#92400e]" },
  unpaid: { text: "Unpaid", className: "bg-[#fef3c7] text-[#92400e]" },
};

function paymentLabelOf(booking: Booking): PaymentLabel {
  if (booking.paymentStatus === "paid") return "paid";
  if (booking.bookingStatus === "completed") return "awaiting";
  return "unpaid";
}

const METHOD_LABELS: Record<string, string> = {
  sslcommerz: "SSLCommerz",
  simulated: "Simulated",
  stripe: "Stripe",
};

const methodLabel = (method: string): string => METHOD_LABELS[method] ?? method;

const skeletonRows = (
  <div className="space-y-3" aria-busy="true">
    {[0, 1].map((row) => (
      <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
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
        className="w-full max-w-md rounded-2xl border border-[#eaeaea] bg-white p-5 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-heading text-[17px] font-bold text-[#0a0a0a]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[#666666] transition-colors hover:bg-[#f3f4f6] hover:text-[#0a0a0a]"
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
    <div className="flex items-start justify-between gap-3 border-b border-[#f0f0f0] py-2.5 last:border-0">
      <dt className="font-heading text-[13px] text-[#666666]">{label}</dt>
      <dd className="text-right font-heading text-[14px] font-semibold text-[#0a0a0a]">{value}</dd>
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
      toast.error(error instanceof ApiError ? error.message : "The update failed. Please try again.");
    } finally {
      setBusyKey(null);
    }
  }

  const setUserStatus = (entry: UserListItem, status: "active" | "inactive") =>
    mutate(
      `status-${entry._id}`,
      () => api.patch(`/api/admin/users/${entry._id}/status`, { status }),
      `${entry.name} ${status === "active" ? "activated" : "deactivated"}.`,
    );

  const setUserRole = (entry: UserListItem, role: Role) =>
    mutate(
      `role-${entry._id}`,
      () => api.patch(`/api/admin/users/${entry._id}/role`, { role }),
      `${entry.name} is now ${role === "manager" ? "a Catering Manager" : `a ${role}`}.`,
    );

  /* ---------------- add manager ---------------- */

  async function handleAddManager(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = adminCreateUserSchema.safeParse(managerForm);
    if (!parsed.success) {
      const errors = zodFieldErrors(parsed.error);
      setManagerFormErrors(errors);
      const first = parsed.error.issues[0];
      toast.error(first ? `${first.path.join(".")}: ${first.message}` : "Please fix the highlighted fields.");
      return;
    }
    setManagerFormErrors({});

    setSavingManager(true);
    try {
      await api.post("/api/admin/users", parsed.data);
      toast.success(`${parsed.data.name} created as ${parsed.data.role}.`);
      setManagerForm({ name: "", email: "", password: "", role: "manager" });
      setAddManagerOpen(false);
      refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not create the account.");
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
      toast.error(first ? `${first.path.join(".")}: ${first.message}` : "Please fix the highlighted fields.");
      return;
    }
    setCatErrors({});

    setSavingCategory(true);
    try {
      if (catForm.id) {
        await api.patch(`/api/v1/categories/${catForm.id}`, parsed.data);
        toast.success("Category updated.");
      } else {
        await api.post("/api/v1/categories", parsed.data);
        toast.success("Category added.");
      }
      setCatForm({ ...emptyCategoryForm });
      refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not save the category.");
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleCategoryDelete(entry: CategoryRecord) {
    if (!window.confirm(`Delete category "${entry.name}"?`)) return;
    await mutate(
      `cat-${entry._id}`,
      () => api.delete(`/api/v1/categories/${entry._id}`),
      `Category "${entry.name}" deleted.`,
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
        throw new Error(body?.error?.message ?? "The upload failed. Please try again.");
      }
      setCatForm((current) => ({ ...current, icon: body.url! }));
      toast.success("Icon uploaded.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "The upload failed.");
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
      name: packageById.get(packageId)?.name ?? "Removed package",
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

  /** Overview managers table (`Admin Dashboard.pdf`: Name/Packages/Bookings/Status). */
  const overviewManagerColumns: Column<UserListItem>[] = [
    {
      key: "name",
      header: "Name",
      render: (entry) => <span className="font-semibold">{entry.businessName || entry.name}</span>,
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

  /** Full managers table (`Admin Managers.pdf`: … + Actions View/Deactivate). */
  const managerColumns: Column<UserListItem>[] = [
    {
      key: "name",
      header: "Name",
      render: (entry) => <span className="font-semibold">{entry.businessName || entry.name}</span>,
    },
    { key: "email", header: "Email", render: (entry) => entry.email },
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
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (entry) => {
        const active = (entry.status ?? "active") === "active";
        const busy = busyKey === `status-${entry._id}`;
        return (
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setViewUser(entry)} className={buttonGhost}>
              <Eye className="mr-1 inline size-3.5" aria-hidden="true" />
              View
            </button>
            {active ? (
              <button
                type="button"
                onClick={() => void setUserStatus(entry, "inactive")}
                disabled={busy}
                className={buttonDanger}
              >
                Deactivate
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void setUserStatus(entry, "active")}
                disabled={busy}
                className="rounded-lg bg-[#509101] px-3 py-1.5 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:opacity-60"
              >
                Activate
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
      header: "Name",
      render: (entry) => <span className="font-semibold">{entry.name}</span>,
    },
    { key: "email", header: "Email", render: (entry) => entry.email },
    { key: "role", header: "Role", render: (entry) => ROLE_LABELS[entry.role] },
    {
      key: "bookings",
      header: "Bookings",
      className: "text-right",
      render: (entry) => String(bookingsByCustomer.get(String(entry._id)) ?? 0),
    },
    {
      key: "change-role",
      header: "Change role",
      render: (entry) => {
        const busy = busyKey === `role-${entry._id}`;
        const isSelf = entry._id === user.id;
        return (
          <select
            value={entry.role}
            disabled={busy || isSelf}
            aria-label={`Change role for ${entry.name}`}
            title={isSelf ? "You cannot change your own role." : undefined}
            onChange={(event) => void setUserRole(entry, event.target.value as Role)}
            className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2 font-heading text-[13px] text-[#050505] focus:border-[#509101] focus:outline-none disabled:bg-[#f9f9f9] disabled:text-[#999999]"
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      key: "view",
      header: "View",
      className: "text-right",
      render: (entry) => (
        <button type="button" onClick={() => setViewUser(entry)} className={buttonGhost}>
          View
        </button>
      ),
    },
  ];

  /** Packages table (`Admin Packages.pdf`: Visibility + View/Hide/Remove). */
  const adminPackageColumns: Column<CateringPackage>[] = [
    {
      key: "name",
      header: "Package",
      render: (pkg) => <span className="font-semibold">{pkg.name}</span>,
    },
    { key: "category", header: "Category", render: (pkg) => pkg.category },
    {
      key: "price",
      header: "Price",
      className: "text-right",
      render: (pkg) => <span className="font-semibold">৳{money(pkg.pricePerPerson)}</span>,
    },
    { key: "manager", header: "Manager", render: (pkg) => displayName(pkg.managerId) },
    {
      key: "visibility",
      header: "Visibility",
      render: (pkg) => (
        <span
          className={cn(
            "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 font-heading text-[12px] font-semibold",
            pkg.isAvailable ? "bg-[#e6eddd] text-[#457f01]" : "bg-[#fef3c7] text-[#92400e]",
          )}
        >
          {pkg.isAvailable ? "Active" : "Hidden"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (pkg) => {
        const id = String(pkg._id);
        const busy = busyKey === `pkg-${id}`;
        return (
          <div className="flex items-center justify-end gap-2">
            <Link href={`/packages/${id}`} className={buttonGhost}>
              View
            </Link>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void mutate(
                  `pkg-${id}`,
                  () => api.patch(`/api/v1/services/${id}`, { isAvailable: !pkg.isAvailable }),
                  pkg.isAvailable ? `"${pkg.name}" hidden.` : `"${pkg.name}" is visible again.`,
                )
              }
              className={buttonGhost}
            >
              {pkg.isAvailable ? "Hide" : "Show"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!window.confirm(`Remove "${pkg.name}"? Existing bookings keep their history.`)) return;
                void mutate(
                  `pkg-${id}`,
                  () => api.delete(`/api/v1/services/${id}`),
                  `"${pkg.name}" removed.`,
                );
              }}
              className={buttonDanger}
            >
              Remove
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
      header: "Icon",
      render: (entry) =>
        entry.icon ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote category icon (ImgBB/Unsplash), no next/image host config for arbitrary URLs
          <img
            src={entry.icon}
            alt=""
            className="size-8 rounded-lg border border-[#eaeaea] object-cover"
          />
        ) : (
          <span className="font-heading text-[13px] text-[#999999]">Icon</span>
        ),
    },
    {
      key: "name",
      header: "Name",
      render: (entry) => (
        <span className="font-semibold">
          {entry.name}
          {entry.builtIn && (
            <span className="ml-2 font-heading text-[12px] font-medium text-[#999999]">built-in</span>
          )}
        </span>
      ),
    },
    { key: "description", header: "Description", render: (entry) => entry.description || "—" },
    {
      key: "actions",
      header: "Actions",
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
              Edit
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCategoryDelete(entry)}
              className={buttonDanger}
            >
              Delete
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
    { key: "customer", header: "Customer", render: (booking) => booking.customerName ?? "—" },
    { key: "package", header: "Package", render: (booking) => booking.packageName ?? "—" },
    { key: "manager", header: "Manager", render: (booking) => displayName(booking.managerId) },
    { key: "date", header: "Date", render: (booking) => formatDate(booking.eventDate) },
    {
      key: "total",
      header: "Total",
      className: "text-right",
      render: (booking) => <span className="font-semibold">৳{money(booking.totalAmount)}</span>,
    },
    {
      key: "payment",
      header: "Payment",
      render: (booking) => {
        const label = PAYMENT_LABELS[paymentLabelOf(booking)];
        return (
          <span
            className={cn(
              "inline-flex w-fit items-center rounded-full px-2.5 py-0.5 font-heading text-[12px] font-semibold",
              label.className,
            )}
          >
            {label.text}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (booking) => <BookingStatusBadge status={booking.bookingStatus} />,
    },
    {
      key: "view",
      header: "View",
      className: "text-right",
      render: (booking) => (
        <Link href={`/dashboard/customer/bookings/${booking._id}`} className={buttonGhost}>
          View
        </Link>
      ),
    },
  ];

  /** Transactions table (`Admin Transactions.pdf` + View link). */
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
      key: "customer",
      header: "Customer",
      render: (payment) =>
        bookingById.get(payment.bookingId)?.customerName ??
        (payment.customerId ? displayName(payment.customerId) : "—"),
    },
    {
      key: "manager",
      header: "Manager",
      render: (payment) => (payment.managerId ? displayName(payment.managerId) : "—"),
    },
    {
      key: "amount",
      header: "Amount",
      className: "text-right",
      render: (payment) => <span className="font-semibold">৳{money(payment.amount)}</span>,
    },
    { key: "method", header: "Method", render: (payment) => methodLabel(payment.paymentMethod) },
    {
      key: "status",
      header: "Status",
      render: (payment) => <PaymentStatusBadge status={payment.paymentStatus} />,
    },
    {
      key: "view",
      header: "View",
      className: "text-right",
      render: (payment) => (
        <Link href={`/dashboard/customer/bookings/${payment.bookingId}`} className={buttonGhost}>
          View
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
        <DashboardHeader title="Platform Overview" user={user} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed p-6">
          <p className="flex items-center gap-2 font-heading text-[14px] text-[#6b7280]">
            <WifiOff className="size-4" aria-hidden="true" />
            Couldn&apos;t load platform data.
          </p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              refresh();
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
      <div className="space-y-6">
        <Section
          id="managers"
          title="Catering Managers"
          description="Manager accounts on the platform — activate, deactivate, or add new ones."
          action={
            <button
              type="button"
              onClick={() => setAddManagerOpen((open) => !open)}
              className={buttonPrimary}
            >
              <UserPlus className="size-4" aria-hidden="true" />
              Add manager
            </button>
          }
        >
          {addManagerOpen && (
            <form
              onSubmit={handleAddManager}
              noValidate
              className="mb-5 rounded-xl border border-[#eaeaea] bg-[#f9f9f9] p-4"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="font-heading text-[15px] font-bold text-[#0a0a0a]">Add manager</p>
                <button
                  type="button"
                  onClick={() => setAddManagerOpen(false)}
                  aria-label="Close the add manager form"
                  className="rounded-lg p-1.5 text-[#666666] transition-colors hover:bg-[#f0f0f0] hover:text-[#0a0a0a]"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="am-name" className={labelClass}>
                    Name
                  </label>
                  <input
                    id="am-name"
                    type="text"
                    value={managerForm.name}
                    onChange={(event) => setManagerForm({ ...managerForm, name: event.target.value })}
                    placeholder="Anwar Catering"
                    aria-invalid={managerFormErrors.name ? true : undefined}
                    className={`${inputClass} mt-2 ${managerFormErrors.name ? "border-[#dc2626]" : ""}`}
                  />
                  {managerFormErrors.name && <p className={errorClass}>{managerFormErrors.name}</p>}
                </div>
                <div>
                  <label htmlFor="am-email" className={labelClass}>
                    Email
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
                    Password
                  </label>
                  <input
                    id="am-password"
                    type="password"
                    value={managerForm.password}
                    onChange={(event) =>
                      setManagerForm({ ...managerForm, password: event.target.value })
                    }
                    placeholder="At least 8 characters"
                    aria-invalid={managerFormErrors.password ? true : undefined}
                    className={`${inputClass} mt-2 ${managerFormErrors.password ? "border-[#dc2626]" : ""}`}
                  />
                  {managerFormErrors.password && (
                    <p className={errorClass}>{managerFormErrors.password}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="am-role" className={labelClass}>
                    Role
                  </label>
                  <select
                    id="am-role"
                    value={managerForm.role}
                    onChange={(event) => setManagerForm({ ...managerForm, role: event.target.value })}
                    className={`${inputClass} mt-2`}
                  >
                    <option value="manager">Catering Manager</option>
                    <option value="customer">Customer</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <button type="submit" disabled={savingManager} className={`${buttonPrimary} mt-4`}>
                {savingManager ? "Creating…" : "Create account"}
              </button>
            </form>
          )}

          <FilterBar>
            <input
              type="search"
              value={managerSearch}
              onChange={(event) => setManagerSearch(event.target.value)}
              placeholder="Search managers"
              aria-label="Search managers"
              className={`${inputClass} sm:max-w-xs`}
            />
            <select
              value={managerStatus}
              onChange={(event) => setManagerStatus(event.target.value)}
              aria-label="Filter by status"
              className={`${inputClass} sm:max-w-[200px]`}
            >
              <option value="all">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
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
              emptyTitle="No managers yet"
              emptyDescription="Accounts promoted to Catering Manager will appear here."
            />
          )}
        </Section>

        {viewUser && (
          <ViewDialog title="Manager details" onClose={() => setViewUser(null)}>
            <dl>
              <DetailRow label="Name" value={viewUser.businessName || viewUser.name} />
              <DetailRow label="Email" value={viewUser.email} />
              <DetailRow label="Status" value={<StatusPill status={viewUser.status ?? "active"} />} />
              <DetailRow
                label="Packages"
                value={String(packages.filter((pkg) => pkg.managerId === String(viewUser._id)).length)}
              />
              <DetailRow
                label="Bookings"
                value={String(bookingsByManager.get(String(viewUser._id)) ?? 0)}
              />
              <DetailRow
                label="Joined"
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
          title="Customers"
          description="Registered customer accounts — search, change roles, and view activity."
        >
          <FilterBar>
            <input
              type="search"
              value={customerSearch}
              onChange={(event) => setCustomerSearch(event.target.value)}
              placeholder="Search by name or email"
              aria-label="Search customers by name or email"
              className={`${inputClass} sm:max-w-xs`}
            />
            <select
              value={customerRole}
              onChange={(event) => setCustomerRole(event.target.value)}
              aria-label="Filter by role"
              className={`${inputClass} sm:max-w-[200px]`}
            >
              <option value="all">All roles</option>
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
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
              emptyTitle="No customers yet"
              emptyDescription="Registered customers will appear here."
            />
          )}
        </Section>

        {viewUser && (
          <ViewDialog title="Customer details" onClose={() => setViewUser(null)}>
            <dl>
              <DetailRow label="Name" value={viewUser.name} />
              <DetailRow label="Email" value={viewUser.email} />
              <DetailRow label="Role" value={ROLE_LABELS[viewUser.role]} />
              <DetailRow label="Status" value={<StatusPill status={viewUser.status ?? "active"} />} />
              <DetailRow
                label="Bookings"
                value={String(bookingsByCustomer.get(String(viewUser._id)) ?? 0)}
              />
              <DetailRow
                label="Joined"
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
        title="All Packages"
        description="Every catering package on the platform — hide, view, or remove."
      >
        <FilterBar>
          <input
            type="search"
            value={pkgSearch}
            onChange={(event) => setPkgSearch(event.target.value)}
            placeholder="Search packages"
            aria-label="Search packages"
            className={`${inputClass} sm:max-w-xs`}
          />
          <select
            value={pkgCategory}
            onChange={(event) => setPkgCategory(event.target.value)}
            aria-label="Filter by category"
            className={`${inputClass} sm:max-w-[220px]`}
          >
            <option value="all">All categories</option>
            {categories.map((entry) => (
              <option key={entry._id} value={entry.name}>
                {entry.name}
              </option>
            ))}
          </select>
          <select
            value={pkgVisibility}
            onChange={(event) => setPkgVisibility(event.target.value)}
            aria-label="Filter by visibility"
            className={`${inputClass} sm:max-w-[200px]`}
          >
            <option value="all">Visibility</option>
            <option value="active">Active</option>
            <option value="hidden">Hidden</option>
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
            emptyTitle="No packages match"
            emptyDescription="Adjust the filters or wait for managers to publish packages."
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
          title="Catering Categories"
          description="Categories managers can pick when publishing a package."
          action={
            <button
              type="button"
              onClick={() => {
                setCatErrors({});
                setCatForm({ ...emptyCategoryForm });
              }}
              className={buttonPrimary}
            >
              Add category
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
              emptyTitle="No categories yet"
              emptyDescription="Built-in categories appear on first load — add your own below."
            />
          )}

          <form
            onSubmit={handleCategorySubmit}
            noValidate
            className="mt-5 rounded-xl border border-[#eaeaea] p-4 sm:p-5"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-heading text-[17px] font-bold text-[#0a0a0a]">
                {catForm.id ? "Edit category" : "Add category"}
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
                  New category
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cat-name" className={labelClass}>
                  Name
                </label>
                <input
                  id="cat-name"
                  type="text"
                  value={catForm.name}
                  onChange={(event) => setCatForm({ ...catForm, name: event.target.value })}
                  placeholder="Anniversary Catering"
                  aria-invalid={catErrors.name ? true : undefined}
                  className={`${inputClass} mt-2 ${catErrors.name ? "border-[#dc2626]" : ""}`}
                />
                {catErrors.name && <p className={errorClass}>{catErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="cat-icon" className={labelClass}>
                  Icon or image
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    id="cat-icon"
                    type="text"
                    value={catForm.icon}
                    onChange={(event) => setCatForm({ ...catForm, icon: event.target.value })}
                    placeholder="Upload or paste an image URL"
                    className={inputClass}
                  />
                  <label
                    className={`${buttonPrimary} shrink-0 cursor-pointer`}
                    aria-disabled={uploadingIcon}
                  >
                    {uploadingIcon ? "Uploading…" : "Upload"}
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
                  Description
                </label>
                <input
                  id="cat-description"
                  type="text"
                  value={catForm.description}
                  onChange={(event) => setCatForm({ ...catForm, description: event.target.value })}
                  placeholder="Short description"
                  aria-invalid={catErrors.description ? true : undefined}
                  className={`${inputClass} mt-2 ${catErrors.description ? "border-[#dc2626]" : ""}`}
                />
                {catErrors.description && <p className={errorClass}>{catErrors.description}</p>}
              </div>
            </div>

            <button type="submit" disabled={savingCategory} className={`${buttonPrimary} mt-4`}>
              {savingCategory ? "Saving…" : "Save category"}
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
        title="All Bookings"
        description="Every booking request across the platform."
      >
        <FilterBar>
          <input
            type="search"
            value={bkSearch}
            onChange={(event) => setBkSearch(event.target.value)}
            placeholder="Search customer"
            aria-label="Search bookings by customer, package, or id"
            className={`${inputClass} sm:max-w-[200px]`}
          />
          <select
            value={bkManager}
            onChange={(event) => setBkManager(event.target.value)}
            aria-label="Filter by manager"
            className={`${inputClass} sm:max-w-[200px]`}
          >
            <option value="all">Manager</option>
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
            aria-label="Filter by event date"
            className={`${inputClass} sm:max-w-[190px]`}
          />
          <select
            value={bkPayment}
            onChange={(event) => setBkPayment(event.target.value)}
            aria-label="Filter by payment status"
            className={`${inputClass} sm:max-w-[210px]`}
          >
            <option value="all">Payment status</option>
            <option value="paid">Paid</option>
            <option value="awaiting">Awaiting Payment</option>
            <option value="unpaid">Unpaid</option>
          </select>
          <select
            value={bkStatus}
            onChange={(event) => setBkStatus(event.target.value)}
            aria-label="Filter by booking status"
            className={`${inputClass} sm:max-w-[200px]`}
          >
            <option value="all">Booking status</option>
            {BOOKING_STATUSES.map((status) => (
              <option key={status} value={status}>
                {BOOKING_STATUS_LABELS[status]}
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
            emptyTitle="No bookings match"
            emptyDescription="Adjust the filters — new booking requests appear here as customers submit them."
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
        title="Transactions"
        description="Payment records across the platform."
      >
        {loading ? (
          skeletonRows
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard label="Total revenue" value={`৳${compactMoney(revenue)}`} icon={Wallet} />
              <StatCard
                label="Successful"
                value={String(paidPayments.length)}
                icon={Receipt}
              />
              <StatCard label="Pending" value={String(pendingPayments.length)} icon={TrendingUp} />
              <StatCard
                label="Failed / Refunded"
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
                emptyTitle="No transactions yet"
                emptyDescription="Payments for completed events will be listed here."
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

      {/* Managers overview table */}
      <Section id="managers-overview" title="Managers" description="Manager activity at a glance.">
        {loading ? (
          skeletonRows
        ) : (
          <DataTable
            columns={overviewManagerColumns}
            rows={managers}
            rowKey={(entry) => String(entry._id)}
            minWidth={560}
            emptyIcon={Crown}
            emptyTitle="No managers yet"
            emptyDescription="Accounts promoted to Catering Manager will appear here."
          />
        )}
      </Section>
    </div>
  );
}
