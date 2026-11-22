"use client";

import Link from "next/link";
import type { Product } from "@/lib/types";
import { useFormat } from "@/lib/i18n/client";
import { Cover } from "@/components/ui/cover";

/** A shop product in a shelf: 4:3 cover, price first, one stretched link. */
export function ProductCard({ product }: { product: Product }) {
  const f = useFormat();
  return (
    <article className="group relative rounded-card p-3 transition-colors duration-200 hover:bg-tint">
      <Cover
        seed={product.id}
        image={product.images[0]}
        title={product.title}
        category={product.category}
        className="mb-3 aspect-[4/3] w-full"
        rounded="rounded-md"
        decorative
      />
      <p className="tabular font-bold text-fg">{f.price(product.price, product.currency)}</p>
      <h3 className="mt-0.5 line-clamp-2 text-sm text-fg">
        <Link
          href={`/product/${product.id}`}
          className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-fg"
        >
          {product.title}
        </Link>
      </h3>
      <p className="mt-0.5 truncate text-sm text-subdued">{product.inStock ? product.category : f.t("product.outOfStock")}</p>
    </article>
  );
}
