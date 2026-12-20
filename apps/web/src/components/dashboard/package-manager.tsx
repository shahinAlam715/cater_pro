"use client";

import type { CateringPackage, CategoryRecord } from "@caterpro/shared";
import { createPackageSchema, FOOD_CATEGORIES, PACKAGE_CATEGORIES } from "@caterpro/shared";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { DataTable, money, Section, type Column } from "@/components/dashboard/dashboard-parts";
import { ApiError, api } from "@/lib/api";
import { zodFieldErrors } from "@/lib/validation";

const inputClass =
  "h-11 w-full rounded-lg border border-[#eaeaea] bg-white px-3 font-heading text-[15px] text-[#050505] placeholder:text-[#999999] focus:border-[#509101] focus:outline-none disabled:bg-[#f9f9f9] disabled:text-[#999999]";

const labelClass = "block font-heading text-[14px] font-semibold text-[#0a0a0a]";

const errorClass = "mt-1 font-heading text-[13px] text-[#dc2626]";

/** One editable menu row (strings — the form's own state, not the API type). */
interface MenuRow {
  name: string;
  category: string;
  description: string;
  image: string;
}

interface FormState {
  /** Present when editing an existing package; absent = creating. */
  id?: string;
  name: string;
  category: string;
  pricePerPerson: string;
  minimumGuests: string;
  description: string;
  menuItems: MenuRow[];
}

const emptyForm: FormState = {
  name: "",
  category: PACKAGE_CATEGORIES[0],
  pricePerPerson: "",
  minimumGuests: "",
  description: "",
  menuItems: [],
};

const emptyMenuRow: MenuRow = { name: "", category: FOOD_CATEGORIES[0], description: "", image: "" };

interface PackageManagerProps {
  packages: CateringPackage[];
  loading: boolean;
  /** `packageId → booking count` (from the parent dashboard's bookings). */
  bookingsByPackage: Map<string, number>;
  /** Called after any successful mutation so the parent refetches. */
  onChanged: () => void;
}

/**
 * `Manager Manage Packages.pdf` — package table (with Edit / Delete) plus
 * the Add / Edit form incl. the menu-items editor. Create/update/delete go
 * to `POST|PATCH|DELETE /api/v1/services` (ownership enforced server-side).
 */
export function PackageManager({ packages, loading, bookingsByPackage, onChanged }: PackageManagerProps) {
  const [form, setForm] = useState<FormState | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // Category options (built-in + admin-added) — static fallback on error.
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

  function openCreate() {
    setForm({ ...emptyForm, menuItems: [{ ...emptyMenuRow }] });
    setFieldErrors({});
  }

  function openEdit(pkg: CateringPackage) {
    setForm({
      id: String(pkg._id),
      name: pkg.name,
      category: pkg.category,
      pricePerPerson: String(pkg.pricePerPerson),
      minimumGuests: String(pkg.minimumGuests),
      description: pkg.description,
      menuItems: (pkg.menuItems ?? []).map((item) => ({
        name: item.name,
        category: item.category,
        description: item.description ?? "",
        image: item.image ?? "",
      })),
    });
    setFieldErrors({});
  }

  function updateMenu(index: number, patch: Partial<MenuRow>) {
    setForm((current) =>
      current
        ? {
            ...current,
            menuItems: current.menuItems.map((row, i) => (i === index ? { ...row, ...patch } : row)),
          }
        : current,
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;

    const raw: Record<string, unknown> = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      pricePerPerson: form.pricePerPerson,
      minimumGuests: form.minimumGuests,
      // Blank rows are drafts the manager never filled in — drop them.
      menuItems: form.menuItems
        .filter((row) => row.name.trim())
        .map((row) => ({
          name: row.name.trim(),
          description: row.description.trim(),
          category: row.category,
          ...(row.image.trim() ? { image: row.image.trim() } : {}),
        })),
    };

    const parsed = createPackageSchema.safeParse(raw);
    if (!parsed.success) {
      const errors = zodFieldErrors(parsed.error);
      setFieldErrors(errors);
      const first = parsed.error.issues[0];
      toast.error(first ? `${first.path.join(".")}: ${first.message}` : "Please fix the highlighted fields.");
      return;
    }
    setFieldErrors({});

    // Edits only send the form-managed fields — image / isFeatured /
    // isAvailable are not part of this form and must not be overwritten.
    const body = form.id
      ? {
          name: parsed.data.name,
          description: parsed.data.description,
          category: parsed.data.category,
          pricePerPerson: parsed.data.pricePerPerson,
          minimumGuests: parsed.data.minimumGuests,
          menuItems: parsed.data.menuItems,
        }
      : parsed.data;

    setSaving(true);
    try {
      if (form.id) {
        await api.patch<{ data: CateringPackage }>(`/api/v1/services/${form.id}`, body);
        toast.success("Package updated.");
      } else {
        await api.post<{ data: CateringPackage }>("/api/v1/services", body);
        toast.success("Package created.");
      }
      setForm(null);
      onChanged();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not save the package. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(pkg: CateringPackage) {
    const id = String(pkg._id);
    if (!window.confirm(`Delete "${pkg.name}"? Existing bookings keep their history.`)) return;

    setDeletingId(id);
    try {
      await api.delete<{ data: { id: string } }>(`/api/v1/services/${id}`);
      toast.success(`"${pkg.name}" deleted.`);
      onChanged();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not delete the package. Please try again.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  /* ---------------- columns ---------------- */

  const columns: Column<CateringPackage>[] = [
    {
      key: "name",
      header: "Package",
      render: (pkg) => (
        <div>
          <p className="font-semibold">{pkg.name}</p>
          <p className="text-[13px] text-[#666666]">
            {bookingsByPackage.get(String(pkg._id)) ?? 0} bookings
          </p>
        </div>
      ),
    },
    { key: "category", header: "Category", render: (pkg) => pkg.category },
    {
      key: "price",
      header: "Price",
      render: (pkg) => (
        <span className="font-semibold">৳{money(pkg.pricePerPerson)} / person</span>
      ),
    },
    {
      key: "min",
      header: "Min guests",
      className: "text-right",
      render: (pkg) => String(pkg.minimumGuests),
    },
    {
      key: "menu",
      header: "Menu items",
      className: "text-right",
      render: (pkg) => String(pkg.menuItems?.length ?? 0),
    },
    {
      key: "status",
      header: "Status",
      render: (pkg) => (
        <span
          className={
            pkg.isAvailable
              ? "inline-flex w-fit items-center rounded-full bg-[#e6eddd] px-3 py-1 font-heading text-[13px] font-semibold text-[#457f01]"
              : "inline-flex w-fit items-center rounded-full bg-[#f3f4f6] px-3 py-1 font-heading text-[13px] font-semibold text-[#6b7280]"
          }
        >
          {pkg.isAvailable ? "Active" : "Unavailable"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (pkg) => {
        const isDeleting = deletingId === String(pkg._id);
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEdit(pkg)}
              className="rounded-lg border border-[#e5e7eb] bg-white px-3 py-1.5 font-heading text-[13px] font-semibold text-[#0a0a0a] transition-colors hover:bg-[#f3f4f6]"
            >
              <Pencil className="mr-1 inline size-3.5" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => void handleDelete(pkg)}
              disabled={isDeleting}
              className="rounded-lg border border-[#dc2626] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white disabled:opacity-60"
            >
              {isDeleting ? (
                <Loader2 className="mr-1 inline size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="mr-1 inline size-3.5" aria-hidden="true" />
              )}
              Delete
            </button>
          </div>
        );
      },
    },
  ];

  /* ---------------- render ---------------- */

  return (
    <Section
      id="packages"
      title="Manage Packages"
      description="Packages you publish for customers to browse."
      action={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#509101] px-4 py-2 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01]"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add package
        </button>
      }
    >
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-xl bg-[#f0f0f0]" />
          ))}
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={packages}
          rowKey={(pkg) => String(pkg._id)}
          minWidth={860}
          emptyTitle="No packages yet"
          emptyDescription="Create your first package with the Add package button above."
        />
      )}

      {form && (
        <div className="mt-5 rounded-xl border border-[#eaeaea] p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-heading text-[17px] font-bold text-[#0a0a0a]">
              {form.id ? "Edit package" : "Add / Edit package"}
            </h2>
            <button
              type="button"
              onClick={() => setForm(null)}
              aria-label="Close the package form"
              className="rounded-lg p-1.5 text-[#666666] transition-colors hover:bg-[#f3f4f6] hover:text-[#0a0a0a]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pkg-name" className={labelClass}>
                  Package name
                </label>
                <input
                  id="pkg-name"
                  type="text"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Royal Wedding Feast"
                  aria-invalid={fieldErrors.name ? true : undefined}
                  className={`${inputClass} mt-2 ${fieldErrors.name ? "border-[#dc2626]" : ""}`}
                />
                {fieldErrors.name && <p className={errorClass}>{fieldErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="pkg-category" className={labelClass}>
                  Category
                </label>
                <select
                  id="pkg-category"
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                  className={`${inputClass} mt-2`}
                >
                  {catOptions.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pkg-price" className={labelClass}>
                  Price per person
                </label>
                <input
                  id="pkg-price"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="1"
                  value={form.pricePerPerson}
                  onChange={(event) => setForm({ ...form, pricePerPerson: event.target.value })}
                  placeholder="850"
                  aria-invalid={fieldErrors.pricePerPerson ? true : undefined}
                  className={`${inputClass} mt-2 ${fieldErrors.pricePerPerson ? "border-[#dc2626]" : ""}`}
                />
                {fieldErrors.pricePerPerson && <p className={errorClass}>{fieldErrors.pricePerPerson}</p>}
              </div>

              <div>
                <label htmlFor="pkg-min-guests" className={labelClass}>
                  Minimum guests
                </label>
                <input
                  id="pkg-min-guests"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={form.minimumGuests}
                  onChange={(event) => setForm({ ...form, minimumGuests: event.target.value })}
                  placeholder="100"
                  aria-invalid={fieldErrors.minimumGuests ? true : undefined}
                  className={`${inputClass} mt-2 ${fieldErrors.minimumGuests ? "border-[#dc2626]" : ""}`}
                />
                {fieldErrors.minimumGuests && (
                  <p className={errorClass}>{fieldErrors.minimumGuests}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="pkg-description" className={labelClass}>
                Description
              </label>
              <textarea
                id="pkg-description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Full multi-course wedding buffet"
                rows={3}
                aria-invalid={fieldErrors.description ? true : undefined}
                className={`mt-2 w-full rounded-lg border border-[#eaeaea] bg-white px-3 py-2.5 font-heading text-[15px] text-[#050505] placeholder:text-[#999999] focus:border-[#509101] focus:outline-none ${
                  fieldErrors.description ? "border-[#dc2626]" : ""
                }`}
              />
              {fieldErrors.description && <p className={errorClass}>{fieldErrors.description}</p>}
            </div>

            {/* Menu items */}
            <div>
              <p className={labelClass}>Menu items</p>
              <div className="mt-2 space-y-3">
                {form.menuItems.length === 0 && (
                  <p className="rounded-lg border border-dashed p-3 font-heading text-[13px] text-[#666666]">
                    No menu items yet — add the dishes included in this package.
                  </p>
                )}
                {form.menuItems.map((row, index) => (
                  <div
                    key={index}
                    className="grid gap-3 rounded-lg border border-[#eaeaea] bg-[#f9f9f9] p-3 sm:grid-cols-2 lg:grid-cols-[1fr_180px_1fr_auto]"
                  >
                    <div>
                      <label
                        htmlFor={`menu-name-${index}`}
                        className="font-heading text-[12px] font-semibold text-[#666666]"
                      >
                        Item name
                      </label>
                      <input
                        id={`menu-name-${index}`}
                        type="text"
                        value={row.name}
                        onChange={(event) => updateMenu(index, { name: event.target.value })}
                        placeholder="Chicken Roast"
                        className={`${inputClass} mt-1 h-10`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`menu-category-${index}`}
                        className="font-heading text-[12px] font-semibold text-[#666666]"
                      >
                        Food category
                      </label>
                      <select
                        id={`menu-category-${index}`}
                        value={row.category}
                        onChange={(event) => updateMenu(index, { category: event.target.value })}
                        className={`${inputClass} mt-1 h-10`}
                      >
                        {FOOD_CATEGORIES.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor={`menu-description-${index}`}
                        className="font-heading text-[12px] font-semibold text-[#666666]"
                      >
                        Description
                      </label>
                      <input
                        id={`menu-description-${index}`}
                        type="text"
                        value={row.description}
                        onChange={(event) => updateMenu(index, { description: event.target.value })}
                        placeholder="Slow roasted"
                        className={`${inputClass} mt-1 h-10`}
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={`menu-image-${index}`}
                          className="font-heading text-[12px] font-semibold text-[#666666]"
                        >
                          Image URL (optional)
                        </label>
                        <input
                          id={`menu-image-${index}`}
                          type="text"
                          value={row.image}
                          onChange={(event) => updateMenu(index, { image: event.target.value })}
                          placeholder="https://…"
                          className={`${inputClass} mt-1 h-10`}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            menuItems: form.menuItems.filter((_, i) => i !== index),
                          })
                        }
                        className="mb-1.5 shrink-0 rounded-lg border border-[#dc2626] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setForm({ ...form, menuItems: [...form.menuItems, { ...emptyMenuRow }] })
                  }
                  className="rounded-lg border border-[#e5e7eb] bg-white px-4 py-2 font-heading text-[13px] font-semibold text-[#0a0a0a] transition-colors hover:bg-[#f3f4f6]"
                >
                  + Add menu item
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#509101] px-6 py-3 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {saving ? "Saving…" : "Save package"}
            </button>
          </form>
        </div>
      )}
    </Section>
  );
}
