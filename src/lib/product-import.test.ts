import { describe, expect, it } from "vitest";
import { IMPORT_TEMPLATE, parseCsv, readProducts } from "./product-import";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, CRLF, a BOM and blank lines", () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\nlast,\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
      ["last", ""],
    ]);
  });

  it("keeps newlines inside quoted fields", () => {
    expect(parseCsv('t,d\none,"line 1\nline 2"')).toEqual([
      ["t", "d"],
      ["one", "line 1\nline 2"],
    ]);
  });
});

describe("readProducts", () => {
  it("reads the template's example row", () => {
    const { rows, error } = readProducts(IMPORT_TEMPLATE, "NGN");
    expect(error).toBeUndefined();
    expect(rows).toEqual([
      {
        line: 2,
        errors: [],
        product: {
          title: "Example: Ankara fabric, 6 yards",
          price: 18500,
          currency: "NGN",
          category: "Fabric",
          description: "Bright wax print, cotton. Describe size, colour and condition.",
          inStock: true,
        },
      },
    ]);
  });

  it("finds columns in any order, fills the currency and reads stock words", () => {
    const csv = "Description,Title,Price,Category,In Stock\nTen characters at least,Shea butter,\"2,500\",Skincare,sold out";
    expect(readProducts(csv, "GHS").rows[0]).toMatchObject({
      product: { title: "Shea butter", price: 2500, currency: "GHS", inStock: false },
    });
  });

  it("explains what's wrong with a bad row, by spreadsheet line", () => {
    const csv = "title,price,category,description\nok title,12.5,X,short";
    const [row] = readProducts(csv, "NGN").rows;
    expect(row.line).toBe(2);
    expect(row.errors).toEqual([
      "price must be a whole number",
      "category must be 2–40 characters",
      "description must be 10–2000 characters",
    ]);
  });

  it("rejects a file without the needed headers, or too many rows", () => {
    expect(readProducts("name,cost\nx,1", "NGN").error).toMatch(/title, price, category, description/);
    const big = "title,price,category,description\n" + "Item,1,Misc,Long enough text\n".repeat(101);
    expect(readProducts(big, "NGN").error).toMatch(/Up to 100/);
  });
});
