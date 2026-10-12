"use client";

import { useEffect } from "react";
import { Bookmark, Share } from "lucide-react";
import type { Listing, RecentEntry, Storefront } from "@/lib/types";
import { isFollowing, isSaved, useLibrary, useLibraryActions, useSession } from "@/lib/session";
import { toast } from "@/lib/toast-store";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";

/**
 * Save a listing to "Saved & following". Signed out, it sends you to sign in.
 * - "corner": the bookmark on a card's photo, always visible (touch too);
 *   turns green and filled once saved.
 * - "icon": the 32px bookmark of an entity action bar.
 * - "small": the 18px version that sits beside the item in the chat bar.
 */
export function SaveButton({ listing, variant = "icon" }: { listing: Listing; variant?: "corner" | "icon" | "small" }) {
  const library = useLibrary();
  const { toggleSaved } = useLibraryActions();
  const saved = isSaved(library, listing.id);
  const label = saved ? `Remove ${listing.title} from saved items` : `Save ${listing.title}`;

  async function onClick(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    const next = await toggleSaved(listing);
    if (next !== null) toast(next ? "Saved — find it under Saved items" : "Removed from saved items");
  }

  if (variant === "corner") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={saved}
        title={saved ? "Saved" : "Save"}
        className={`relative z-10 flex size-9 items-center justify-center rounded-full backdrop-blur-sm transition-[transform,background-color] duration-100 hover:scale-[1.06] active:scale-100 ${
          saved ? "bg-accent text-on-accent" : "bg-black/60 text-fg hover:bg-black/80"
        }`}
      >
        <Bookmark className={`size-[1.125rem] ${saved ? "fill-current" : ""}`} strokeWidth={2.25} aria-hidden />
      </button>
    );
  }

  if (variant === "small") {
    return (
      <button type="button" onClick={onClick} aria-label={label} aria-pressed={saved} className={iconButtonStyles("sm")}>
        <Bookmark
          className={`size-[1.125rem] ${saved ? "fill-accent text-accent" : ""}`}
          strokeWidth={2}
          aria-hidden
        />
      </button>
    );
  }

  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={saved} className={iconButtonStyles("md")}>
      <Bookmark className={`size-7 ${saved ? "fill-accent text-accent" : ""}`} strokeWidth={1.75} aria-hidden />
    </button>
  );
}

/** Follow a shop: the outline Follow / Following pill. */
export function FollowButton({ storefront }: { storefront: Storefront }) {
  const { me } = useSession();
  const library = useLibrary();
  const { toggleFollowing } = useLibraryActions();
  const following = isFollowing(library, storefront.id);
  // You don't follow your own shop.
  if (me?.id === storefront.ownerId) return null;

  async function onClick(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    const next = await toggleFollowing(storefront);
    if (next !== null) toast(next ? `Following ${storefront.name}` : `Unfollowed ${storefront.name}`);
  }

  return (
    <button type="button" onClick={onClick} aria-pressed={following} className={buttonStyles("outline", "sm", "min-w-[6.5rem]")}>
      {following ? "Following" : "Follow"}
    </button>
  );
}

/** Copies the canonical URL (or opens the native share sheet on touch devices). */
export function ShareButton({ path, title }: { path: string; title: string }) {
  async function onClick() {
    const url = `${window.location.origin}${path}`;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // dismissed — fall through to copying
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied to clipboard");
    } catch {
      toast("Couldn't copy the link — copy it from the address bar");
    }
  }
  return (
    <button type="button" onClick={onClick} aria-label={`Share ${title}`} className={iconButtonStyles("md")}>
      <Share className="size-6" strokeWidth={1.75} aria-hidden />
    </button>
  );
}

export async function copyText(text: string, success = "Link copied to clipboard") {
  try {
    await navigator.clipboard.writeText(text);
    toast(success);
  } catch {
    toast("Couldn't copy — select and copy it manually");
  }
}

/** Records a visit for the "Recently viewed" shelf (signed in only). Renders nothing. */
export function RecordView({ entry }: { entry: RecentEntry }) {
  const { recordView } = useLibraryActions();
  const key = `${entry.kind}:${entry.id}`;
  useEffect(() => {
    recordView(entry);
    // Once per page, not per re-render: the entry object is rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
