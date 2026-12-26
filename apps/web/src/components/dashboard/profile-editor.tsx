"use client";

import { type UserProfile } from "@caterpro/shared";
import { Camera, Loader2, Save } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/auth/auth-provider";
import { UserAvatar } from "@/components/auth/user-avatar";
import { BusinessEditor } from "@/components/dashboard/business-editor";
import { Section } from "@/components/dashboard/dashboard-parts";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n/language-provider";

const inputClass =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 font-heading text-[15px] text-ink placeholder:text-ink-3 focus:border-[#509101] focus:outline-none disabled:bg-surface-2 disabled:text-ink-3";

const labelClass = "block font-heading text-[14px] font-semibold text-ink";

/** Loose phone pattern: digits with common separators, 7–20 chars. */
const PHONE_PATTERN = /^[+0-9()\-\s]{7,20}$/;

/**
 * Editable profile (`Customer Profile.pdf`): account facts, photo upload
 * (ImgBB via `/api/upload`), full name / email / contact number, and
 * **Save changes** — every write goes through Better Auth
 * (`authClient.updateUser`), never a custom endpoint.
 *
 * Email is the sign-in identity: Better Auth rejects it on `update-user`
 * (it requires the separate, verification-gated change-email flow), so the
 * field is shown read-only.
 */
export function ProfileEditor({ user }: { user: UserProfile }) {
  const { refresh } = useAuth();
  const { t } = useLanguage();

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [image, setImage] = useState(user.image);
  const [nameError, setNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const memberSince = new Date(user.createdAt).toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });

  async function handlePhotoChange(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);

      const response = await fetch("/api/upload", { method: "POST", body: form });
      const body = (await response.json().catch(() => null)) as
        | { url?: string; error?: { message?: string } }
        | null;

      if (!response.ok || !body?.url) {
        throw new Error(body?.error?.message ?? t("dash.profile.uploadFailed"));
      }

      const { error } = await authClient.updateUser({ image: body.url });
      if (error) throw new Error(error.message || t("dash.profile.photoSaveError"));

      setImage(body.url);
      await refresh();
      toast.success(t("dash.profile.photoUpdated"));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("dash.profile.uploadFailedGeneric"));
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    let valid = true;
    if (trimmedName.length < 2) {
      setNameError(t("dash.profile.nameError"));
      valid = false;
    } else {
      setNameError("");
    }
    if (trimmedPhone && !PHONE_PATTERN.test(trimmedPhone)) {
      setPhoneError(t("dash.profile.phoneError"));
      valid = false;
    } else {
      setPhoneError("");
    }
    if (!valid) return;

    setSaving(true);
    try {
      const { error } = await authClient.updateUser({
        name: trimmedName,
        phone: trimmedPhone,
      });
      if (error) {
        throw new Error(error.message || t("dash.profile.saveError"));
      }
      await refresh();
      toast.success(t("dash.profile.saved"));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("dash.profile.saveError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section
      id="profile"
      title={t("dash.profile.title")}
      description={t("dash.profile.desc")}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Account facts */}
        <div className="rounded-xl border border-line bg-surface-2 p-4">
          <p className="font-heading text-[13px] font-semibold text-ink-2">
            {t("dash.profile.account")}
          </p>
          <dl className="mt-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <dt className="font-heading text-[14px] text-ink">
                {t("dash.profile.roleLabel")}
              </dt>
              <dd className="rounded-full bg-[#e6eddd] px-3 py-1 font-heading text-[13px] font-semibold text-[#457f01]">
                {t(`role.${user.role}`)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="font-heading text-[14px] text-ink">
                {t("dash.profile.memberSince")}
              </dt>
              <dd className="font-heading text-[14px] font-semibold text-ink">
                {memberSince}
              </dd>
            </div>
          </dl>
        </div>

        {/* Photo */}
        <div className="rounded-xl border border-line bg-surface-2 p-4">
          <p className="font-heading text-[13px] font-semibold text-ink-2">
            {t("dash.profile.photo")}
          </p>
          <div className="mt-3 flex items-center gap-4">
            <UserAvatar image={image} name={name || user.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-heading text-[14px] font-semibold text-ink">
                {t("dash.profile.profileImage")}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="mt-1 inline-flex items-center gap-1.5 font-heading text-[13px] font-semibold text-[#509101] underline-offset-2 hover:underline disabled:opacity-60"
              >
                {uploading ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    {t("dash.profile.uploading")}
                  </>
                ) : (
                  <>
                    <Camera className="size-3.5" aria-hidden="true" />
                    {t("dash.profile.changePhoto")}
                  </>
                )}
              </button>
              <p className="mt-0.5 font-heading text-[12px] text-ink-3">
                {t("dash.profile.photoHint")}
              </p>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              // Reset so picking the same file again still fires a change.
              event.target.value = "";
              if (file) void handlePhotoChange(file);
            }}
          />
        </div>
      </div>

      {/* Editable fields — managers pair the personal form with the business
          card (`Manager Profile.pdf`); other roles keep the simple form. */}
      <div
        className={
          user.role === "manager" ? "mt-5 grid gap-4 lg:grid-cols-2" : "mt-5 max-w-lg"
        }
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="profile-name" className={labelClass}>
            {t("dash.profile.fullName")}
          </label>
          <input
            id="profile-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError ? true : undefined}
            className={`${inputClass} mt-2 ${nameError ? "border-[#dc2626]" : ""}`}
          />
          {nameError && (
            <p role="alert" className="mt-1 font-heading text-[13px] text-[#dc2626]">
              {nameError}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="profile-email" className={labelClass}>
            {t("dash.profile.email")}
          </label>
          <input
            id="profile-email"
            type="email"
            value={user.email}
            disabled
            readOnly
            className={`${inputClass} mt-2`}
            aria-describedby="profile-email-hint"
          />
          <p id="profile-email-hint" className="mt-1 font-heading text-[12px] text-ink-3">
            {t("dash.profile.emailHint")}
          </p>
        </div>

        <div>
          <label htmlFor="profile-phone" className={labelClass}>
            {t("dash.profile.contactNumber")}
          </label>
          <input
            id="profile-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="01700 000000"
            aria-invalid={phoneError ? true : undefined}
            className={`${inputClass} mt-2 ${phoneError ? "border-[#dc2626]" : ""}`}
          />
          {phoneError && (
            <p role="alert" className="mt-1 font-heading text-[13px] text-[#dc2626]">
              {phoneError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={saving || uploading}
          className="inline-flex items-center gap-2 rounded-lg bg-[#509101] px-6 py-3 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          {saving ? t("dash.profile.saving") : t("dash.profile.saveChanges")}
        </button>
        </form>

        {user.role === "manager" && <BusinessEditor user={user} />}
      </div>
    </Section>
  );
}
