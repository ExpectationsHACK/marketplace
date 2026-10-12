// Bulk product import: a CSV (what a spreadsheet exports) read in the browser,
// checked row by row against the same rules as the API, then sent in one go.

import { CURRENCIES } from "./format";

export const IMPORT_MAX = 100;
export const IMPORT_COLUMNS = ["title", "price", "currency", "category", "description", "in_stock"] as const;

export interface ImportProduct {
  title: string;
  price: number;
  currency: string;
  category: string;
  description: string;
  inStock: boolean;
}

export type ImportRow = { line: number; product: ImportProduct; errors: [] } | { line: number; product: null; errors: string[] };

/** RFC 4180-ish: commas, "quoted, fields", "" for a quote, CRLF or LF, a BOM from Excel. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const YES = new Set(["", "yes", "y", "true", "1", "in stock"]);
const NO = new Set(["no", "n", "false", "0", "out of stock", "sold out"]);

/**
 * Reads the header row to find the columns (any order; `in_stock` optional),
 * then checks each row. `defaultCurrency` fills an empty currency cell.
 */
export function readProducts(text: string, defaultCurrency: string): { rows: ImportRow[]; error?: string } {
  const [header, ...body] = parseCsv(text);
  if (!header) return { rows: [], error: "That file is empty." };
  const names = header.map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const col = (name: (typeof IMPORT_COLUMNS)[number]) => names.indexOf(name);
  const missing = IMPORT_COLUMNS.filter((c) => c !== "in_stock" && c !== "currency" && col(c) === -1);
  if (missing.length) return { rows: [], error: `The first row needs these column names: ${missing.join(", ")}.` };
  if (body.length === 0) return { rows: [], error: "No products found under the header row." };
  if (body.length > IMPORT_MAX) return { rows: [], error: `Up to ${IMPORT_MAX} products per file. This one has ${body.length}.` };

  const codes = new Set<string>(CURRENCIES.map((c) => c.code));
  const rows = body.map((cells, i): ImportRow => {
    const get = (name: (typeof IMPORT_COLUMNS)[number]) => (col(name) === -1 ? "" : (cells[col(name)] ?? "").trim());
    const errors: string[] = [];
    const title = get("title");
    const priceText = get("price").replace(/[,\s]/g, "");
    const price = Number(priceText);
    const currency = (get("currency") || defaultCurrency).toUpperCase();
    const category = get("category");
    const description = get("description");
    const stock = get("in_stock").toLowerCase();

    if (title.length < 3 || title.length > 80) errors.push("title must be 3–80 characters");
    if (priceText === "" || !Number.isInteger(price) || price < 0) errors.push("price must be a whole number");
    if (!codes.has(currency)) errors.push(`currency must be one of ${[...codes].join(", ")}`);
    if (category.length < 2 || category.length > 40) errors.push("category must be 2–40 characters");
    if (description.length < 10 || description.length > 2000) errors.push("description must be 10–2000 characters");
    if (!YES.has(stock) && !NO.has(stock)) errors.push('in_stock must be "yes" or "no"');

    const line = i + 2; // as the spreadsheet numbers it, header on line 1
    if (errors.length) return { line, product: null, errors };
    return { line, product: { title, price, currency, category, description, inStock: !NO.has(stock) }, errors: [] };
  });
  return { rows };
}

/** A template to download, so the columns are right first time. */
export const IMPORT_TEMPLATE =
  "title,price,currency,category,description,in_stock\n" +
  '"Example: Ankara fabric, 6 yards",18500,NGN,Fabric,"Bright wax print, cotton. Describe size, colour and condition.",yes\n';
