"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Download, FileUp, X } from "lucide-react";
import { IMPORT_MAX, IMPORT_TEMPLATE, readProducts, type ImportRow } from "@/lib/product-import";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";

/**
 * "Import from CSV": pick a spreadsheet export, see which rows are ready and
 * what's wrong with the rest, then add the ready ones in one go. Photos are
 * added afterwards, per product.
 */
export function ProductImport({ storefrontId, defaultCurrency }: { storefrontId: string; defaultCurrency: string }) {
  const router = useRouter();
  const inputId = useId();
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const ready = rows?.flatMap((r) => (r.product ? [r.product] : [])) ?? [];
  const problems = rows?.filter((r) => r.errors.length > 0) ?? [];

  async function read(file: File) {
    setFileError(null);
    setRows(null);
    if (file.size > 1_000_000) return setFileError("That file is too big. Keep it under 1 MB.");
    const { rows, error } = readProducts(await file.text(), defaultCurrency);
    if (error) setFileError(error);
    else setRows(rows);
  }

  async function add() {
    setSending(true);
    try {
      const { created } = await api<{ created: number }>(`/storefronts/${encodeURIComponent(storefrontId)}/products/bulk`, {
        method: "POST",
        body: { products: ready },
      });
      toast(`${created} ${created === 1 ? "product" : "products"} added to your catalog`);
      setRows(null);
      router.refresh();
    } catch (err) {
      toast(errorMessage(err, "We couldn't add those products. Try again."));
    } finally {
      setSending(false);
    }
  }

  const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(IMPORT_TEMPLATE)}`;

  return (
    <div className="rounded-lg bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-bold">Import from a spreadsheet</h4>
          <p className="mt-0.5 text-sm text-subdued">
            A CSV with columns title, price, currency, category, description and in_stock. Up to {IMPORT_MAX} at a time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={templateHref} download="sokoni-products.csv" className={buttonStyles("ghost", "sm")}>
            <Download className="-ml-1 size-4" aria-hidden />
            Template
          </a>
          <label htmlFor={inputId} className={buttonStyles("outline", "sm", "cursor-pointer has-[:focus-visible]:shadow-[inset_0_0_0_2px_var(--color-fg)]")}>
            <FileUp className="-ml-1 size-4" aria-hidden />
            Choose CSV
            <input
              id={inputId}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void read(file);
              }}
            />
          </label>
        </div>
      </div>

      {fileError && <p className="mt-3 text-sm text-negative">{fileError}</p>}

      {rows && (
        <div className="mt-4 border-t border-line pt-4" aria-live="polite">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm">
              <span className="tabular font-bold text-fg">{ready.length}</span> ready
              {problems.length > 0 && (
                <>
                  {" "}
                  · <span className="tabular font-bold text-negative">{problems.length}</span> to fix
                </>
              )}
            </p>
            <button type="button" onClick={() => setRows(null)} aria-label="Cancel import" className={iconButtonStyles("sm", "-mr-1 -mt-1")}>
              <X className="size-4" aria-hidden />
            </button>
          </div>
          {problems.length > 0 && (
            <ul className="mt-3 max-h-48 space-y-1.5 overflow-y-auto text-sm">
              {problems.map((r) => (
                <li key={r.line} className="text-subdued">
                  <span className="tabular font-semibold text-fg">Line {r.line}:</span> {r.errors.join("; ")}
                </li>
              ))}
            </ul>
          )}
          {ready.length > 0 && (
            <ul className="mt-3 max-h-40 divide-y divide-line overflow-y-auto text-sm">
              {ready.map((p, i) => (
                <li key={i} className="flex justify-between gap-3 py-1.5">
                  <span className="truncate text-fg">{p.title}</span>
                  <span className="tabular shrink-0 text-subdued">
                    {p.currency} {p.price.toLocaleString("en-US")}
                    {!p.inStock && " · out of stock"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <button type="button" disabled={ready.length === 0 || sending} onClick={add} className={buttonStyles("primary", "sm", "mt-4")}>
            {sending ? "Adding…" : ready.length === 0 ? "Nothing to add yet" : `Add ${ready.length} ${ready.length === 1 ? "product" : "products"}`}
          </button>
          {problems.length > 0 && ready.length > 0 && (
            <p className="mt-2 text-xs text-subdued">Rows to fix are skipped. Fix them in your spreadsheet and import just those later.</p>
          )}
        </div>
      )}
    </div>
  );
}
