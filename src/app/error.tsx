"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CloudOff } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { reportError } from "@/lib/sentry";
import { useT } from "@/lib/i18n/client";

// A page couldn't load its data, most often because the API is unreachable.
export default function PageError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useT();
  useEffect(() => {
    console.error(error);
    reportError(error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-20 text-center">
      <CloudOff className="size-16 text-subdued" strokeWidth={1.25} aria-hidden />
      <h1 className="mt-6 text-[2rem] font-black leading-tight tracking-[-0.03em] text-fg sm:text-5xl">
        {t("error.title")}
      </h1>
      <p className="mt-3 max-w-md text-subdued">{t("error.body")}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className={buttonStyles("primary", "md")}>
          {t("action.retry")}
        </button>
        <Link href="/" className={buttonStyles("outline", "md")}>
          {t("nav.home")}
        </Link>
      </div>
    </div>
  );
}
