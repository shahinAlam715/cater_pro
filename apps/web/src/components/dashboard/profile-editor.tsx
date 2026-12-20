"use client";

import { ROLE_LABELS, type UserProfile } from "@caterpro/shared";
import { Camera, Loader2, Save } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/auth/auth-provider";
import { UserAvatar } from "@/components/auth/user-avatar";
import { BusinessEditor } from "@/components/dashboard/business-editor";
import { Section } from "@/components/dashboard/dashboard-parts";
import { authClient } from "@/lib/auth-client";

const inputClass =
  "h-11 w-full rounded-lg border border-[#eaeaea] bg-white px-3 font-heading text-[15px] text-[#050505] placeholder:text-[#999999] focus:border-[#509101] focus:outline-none disabled:bg-[#f9f9f9] disabled:text-[#999999]";

const labelClass = "block font-heading text-[14px] font-semibold text-[#0a0a0a]";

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
        throw new Error(body?.error?.message ?? "The upload failed. Please try again.");
      }

      const { error } = await authClient.updateUser({ image: body.url });
      if (error) throw new Error(error.message || "Could not save the photo.");

      setImage(body.url);
      await refresh();
      toast.success("Profile photo updated.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "The upload failed.");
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
      setNameError("Name must be at least 2 characters.");
      valid = false;
    } else {
      setNameError("");
    }
    if (trimmedPhone && !PHONE_PATTERN.test(trimmedPhone)) {
      setPhoneError("Enter a valid contact number (7–20 digits).");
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
        throw new Error(error.message || "Could not save your profile.");
      }
      await refresh();
      toast.success("Profile saved.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section
      id="profile"
      title="Profile"
      description="Your public account details — updated through your CaterPro account."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Account facts */}
        <div className="rounded-xl border border-[#eaeaea] bg-[#f9f9f9] p-4">
          <p className="font-heading text-[13px] font-semibold text-[#666666]">Account</p>
          <dl className="mt-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <dt className="font-heading text-[14px] text-[#0a0a0a]">Role</dt>
              <dd className="rounded-full bg-[#e6eddd] px-3 py-1 font-heading text-[13px] font-semibold text-[#457f01]">
                {ROLE_LABELS[user.role]}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="font-heading text-[14px] text-[#0a0a0a]">Member since</dt>
              <dd className="font-heading text-[14px] font-semibold text-[#0a0a0a]">
                {memberSince}
              </dd>
            </div>
          </dl>
        </div>

        {/* Photo */}
        <div className="rounded-xl border border-[#eaeaea] bg-[#f9f9f9] p-4">
          <p className="font-heading text-[13px] font-semibold text-[#666666]">Photo</p>
          <div className="mt-3 flex items-center gap-4">
            <UserAvatar image={image} name={name || user.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-heading text-[14px] font-semibold text-[#0a0a0a]">
                Profile image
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
                    Uploading…
                  </>
                ) : (
                  <>
                    <Camera className="size-3.5" aria-hidden="true" />
                    Change photo
                  </>
                )}
              </button>
              <p className="mt-0.5 font-heading text-[12px] text-[#999999]">
                JPEG / PNG / WebP · max 5 MB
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
            Full name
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
            Email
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
          <p id="profile-email-hint" className="mt-1 font-heading text-[12px] text-[#999999]">
            Your sign-in email can&apos;t be changed here.
          </p>
        </div>

        <div>
          <label htmlFor="profile-phone" className={labelClass}>
            Contact number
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
          {saving ? "Saving…" : "Save changes"}
        </button>
        </form>

        {user.role === "manager" && <BusinessEditor user={user} />}
      </div>
    </Section>
  );
}
