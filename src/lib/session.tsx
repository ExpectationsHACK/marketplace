"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Library, Listing, MeUser, RecentEntry, Storefront } from "./types";
import { api, goToSignIn, isUnauthorized } from "./api/client";
import { toast } from "./toast-store";
import { forgetThisDevice } from "./pwa";

// Who is signed in, their shop, and their "Saved & following" library.
// The root layout loads all three on the server (lib/api/server.ts →
// getSession) and hands them down here, so the first paint is already
// personal. Saves and follows update instantly and roll back if the API
// refuses; a router.refresh() brings fresh server data, which this adopts.

export interface ClientSession {
  me: MeUser;
  myShop: Storefront | null;
  library: Library;
}

interface SessionValue {
  me: MeUser | null;
  myShop: Storefront | null;
  library: Library;
  /** Returns the new saved state, or null if it couldn't change. */
  toggleSaved: (listing: Listing) => Promise<boolean | null>;
  /** Returns the new following state, or null if it couldn't change. */
  toggleFollowing: (shop: Storefront) => Promise<boolean | null>;
  recordView: (entry: RecentEntry) => void;
}

const EMPTY_LIBRARY: Library = { saved: [], following: [], recent: [] };
const RECENT_LIMIT = 12;

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({
  session,
  clearStaleCookie = false,
  children,
}: {
  session: ClientSession | null;
  /** The API refused this browser's session cookie: drop it, so later requests go out signed out. */
  clearStaleCookie?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    if (clearStaleCookie) fetch("/auth/session", { method: "DELETE" }).catch(() => {});
  }, [clearStaleCookie]);

  const [library, setLibrary] = useState<Library>(session?.library ?? EMPTY_LIBRARY);
  // Fresh server data (a refresh, or signing in or out): adopt its library.
  const [syncedFrom, setSyncedFrom] = useState(session);
  if (session !== syncedFrom) {
    setSyncedFrom(session);
    setLibrary(session?.library ?? EMPTY_LIBRARY);
  }

  async function toggleSaved(listing: Listing): Promise<boolean | null> {
    if (!session) {
      goToSignIn();
      return null;
    }
    const previous = library.saved.find((e) => e.listingId === listing.id);
    const remove = (lib: Library) => ({ ...lib, saved: lib.saved.filter((e) => e.listingId !== listing.id) });
    const add = (lib: Library, entry = { listingId: listing.id, at: new Date().toISOString(), listing }) => ({
      ...lib,
      saved: [entry, ...lib.saved.filter((e) => e.listingId !== listing.id)],
    });

    setLibrary((lib) => (previous ? remove(lib) : add(lib)));
    try {
      await api(`/me/saved/${encodeURIComponent(listing.id)}`, { method: previous ? "DELETE" : "PUT" });
      return !previous;
    } catch (error) {
      setLibrary((lib) => (previous ? add(lib, previous) : remove(lib)));
      if (isUnauthorized(error)) goToSignIn();
      else toast("Couldn't update your saved items. Try again.");
      return null;
    }
  }

  async function toggleFollowing(shop: Storefront): Promise<boolean | null> {
    if (!session) {
      goToSignIn();
      return null;
    }
    const previous = library.following.find((e) => e.storefrontId === shop.id);
    const remove = (lib: Library) => ({ ...lib, following: lib.following.filter((e) => e.storefrontId !== shop.id) });
    const add = (lib: Library, entry = { storefrontId: shop.id, at: new Date().toISOString(), storefront: shop }) => ({
      ...lib,
      following: [entry, ...lib.following.filter((e) => e.storefrontId !== shop.id)],
    });

    setLibrary((lib) => (previous ? remove(lib) : add(lib)));
    try {
      await api(`/me/following/${encodeURIComponent(shop.id)}`, { method: previous ? "DELETE" : "PUT" });
      return !previous;
    } catch (error) {
      setLibrary((lib) => (previous ? add(lib, previous) : remove(lib)));
      if (isUnauthorized(error)) goToSignIn();
      else toast("Couldn't update the shops you follow. Try again.");
      return null;
    }
  }

  function recordView(entry: RecentEntry) {
    if (!session) return;
    setLibrary((lib) => ({
      ...lib,
      recent: [entry, ...lib.recent.filter((e) => !(e.kind === entry.kind && e.id === entry.id))].slice(0, RECENT_LIMIT),
    }));
    // Best effort: a missed "recently viewed" isn't worth bothering anyone about.
    api("/me/recent", { method: "POST", body: { kind: entry.kind, id: entry.id } }).catch(() => {});
  }

  const value: SessionValue = {
    me: session?.me ?? null,
    myShop: session?.myShop ?? null,
    library,
    toggleSaved,
    toggleFollowing,
    recordView,
  };
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

function useSessionValue(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("SessionProvider is missing from the layout");
  return value;
}

/** The signed-in person and their shop (both null when signed out). */
export function useSession(): { me: MeUser | null; myShop: Storefront | null } {
  const { me, myShop } = useSessionValue();
  return { me, myShop };
}

export function useLibrary(): Library {
  return useSessionValue().library;
}

export function useLibraryActions() {
  const { toggleSaved, toggleFollowing, recordView } = useSessionValue();
  return { toggleSaved, toggleFollowing, recordView };
}

export function isSaved(library: Library, listingId: string) {
  return library.saved.some((e) => e.listingId === listingId);
}

export function isFollowing(library: Library, storefrontId: string) {
  return library.following.some((e) => e.storefrontId === storefrontId);
}

/** Signs out and reloads, so every server-rendered piece of the page drops personal data. */
export async function signOut() {
  await forgetThisDevice();
  await fetch("/auth/session", { method: "DELETE" });
  // A full load on purpose: client stores (chats, library) still hold the previous person's data.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/");
}
