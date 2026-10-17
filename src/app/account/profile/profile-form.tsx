"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ImagePlus } from "lucide-react";
import type { MeUser } from "@/lib/types";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { uploadPhoto } from "@/lib/image";
import { toast } from "@/lib/toast-store";
import { Avatar } from "@/components/ui/cover";
import { buttonStyles, fieldHeight, inputStyles, labelStyles } from "@/components/ui/button";

/**
 * Name, email and profile photo. The phone number is the account itself, so
 * it isn't editable here; trust and verification come from what a person
 * does, so they aren't either.
 */
export function ProfileForm({ me }: { me: MeUser }) {
  const router = useRouter();
  const photoId = useId();
  const [name, setName] = useState(me.name);
  const [email, setEmail] = useState(me.email ?? "");
  const [avatarUrl, setAvatarUrl] = useState(me.avatarUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changes: Record<string, unknown> = {};
  if (name.trim() !== me.name) changes.name = name.trim();
  if (email.trim() !== (me.email ?? "")) changes.email = email.trim() || null;
  if (avatarUrl !== (me.avatarUrl ?? null)) changes.avatarUrl = avatarUrl;
  const dirty = Object.keys(changes).length > 0;
  const nameOk = name.trim().length >= 2;
  const emailOk = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!dirty || !nameOk || !emailOk || uploading) return;
    setSaving(true);
    setError(null);
    try {
      await api<MeUser>("/me", { method: "PATCH", body: changes });
      toast("Profile saved");
      router.refresh();
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      setError(errorMessage(err, "We couldn't save your profile. Try again."));
    } finally {
      setSaving(false);
    }
  }

  async function pickPhoto(file: File) {
    setUploading(true);
    setError(null);
    try {
      setAvatarUrl(await uploadPhoto(file));
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      setError(errorMessage(err, "We couldn't upload that photo. Try a JPG or PNG."));
    } finally {
      setUploading(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <fieldset>
        <legend className={labelStyles}>Profile photo</legend>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar seed={me.id} name={name || me.name} image={avatarUrl ?? undefined} size={80} />
          <label
            htmlFor={photoId}
            className={buttonStyles("outline", "sm", `cursor-pointer has-[:focus-visible]:shadow-[inset_0_0_0_2px_var(--color-fg)] ${uploading ? "pointer-events-none opacity-60" : ""}`)}
          >
            <ImagePlus className="-ml-1 size-4" aria-hidden />
            {uploading ? "Uploading…" : avatarUrl ? "Change photo" : "Add a photo"}
            <input
              id={photoId}
              type="file"
              accept="image/*"
              disabled={uploading}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void pickPhoto(file);
              }}
            />
          </label>
          {avatarUrl && (
            <button type="button" onClick={() => setAvatarUrl(null)} className={buttonStyles("ghost", "sm", "px-2")}>
              Remove
            </button>
          )}
        </div>
        <p className="mt-2 text-sm text-subdued">Buyers and sellers see it beside your name. Without one, your initials show.</p>
      </fieldset>

      <div>
        <label htmlFor="profile-name" className={labelStyles}>
          Name
        </label>
        <input
          id="profile-name"
          value={name}
          maxLength={80}
          autoComplete="name"
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!nameOk || undefined}
          className={`${inputStyles} ${fieldHeight}`}
        />
      </div>

      <div>
        <label htmlFor="profile-email" className={labelStyles}>
          Email <span className="font-normal text-subdued">(optional, never shown to others)</span>
        </label>
        <input
          id="profile-email"
          type="email"
          value={email}
          autoComplete="email"
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!emailOk || undefined}
          className={`${inputStyles} ${fieldHeight}`}
        />
      </div>

      <div>
        <p className={labelStyles}>Phone number</p>
        <p className="tabular text-fg">{me.phone}</p>
        <p className="mt-1 text-sm text-subdued">
          It&apos;s how you sign in, so it can&apos;t be changed here. A shop&apos;s WhatsApp number is changed from{" "}
          <Link href="/dashboard/storefront" className="font-bold text-fg hover:underline">
            your shop settings
          </Link>
          .
        </p>
      </div>

      {(!nameOk || !emailOk) && (
        <p className="text-sm text-negative">{!nameOk ? "Your name needs at least 2 characters." : "That email doesn't look right."}</p>
      )}
      {error && <p className="text-sm text-negative">{error}</p>}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={!dirty || saving || uploading || !nameOk || !emailOk} className={buttonStyles("primary", "md")}>
          {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </button>
        <Link href={`/profile/${me.id}`} className={buttonStyles("outline", "md")}>
          View public profile
        </Link>
      </div>
    </form>
  );
}
