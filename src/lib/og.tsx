import "server-only";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { API_URL } from "@/lib/api/config";
import { seedColor } from "@/lib/placeholder";

// Link previews: the picture WhatsApp, Facebook and X show when someone shares
// a listing, product or shop. 1200x630, rendered per request from live data.

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

/** Prices by currency code ("NGN 380,000"): the preview font has no ₦, GH₵ or KSh glyphs. */
export function ogPrice(amount: number | undefined, currency: string): string {
  return amount === undefined ? "Contact for price" : `${currency} ${amount.toLocaleString("en-US")}`;
}

const UPLOAD = /^\/uploads\/[0-9a-f-]{36}\.(webp|jpg|png)$/;

/**
 * An uploaded photo as a PNG data URL (the image renderer can't read WebP).
 * Only our own /uploads paths, fetched from the API; anything else is skipped.
 */
async function photoData(path: string | undefined, width: number, height: number): Promise<string | null> {
  if (!path || !UPLOAD.test(path)) return null;
  try {
    const res = await fetch(`${API_URL}${path}`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const png = await sharp(Buffer.from(await res.arrayBuffer()), { limitInputPixels: 40_000_000 })
      .resize(width, height, { fit: "cover" })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

function Mark() {
  return (
    <svg viewBox="0 0 32 32" width="56" height="56">
      <circle cx="16" cy="16" r="11.5" fill="none" stroke="#1ed760" strokeWidth="5" strokeLinecap="round" strokeDasharray="50 72.3" transform="rotate(10.5 16 16)" />
      <circle cx="24.1" cy="7.9" r="3.1" fill="#ffffff" />
    </svg>
  );
}

/** The trust ring as a gauge: the person's score out of 100. */
function Ring({ score }: { score: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", position: "relative", width: 64, height: 64 }}>
      <svg width="64" height="64" viewBox="0 0 64 64" style={{ position: "absolute" }}>
        <circle cx="32" cy="32" r={r} fill="none" stroke="#2a2a2a" strokeWidth="6" />
        <circle cx="32" cy="32" r={r} fill="none" stroke="#1ed760" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(c * score) / 100} ${c}`} transform="rotate(-90 32 32)" />
      </svg>
      <span style={{ fontSize: 22, fontWeight: 700, color: "#ffffff" }}>{score}</span>
    </div>
  );
}

export interface ShareCard {
  /** Seeds the color panel when there's no photo. */
  id: string;
  title: string;
  /** Price, or "Contact for price". */
  headline?: string;
  /** e.g. "Lagos · For Sale". */
  meta: string;
  photo?: string;
  /** Square logo tiles for shops; landscape photos for things. */
  square?: boolean;
  seller?: { name: string; verified: boolean; trustScore?: number; shop?: boolean };
}

export async function shareImage(card: ShareCard) {
  const photoWidth = card.square ? 630 : 560;
  const photo = await photoData(card.photo, photoWidth, 630);
  const color = seedColor(card.id);
  const title = card.title.length > 90 ? `${card.title.slice(0, 88)}…` : card.title;

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#121212", color: "#ffffff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", width: photoWidth, height: 630, background: color, alignItems: "center", justifyContent: "center" }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG by ImageResponse, not a page
            <img src={photo} width={photoWidth} height={630} alt="" style={{ objectFit: "cover" }} />
          ) : (
            <span style={{ fontSize: 160, fontWeight: 800, opacity: 0.9 }}>{card.title.trim().charAt(0).toUpperCase()}</span>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "56px 56px 48px", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {card.headline && <span style={{ fontSize: 64, fontWeight: 800, letterSpacing: -2 }}>{card.headline}</span>}
            <span style={{ fontSize: card.headline ? 40 : 60, fontWeight: 700, marginTop: card.headline ? 12 : 0, lineHeight: 1.15, letterSpacing: -1 }}>{title}</span>
            <span style={{ fontSize: 28, color: "#b3b3b3", marginTop: 20 }}>{card.meta}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            {card.seller ? (
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                {card.seller.trustScore !== undefined && <Ring score={card.seller.trustScore} />}
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 28, fontWeight: 700 }}>{card.seller.name}</span>
                  <span style={{ fontSize: 22, color: card.seller.verified ? "#4cb3ff" : "#b3b3b3" }}>{card.seller.shop ? (card.seller.verified ? "Verified shop" : "Shop") : card.seller.verified ? "ID-verified seller" : "Seller"}</span>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex" }} />
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Mark />
              <span style={{ fontSize: 36, fontWeight: 800, letterSpacing: -1.5 }}>sokoni</span>
            </div>
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
