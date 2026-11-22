"use client";

import Link from "next/link";
import { useState } from "react";
import { MessageCircle, Pencil, Store } from "lucide-react";
import type { Product, ProductDetail, Profile } from "@/lib/types";
import { useFormat } from "@/lib/i18n/client";
import { useSession } from "@/lib/session";
import { seedColor } from "@/lib/placeholder";
import { recordShopEvent } from "@/lib/shop-stats";
import { Cover, ShopLogo } from "@/components/ui/cover";
import { TrustRing } from "@/components/ui/trust-ring";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { buttonStyles } from "@/components/ui/button";
import { EntityPage, Dot } from "@/components/entity";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { Shelf, pagePad } from "@/components/shelf";
import { ShareButton } from "@/components/library-actions";
import { PhotoStrip, PhotoViewer } from "@/components/photo-gallery";
import { ProductCard } from "@/components/product-card";
import { SellerCard } from "@/components/listing-view";

/**
 * One product from a shop: photos, price, stock and description, with
 * ordering on WhatsApp as the primary action, and the shop's trust beside it.
 */
export function ProductView({ product, owner, more }: { product: ProductDetail; owner: Profile | null; more: Product[] }) {
  const { me } = useSession();
  const f = useFormat();
  const { t } = f;
  const [viewing, setViewing] = useState<number | null>(null);
  const { storefront } = product;
  const isMine = storefront.ownerId === me?.id;
  const price = f.price(product.price, product.currency);
  const stock = product.inStock ? t("product.inStock") : t("product.outOfStock");
  const message = product.inStock
    ? t("wa.order", { shop: storefront.name, title: product.title, price })
    : t("wa.restock", { shop: storefront.name, title: product.title });
  const tap = () => recordShopEvent(storefront.id, "WHATSAPP_TAP");
  const order = (size: "sm" | "lg", className = "") =>
    storefront.whatsappNumber && !isMine ? (
      <WhatsAppButton
        number={storefront.whatsappNumber}
        size={size}
        className={className}
        label={product.inStock ? t("product.order") : t("product.askRestock")}
        message={message}
        onClick={tap}
      />
    ) : undefined;

  return (
    <>
      <EntityPage
        color={seedColor(product.id)}
        art={
          product.images.length > 0 ? (
            <button
              type="button"
              onClick={() => setViewing(0)}
              aria-label={product.images.length === 1 ? t("item.viewPhoto") : t("item.viewPhotos", { count: product.images.length })}
              className="block w-full cursor-zoom-in"
            >
              <Cover seed={product.id} image={product.images[0]} title={product.title} category={product.category} className="aspect-square w-full" />
            </button>
          ) : (
            <Cover seed={product.id} title={product.title} category={product.category} className="aspect-square w-full" />
          )
        }
        title={product.title}
        meta={
          <>
            <Link href={`/s/${storefront.slug}`} className="inline-flex items-center gap-1.5 font-bold hover:underline">
              <ShopLogo shop={storefront} size={24} />
              {storefront.name}
              {storefront.isVerified && <VerifiedBadge size={16} label={t("verified.shop")} />}
            </Link>
            {owner && (
              <>
                <Dot />
                <Link href={`/profile/${owner.id}`} className="inline-flex items-center gap-1.5 font-bold hover:underline">
                  <TrustRing score={owner.trustScore} verified={owner.verified} size={18} stroke={2.5} />
                  {f.trust(owner.trustScore).label} · {owner.trustScore}
                </Link>
              </>
            )}
            <Dot />
            <span>{product.category}</span>
            <Dot />
            <span className={product.inStock ? "" : "font-bold"}>{stock}</span>
            <Dot />
            <span className="tabular font-bold">{price}</span>
          </>
        }
        stickyAction={order("sm")}
        actions={
          <>
            {order("lg", "w-full sm:w-auto")}
            {isMine ? (
              <Link href="/dashboard/storefront" className={buttonStyles("outline", "lg")}>
                <Pencil className="-ml-1 size-5" aria-hidden />
                {t("product.manage")}
              </Link>
            ) : (
              owner && (
                <Link href={`/messages?with=${owner.id}`} className={buttonStyles("outline", "lg", "w-full sm:w-auto")}>
                  <MessageCircle className="-ml-1 size-5" aria-hidden />
                  {t("product.messageShop")}
                </Link>
              )
            )}
            <div className="flex items-center gap-2">
              <ShareButton path={`/product/${product.id}`} title={product.title} />
            </div>
          </>
        }
      >
        <div className={`${pagePad} grid grid-cols-1 gap-10 pb-6 @4xl/main:grid-cols-[minmax(0,1fr)_20rem] @5xl/main:grid-cols-[minmax(0,1fr)_24rem]`}>
          <div className="min-w-0">
            {!product.inStock && (
              <p className="mb-6 rounded-lg bg-surface px-4 py-3 font-semibold text-fg">{t("product.outNote")}</p>
            )}
            {product.images.length > 1 && <PhotoStrip images={product.images} title={product.title} onOpen={setViewing} />}
            <section aria-labelledby="about-product">
              <h2 id="about-product" className="text-2xl font-bold tracking-[-0.02em]">
                {t("product.about")}
              </h2>
              <p className="mt-3 max-w-[65ch] whitespace-pre-line text-base leading-relaxed text-subdued">{product.description}</p>
            </section>
            <dl className="mt-8 grid max-w-2xl grid-cols-1 border-t border-line text-sm sm:grid-cols-2">
              {[
                [t("item.price"), price],
                [t("product.availability"), stock],
                [t("item.category"), product.category],
                [t("product.shop"), storefront.city],
              ].map(([term, value]) => (
                <div key={term} className="flex justify-between gap-4 border-b border-line py-3 sm:pr-6 sm:[&:nth-child(even)]:pl-6 sm:[&:nth-child(even)]:pr-0">
                  <dt className="text-subdued">{term}</dt>
                  <dd className="tabular text-right font-semibold text-fg">{value}</dd>
                </div>
              ))}
            </dl>
            <Link href={`/s/${storefront.slug}`} className={buttonStyles("outline", "sm", "mt-6")}>
              <Store className="-ml-1 size-4" aria-hidden />
              {t("product.wholeShop")}
            </Link>
          </div>
          {owner && <SellerCard seller={owner} storefront={storefront} messageHref={isMine ? undefined : `/messages?with=${owner.id}`} />}
        </div>

        {more.length > 0 && (
          <div className={pagePad}>
            <Shelf title={t("item.moreFrom", { name: storefront.name })} href={`/s/${storefront.slug}`}>
              {more.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </Shelf>
          </div>
        )}
      </EntityPage>
      <PhotoViewer images={product.images} title={product.title} index={viewing} onIndex={setViewing} />
    </>
  );
}
