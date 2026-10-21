"use client";

import { createContext, useContext, type ReactNode } from "react";
import { LOW_DATA_COOKIE, type LowDataMode } from "./low-data-shared";

export type { LowDataMode };

// Low-data mode: every photo loads as its 480px thumbnail (a fraction of the
// bytes); the full photo only when someone opens it full screen and asks.
// Decided per request on the server (lib/low-data-server.ts) so the first
// render and hydration agree.


const LowDataContext = createContext<{ mode: LowDataMode; active: boolean }>({ mode: "auto", active: false });

export function LowDataProvider({ mode, active, children }: { mode: LowDataMode; active: boolean; children: ReactNode }) {
  return <LowDataContext.Provider value={{ mode, active }}>{children}</LowDataContext.Provider>;
}

export function useLowData() {
  return useContext(LowDataContext);
}


/** Saves the choice for a year on this device. "auto" follows the browser's data saver. */
export function setLowDataMode(mode: LowDataMode) {
  document.cookie =
    mode === "auto" ? `${LOW_DATA_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax` : `${LOW_DATA_COOKIE}=${mode}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
