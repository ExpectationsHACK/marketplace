"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LocateFixed, X } from "lucide-react";
import { toast } from "@/lib/toast-store";
import { chipStyles } from "@/components/ui/button";

/**
 * "Near me": asks the browser for a position only when tapped, rounds it to
 * two decimals (about a kilometre) so the URL never carries an exact spot,
 * and hands it to the page as ?lat=&lng=.
 */
export function NearMeChip({ active, hrefFor }: { active: boolean; hrefFor: (near: { lat: number; lng: number } | null) => string }) {
  const router = useRouter();
  const [locating, setLocating] = useState(false);

  if (active) {
    return (
      <button type="button" onClick={() => router.replace(hrefFor(null), { scroll: false })} aria-pressed className={chipStyles(true)}>
        <LocateFixed className="size-4" aria-hidden />
        Near me
        <X className="-mr-1 size-3.5" aria-label="Clear" />
      </button>
    );
  }

  function locate() {
    if (!("geolocation" in navigator)) return toast("Your browser can't share a location.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const round = (n: number) => Math.round(n * 100) / 100;
        router.replace(hrefFor({ lat: round(coords.latitude), lng: round(coords.longitude) }), { scroll: false });
      },
      () => {
        setLocating(false);
        toast("We couldn't get your location. Allow it in your browser, or pick a city instead.");
      },
      { maximumAge: 10 * 60_000, timeout: 10_000 },
    );
  }

  return (
    <button type="button" onClick={locate} disabled={locating} aria-pressed={false} className={chipStyles(false)}>
      <LocateFixed className="size-4" aria-hidden />
      {locating ? "Locating…" : "Near me"}
    </button>
  );
}
