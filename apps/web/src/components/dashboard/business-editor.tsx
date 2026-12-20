"use client";

import type { UserProfile } from "@caterpro/shared";
import { Camera, Loader2, Save } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";

const inputClass =
  "h-11 w-full rounded-lg border border-[#eaeaea] bg-white px-3 font-heading text-[15px] text-[#050505] placeholder:text-[#999999] focus:border-[#509101] focus:outline-none disabled:bg-[#f9f9f9] disabled:text-[#999999]";

const labelClass = "block font-heading text-[14px] font-semibold text-[#0a0a0a]";

/**
 * Manager business profile (`Manager Profile.pdf`, right-hand card):
 * business name, description, address, business image + **Save business**.
 *
 * Like `ProfileEditor`, every write goes through Better Auth
 * (`authClient.updateUser`) — the fields are `additionalFields` entries
 * (`input: true`) on the server; no custom profile endpoint exists.
 * The image uploads through the `/api/upload` proxy (ImgBB) first.
 */
export function BusinessEditor({ user }: { user: UserProfile }) {
  const [businessName, setBusinessName] = useState(user.businessName ?? "");
  const [businessDescription, setBusinessDescription] = useState(
    user.businessDescription ?? "",
  );
  const [address, setAddress] = useState(user.address ?? "");
  const [businessImage, setBusinessImage] = useState(user.businessImage);
  const [nameError, setNameError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleImageChange(file: File) {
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

      const { error } = await authClient.updateUser({ businessImage: body.url });
      if (error) throw new Error(error.message || "Could not save the image.");

      setBusinessImage(body.url);
      toast.success("Business image updated.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "The upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = businessName.trim();
    if (trimmedName.length < 2) {
      setNameError("Business name must be at least 2 characters.");
      return;
    }
    setNameError("");

    setSaving(true);
    try {
      const { error } = await authClient.updateUser({
        businessName: trimmedName,
        businessDescription: businessDescription.trim(),
        address: address.trim(),
      });
      if (error) {
        throw new Error(error.message || "Could not save your business profile.");
      }
      toast.success("Business profile saved.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not save your business profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-[#eaeaea] bg-[#f9f9f9] p-4"
    >
      <p className="font-heading text-[15px] font-bold text-[#0a0a0a]">Business information</p>

      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor="business-name" className={labelClass}>
            Business name
          </label>
          <input
            id="business-name"
            type="text"
            value={businessName}
            onChange={(event) => setBusinessName(event.target.value)}
            placeholder="Anwar Catering"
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
          <label htmlFor="business-description" className={labelClass}>
            Description
          </label>
          <input
            id="business-description"
            type="text"
            value={businessDescription}
            onChange={(event) => setBusinessDescription(event.target.value)}
            placeholder="Premium event catering since 2015"
            className={`${inputClass} mt-2`}
          />
        </div>

        <div>
          <label htmlFor="business-address" className={labelClass}>
            Address
          </label>
          <input
            id="business-address"
            type="text"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="Dhaka, Bangladesh"
            className={`${inputClass} mt-2`}
          />
        </div>

        <div>
          <p className={labelClass}>Business image</p>
          <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-[#eaeaea] bg-white px-3 py-2.5">
            <span className="truncate font-heading text-[14px] text-[#999999]">
              {businessImage ? "Image uploaded" : "Upload image"}
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex shrink-0 items-center gap-1.5 font-heading text-[13px] font-semibold text-[#509101] underline-offset-2 hover:underline disabled:opacity-60"
            >
              {uploading ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  Uploading…
                </>
              ) : (
                <>
                  <Camera className="size-3.5" aria-hidden="true" />
                  {businessImage ? "Replace" : "Choose"}
                </>
              )}
            </button>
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
              if (file) void handleImageChange(file);
            }}
          />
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
          {saving ? "Saving…" : "Save business"}
        </button>
      </div>
    </form>
  );
}
