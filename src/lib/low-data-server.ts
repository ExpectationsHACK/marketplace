import "server-only";
import { cookies, headers } from "next/headers";
import { LOW_DATA_COOKIE, type LowDataMode } from "./low-data-shared";

/**
 * This visitor's low-data setting: their choice on this device (a cookie), or,
 * left on automatic, the browser's data saver (the Save-Data request header).
 */
export async function lowDataPreference(): Promise<{ mode: LowDataMode; active: boolean }> {
  const [jar, head] = await Promise.all([cookies(), headers()]);
  const saved = jar.get(LOW_DATA_COOKIE)?.value;
  const mode: LowDataMode = saved === "on" || saved === "off" ? saved : "auto";
  const active = mode === "on" || (mode === "auto" && head.get("save-data")?.toLowerCase() === "on");
  return { mode, active };
}
