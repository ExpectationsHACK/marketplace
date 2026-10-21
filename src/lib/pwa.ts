"use client";

import { api } from "@/lib/api/client";

// The installed-app side of Sokoni: the service worker (public/sw.js), web push
// on this device, and what signing out must undo. Push subscriptions are tied
// to the signed-in device session on the API, so signing out elsewhere also
// stops them; signing out here removes this browser's subscription at once.

export const SW_URL = process.env.NODE_ENV === "development" ? "/sw.js?dev=1" : "/sw.js";

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register(SW_URL, { scope: "/", updateViaCache: "none" }).catch(() => {
    // No service worker (private window, blocked): the site still works, just not offline.
  });
}

/**
 * - `unsupported`: this browser can't receive push at all.
 * - `install-first`: iPhone and iPad only receive push from Sokoni added to the Home Screen.
 * - `denied`: notifications are blocked for this site in browser settings.
 * - `ready`: can be turned on.
 */
export type PushSupport = "unsupported" | "install-first" | "denied" | "ready";

export function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const capable = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!capable) return isIos() && !isStandalone() ? "install-first" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ready";
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Asks permission (if needed), subscribes this browser, and registers it with the API. */
export async function enablePush(): Promise<"on" | "denied" | "unavailable"> {
  const config = await api<{ enabled: boolean; publicKey?: string }>("/push/config");
  if (!config.enabled || !config.publicKey) return "unavailable";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  const registration = (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register(SW_URL, { scope: "/", updateViaCache: "none" }));
  await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  const subscription = existing ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(config.publicKey) }));
  const json = subscription.toJSON();
  await api("/me/push-subscriptions", { method: "POST", body: { endpoint: json.endpoint, keys: json.keys } });
  return "on";
}

/** Stops push on this browser, here and on the API. */
export async function disablePush() {
  const subscription = await currentPushSubscription();
  if (!subscription) return;
  await api("/me/push-subscriptions", { method: "DELETE", body: { endpoint: subscription.endpoint } }).catch(() => {});
  await subscription.unsubscribe().catch(() => {});
}

/** Before signing out: no more notifications on this device, and no saved copies of pages that showed this person's account. */
export async function forgetThisDevice() {
  await disablePush().catch(() => {});
  if ("caches" in window) await Promise.all(["sokoni-pages", "sokoni-photos"].map((name) => caches.delete(name))).catch(() => {});
}
