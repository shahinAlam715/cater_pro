"use client";

import type { CateringPackage, CategoryRecord } from "@caterpro/shared";
import { createPackageSchema, FOOD_CATEGORIES, PACKAGE_CATEGORIES } from "@caterpro/shared";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { DataTable, money, Section, type Column } from "@/components/dashboard/dashboard-parts";
import { ApiError, api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/language-provider";
import { zodFieldErrors } from "@/lib/validation";

const inputClass =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 font-heading text-[15px] text-ink placeholder:text-ink-3 focus:border-[#509101] focus:outline-none disabled:bg-surface-2 disabled:text-ink-3";

const labelClass = "block font-heading text-[14px] font-semibold text-ink";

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
  const { t } = useLanguage();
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
      toast.error(first ? `${first.path.join(".")}: ${first.message}` : t("mgr.packages.fixFields"));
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
        toast.success(t("mgr.packages.updated"));
      } else {
        await api.post<{ data: CateringPackage }>("/api/v1/services", body);
        toast.success(t("mgr.packages.created"));
      }
      setForm(null);
      onChanged();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t("mgr.packages.saveFailed"),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(pkg: CateringPackage) {
    const id = String(pkg._id);
    if (
      !window.confirm(
        `${t("mgr.packages.deleteConfirmBefore")} "${pkg.name}"${t("mgr.packages.deleteConfirmAfter")}`,
      )
    ) {
      return;
    }

    setDeletingId(id);
    try {
      await api.delete<{ data: { id: string } }>(`/api/v1/services/${id}`);
      toast.success(`"${pkg.name}" ${t("mgr.packages.deleted")}`);
      onChanged();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t("mgr.packages.deleteFailed"),
      );
    } finally {
      setDeletingId(null);
    }
  }

  /* ---------------- columns ---------------- */

  const columns: Column<CateringPackage>[] = [
    {
      key: "name",
      header: t("mgr.col.package"),
      render: (pkg) => (
        <div>
          <p className="font-semibold">{pkg.name}</p>
          <p className="text-[13px] text-ink-2">
            {bookingsByPackage.get(String(pkg._id)) ?? 0} {t("mgr.packages.bookingsCount")}
          </p>
        </div>
      ),
    },
    { key: "category", header: t("mgr.packages.category"), render: (pkg) => pkg.category },
    {
      key: "price",
      header: t("mgr.packages.priceHeader"),
      render: (pkg) => (
        <span className="font-semibold">
          ৳{money(pkg.pricePerPerson)} / {t("mgr.packages.perPerson")}
        </span>
      ),
    },
    {
      key: "min",
      header: t("mgr.packages.minGuestsHeader"),
      className: "text-right",
      render: (pkg) => String(pkg.minimumGuests),
    },
    {
      key: "menu",
      header: t("mgr.packages.menuItems"),
      className: "text-right",
      render: (pkg) => String(pkg.menuItems?.length ?? 0),
    },
    {
      key: "status",
      header: t("mgr.col.status"),
      render: (pkg) => (
        <span
          className={
            pkg.isAvailable
              ? "inline-flex w-fit items-center rounded-full bg-[#e6eddd] px-3 py-1 font-heading text-[13px] font-semibold text-[#457f01]"
              : "inline-flex w-fit items-center rounded-full bg-surface-hover px-3 py-1 font-heading text-[13px] font-semibold text-ink-2"
          }
        >
          {pkg.isAvailable ? t("mgr.packages.active") : t("mgr.packages.unavailable")}
        </span>
      ),
    },
    {
      key: "actions",
      header: t("mgr.col.actions"),
      className: "text-right",
      render: (pkg) => {
        const isDeleting = deletingId === String(pkg._id);
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEdit(pkg)}
              className="rounded-lg border border-line bg-surface px-3 py-1.5 font-heading text-[13px] font-semibold text-ink transition-colors hover:bg-surface-hover"
            >
              <Pencil className="mr-1 inline size-3.5" aria-hidden="true" />
              {t("mgr.packages.edit")}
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
              {t("mgr.packages.delete")}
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
      title={t("mgr.packages.title")}
      description={t("mgr.packages.sectionDescription")}
      action={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#509101] px-4 py-2 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01]"
        >
          <Plus className="size-4" aria-hidden="true" />
          {t("mgr.packages.add")}
        </button>
      }
    >
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-xl bg-skeleton" />
          ))}
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={packages}
          rowKey={(pkg) => String(pkg._id)}
          minWidth={860}
          emptyTitle={t("mgr.packages.emptyTitle")}
          emptyDescription={t("mgr.packages.emptyDescription")}
        />
      )}

      {form && (
        <div className="mt-5 rounded-xl border border-line p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-heading text-[17px] font-bold text-ink">
              {form.id ? t("mgr.packages.formTitleEdit") : t("mgr.packages.formTitleCreate")}
            </h2>
            <button
              type="button"
              onClick={() => setForm(null)}
              aria-label={t("mgr.packages.closeForm")}
              className="rounded-lg p-1.5 text-ink-2 transition-colors hover:bg-surface-hover hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pkg-name" className={labelClass}>
                  {t("mgr.packages.name")}
                </label>
                <input
                  id="pkg-name"
                  type="text"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder={t("mgr.packages.namePlaceholder")}
                  aria-invalid={fieldErrors.name ? true : undefined}
                  className={`${inputClass} mt-2 ${fieldErrors.name ? "border-[#dc2626]" : ""}`}
                />
                {fieldErrors.name && <p className={errorClass}>{fieldErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="pkg-category" className={labelClass}>
                  {t("mgr.packages.category")}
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
                  {t("mgr.packages.price")}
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
                  {t("mgr.packages.minGuests")}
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
                {t("mgr.packages.description")}
              </label>
              <textarea
                id="pkg-description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder={t("mgr.packages.descriptionPlaceholder")}
                rows={3}
                aria-invalid={fieldErrors.description ? true : undefined}
                className={`mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2.5 font-heading text-[15px] text-ink placeholder:text-ink-3 focus:border-[#509101] focus:outline-none ${
                  fieldErrors.description ? "border-[#dc2626]" : ""
                }`}
              />
              {fieldErrors.description && <p className={errorClass}>{fieldErrors.description}</p>}
            </div>

            {/* Menu items */}
            <div>
              <p className={labelClass}>{t("mgr.packages.menuItems")}</p>
              <div className="mt-2 space-y-3">
                {form.menuItems.length === 0 && (
                  <p className="rounded-lg border border-dashed p-3 font-heading text-[13px] text-ink-2">
                    {t("mgr.packages.menuEmpty")}
                  </p>
                )}
                {form.menuItems.map((row, index) => (
                  <div
                    key={index}
                    className="grid gap-3 rounded-lg border border-line bg-surface-2 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_180px_1fr_auto]"
                  >
                    <div>
                      <label
                        htmlFor={`menu-name-${index}`}
                        className="font-heading text-[12px] font-semibold text-ink-2"
                      >
                        {t("mgr.packages.menuName")}
                      </label>
                      <input
                        id={`menu-name-${index}`}
                        type="text"
                        value={row.name}
                        onChange={(event) => updateMenu(index, { name: event.target.value })}
                        placeholder={t("mgr.packages.menuNamePlaceholder")}
                        className={`${inputClass} mt-1 h-10`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`menu-category-${index}`}
                        className="font-heading text-[12px] font-semibold text-ink-2"
                      >
                        {t("mgr.packages.menuCategory")}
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
                        className="font-heading text-[12px] font-semibold text-ink-2"
                      >
                        {t("mgr.packages.description")}
                      </label>
                      <input
                        id={`menu-description-${index}`}
                        type="text"
                        value={row.description}
                        onChange={(event) => updateMenu(index, { description: event.target.value })}
                        placeholder={t("mgr.packages.menuDescriptionPlaceholder")}
                        className={`${inputClass} mt-1 h-10`}
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={`menu-image-${index}`}
                          className="font-heading text-[12px] font-semibold text-ink-2"
                        >
                          {t("mgr.packages.menuImage")}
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
                        {t("mgr.packages.remove")}
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setForm({ ...form, menuItems: [...form.menuItems, { ...emptyMenuRow }] })
                  }
                  className="rounded-lg border border-line bg-surface px-4 py-2 font-heading text-[13px] font-semibold text-ink transition-colors hover:bg-surface-hover"
                >
                  + {t("mgr.packages.addMenuItem")}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#509101] px-6 py-3 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {saving ? t("mgr.packages.saving") : t("mgr.packages.save")}
            </button>
          </form>
        </div>
      )}
    </Section>
  );
}
