"use client";

/**
 * Counts a shop-page view or a WhatsApp tap for the seller's stats. Fire and
 * forget: `keepalive` lets a tap finish sending while WhatsApp opens, and a
 * failure never gets in the buyer's way. The API counts each visitor once a
 * day and ignores the owner's own visits.
 */
export function recordShopEvent(storefrontId: string, kind: "VIEW" | "WHATSAPP_TAP") {
  void fetch(`/api/storefronts/${encodeURIComponent(storefrontId)}/events`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind }),
    keepalive: true,
  }).catch(() => {});
}
