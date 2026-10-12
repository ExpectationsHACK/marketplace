"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/session";
import { startLive } from "@/lib/live";

/** Keeps this tab's live connection open while someone is signed in. Renders nothing. */
export function LiveUpdates() {
  const { me } = useSession();
  const signedIn = Boolean(me);
  useEffect(() => (signedIn ? startLive() : undefined), [signedIn]);
  return null;
}
