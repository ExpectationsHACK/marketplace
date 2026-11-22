"use client";

import Link from "next/link";
import { useState } from "react";
import { Clock, Ellipsis, Flag, Link2, MapPin, MessageCircle, Pencil, Search, Star, User } from "lucide-react";
import type { Listing, Profile, Storefront } from "@/lib/types";
import { useFormat } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";
import { useSession } from "@/lib/session";
import { seedColor } from "@/lib/placeholder";
import { Avatar, Cover, ShopLogo } from "@/components/ui/cover";
import { TrustRing } from "@/components/ui/trust-ring";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { EntityPage, Dot } from "@/components/entity";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { ListingCard } from "@/components/listing-card";
import { Shelf, pagePad } from "@/components/shelf";
import { RecordView, SaveButton, ShareButton, copyText } from "@/components/library-actions";
import { ReportDialog } from "@/components/report-dialog";
import { PhotoStrip, PhotoViewer } from "@/components/photo-gallery";
import { goToSignIn } from "@/lib/api/client";

const statusCopy: Partial<Record<Listing["status"], MessageKey>> = {
  SOLD: "item.sold",
  EXPIRED: "item.expired",
  REMOVED: "item.removed",
};

/**
 * A listing's page in Spotify's album grammar: cover beside a huge title,
 * an action bar (WhatsApp is the white primary; in-app chat beside it),
 * then the details, the seller's trust, and related shelves.
 */
export function ListingView({
  listing,
  seller,
  storefront,
  moreFromSeller,
  related,
}: {
  listing: Listing;
  /** The seller's full profile; null only if the account has gone. */
  seller: Profile | null;
  storefront: Storefront | null;
  moreFromSeller: Listing[];
  related: Listing[];
}) {
  const { me } = useSession();
  const f = useFormat();
  const { t } = f;
  const [reporting, setReporting] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const categoryLabel = f.category(listing.category);
  const price = f.price(listing.price, listing.currency);
  const waMessage = t("wa.listing", { name: seller?.name.split(" ")[0] ?? t("wa.there"), title: listing.title });
  const live = listing.status === "ACTIVE";
  const isMine = listing.sellerId === me?.id;
  const whatsappNumber = storefront?.whatsappNumber ?? seller?.phone;
  const place = listing.location.country ? `${listing.location.city}, ${listing.location.country}` : listing.location.city;
  const messageHref = seller ? `/messages?with=${seller.id}&listing=${listing.id}` : "/messages";

  return (
    <>
      <RecordView entry={{ kind: "listing", id: listing.id, at: new Date().toISOString(), listing }} />
      <EntityPage
        color={seedColor(listing.id)}
        art={
          listing.images.length > 0 ? (
            <button type="button" onClick={() => setViewing(0)} aria-label={listing.images.length === 1 ? t("item.viewPhoto") : t("item.viewPhotos", { count: listing.images.length })} className="block w-full cursor-zoom-in">
              <Cover seed={listing.id} image={listing.images[0]} title={listing.title} category={listing.category} className="aspect-square w-full" />
            </button>
          ) : (
            <Cover seed={listing.id} title={listing.title} category={listing.category} className="aspect-square w-full" />
          )
        }
        title={listing.title}
        meta={
          <>
            <Link href={`/listings/${listing.category}`} className="font-bold hover:underline">
              {categoryLabel}
            </Link>
            <Dot />
            {seller && (
              <Link href={`/profile/${seller.id}`} className="inline-flex items-center gap-1.5 font-bold hover:underline">
                <Avatar seed={seller.id} name={seller.name} image={seller.avatarUrl} size={24} />
                {seller.name}
                {seller.verified && <VerifiedBadge size={16} label={t("verified.seller")} />}
              </Link>
            )}
            {seller && (
              <>
                <Dot />
                <Link href={`/profile/${seller.id}`} className="inline-flex items-center gap-1.5 font-bold hover:underline">
                  <TrustRing score={seller.trustScore} verified={seller.verified} size={18} stroke={2.5} />
                  {f.trust(seller.trustScore).label} · {seller.trustScore}
                </Link>
              </>
            )}
            <Dot />
            <span>{place}</span>
            <Dot />
            <time dateTime={listing.createdAt} suppressHydrationWarning>
              {f.ago(listing.createdAt)}
            </time>
            <Dot />
            <span className="tabular font-bold">{price}</span>
          </>
        }
        stickyAction={
          live && whatsappNumber && !isMine ? (
            <WhatsAppButton
              number={whatsappNumber}
              size="sm"
              label={t("item.chatWhatsApp")}
              message={waMessage}
            />
          ) : undefined
        }
        actions={
          <>
            {live && whatsappNumber && !isMine && (
              <WhatsAppButton
                number={whatsappNumber}
                size="lg"
                className="w-full sm:w-auto"
                label={t("item.chatWhatsApp")}
                message={waMessage}
              />
            )}
            {live && !isMine && (
              <Link href={messageHref} className={buttonStyles("outline", "lg", "w-full sm:w-auto")}>
                <MessageCircle className="-ml-1 size-5" aria-hidden />
                {t("item.messageSeller")}
              </Link>
            )}
            {isMine && listing.status !== "REMOVED" && (
              <Link href={`/dashboard/listings/${listing.id}`} className={buttonStyles("outline", "lg")}>
                <Pencil className="-ml-1 size-5" aria-hidden />
                {t("item.editListing")}
              </Link>
            )}
            {isMine && (
              <Link href="/dashboard/listings" className={buttonStyles("outline", "lg")}>
                {t("item.manageListing")}
              </Link>
            )}
            <div className="flex items-center gap-2">
              <SaveButton listing={listing} />
              <ShareButton path={`/listing/${listing.id}`} title={listing.title} />
              <Menu
                label={t("item.moreOptions", { title: listing.title })}
                align="start"
                buttonClassName={iconButtonStyles("md")}
                trigger={<Ellipsis className="size-7" aria-hidden />}
                items={[
                  ...(seller ? [{ label: t("item.goToSeller"), icon: User, href: `/profile/${seller.id}` }] : []),
                  {
                    label: t("item.copyLink"),
                    icon: Link2,
                    onSelect: () => copyText(`${window.location.origin}/listing/${listing.id}`),
                  },
                  ...(!isMine
                    ? [
                        {
                          label: t("item.reportListing"),
                          icon: Flag,
                          divider: true,
                          onSelect: () => (me ? setReporting(true) : goToSignIn()),
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          </>
        }
      >
        <div className={`${pagePad} grid grid-cols-1 gap-10 pb-6 @4xl/main:grid-cols-[minmax(0,1fr)_20rem] @5xl/main:grid-cols-[minmax(0,1fr)_24rem]`}>
          <div className="min-w-0">
            {!live && statusCopy[listing.status] && (
              <p className="mb-6 rounded-lg bg-surface px-4 py-3 font-semibold text-fg">{t(statusCopy[listing.status]!)}</p>
            )}

            {listing.images.length > 1 && <PhotoStrip images={listing.images} title={listing.title} onOpen={setViewing} />}

            <section aria-labelledby="about-listing">
              <h2 id="about-listing" className="text-2xl font-bold tracking-[-0.02em]">
                {t("item.about")}
              </h2>
              <p className="mt-3 max-w-[65ch] whitespace-pre-line text-base leading-relaxed text-subdued">{listing.description}</p>
            </section>

            <dl className="mt-8 grid max-w-2xl grid-cols-1 border-t border-line text-sm sm:grid-cols-2">
              {[
                [t("item.category"), categoryLabel],
                [t("item.location"), place],
                [t("item.price"), price],
                [t("item.status"), live ? t("item.available") : f.status(listing.status)],
              ].map(([term, value]) => (
                <div key={term} className="flex justify-between gap-4 border-b border-line py-3 sm:pr-6 sm:[&:nth-child(even)]:pl-6 sm:[&:nth-child(even)]:pr-0">
                  <dt className="text-subdued">{term}</dt>
                  <dd className="tabular text-right font-semibold text-fg">{value}</dd>
                </div>
              ))}
            </dl>

            {live && !isMine && <BuyingTips />}
          </div>

          {seller && (
            <SellerCard seller={seller} storefront={storefront} messageHref={isMine ? undefined : messageHref} />
          )}
        </div>

        <div className={pagePad}>
          {moreFromSeller.length > 0 && seller && (
            <Shelf title={t("item.moreFrom", { name: seller.name.split(" ")[0] })} href={`/profile/${seller.id}`}>
              {moreFromSeller.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </Shelf>
          )}
          {related.length > 0 && (
            <Shelf title={t("item.moreIn", { category: categoryLabel })} href={`/listings/${listing.category}`}>
              {related.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </Shelf>
          )}
        </div>
      </EntityPage>
      <ReportDialog listingId={listing.id} open={reporting} onClose={() => setReporting(false)} />
      <PhotoViewer images={listing.images} title={listing.title} index={viewing} onIndex={setViewing} />
    </>
  );
}

export function SellerCard({
  seller,
  storefront,
  messageHref,
}: {
  seller: Profile;
  storefront: Storefront | null;
  messageHref?: string;
}) {
  const f = useFormat();
  const { t } = f;
  const { rating, reviewCount } = seller;
  const response = seller.responseTime ? seller.responseTime[0].toUpperCase() + seller.responseTime.slice(1) : null;
  return (
    <aside aria-label={t("seller.label")} className="h-fit rounded-lg bg-surface p-5">
      <h2 className="font-bold text-fg">{t("seller.soldBy")}</h2>
      <Link href={`/profile/${seller.id}`} className="group mt-4 flex items-center gap-3">
        <Avatar seed={seller.id} name={seller.name} image={seller.avatarUrl} size={56} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-lg font-bold text-fg group-hover:underline">
            <span className="truncate">{seller.name}</span>
            {seller.verified && <VerifiedBadge size={18} label={t("verified.id")} />}
          </span>
          <span className="block text-sm text-subdued">{t("seller.memberSince", { year: new Date(seller.memberSince).getFullYear() })}</span>
        </span>
      </Link>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-5">
        <TrustRing score={seller.trustScore} verified={seller.verified} size={48} showLabel />
        {reviewCount > 0 && (
          <span className="text-right text-sm text-subdued">
            <span className="tabular flex items-center justify-end gap-1 font-bold text-fg">
              <Star className="size-4 fill-fg text-fg" aria-hidden />
              {rating.toFixed(1)}
            </span>
            {t(reviewCount === 1 ? "seller.review" : "seller.reviews", { count: reviewCount })}
          </span>
        )}
      </div>

      {response && (
        <p className="mt-4 flex items-center gap-2 text-sm text-subdued">
          <Clock className="size-4 shrink-0" aria-hidden />
          {response}
        </p>
      )}

      {storefront && (
        <Link
          href={`/s/${storefront.slug}`}
          className="mt-4 flex items-center gap-3 rounded-md bg-tint p-2 transition-colors hover:bg-tint-hi"
        >
          <ShopLogo shop={storefront} size={40} />
          <span className="min-w-0">
            <span className="block text-xs text-subdued">{t("seller.alsoShop")}</span>
            <span className="block truncate font-bold text-fg">{storefront.name}</span>
          </span>
        </Link>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {messageHref && (
          <Link href={messageHref} className={buttonStyles("outline", "sm")}>
            <MessageCircle className="-ml-1 size-4" aria-hidden />
            {t("seller.message")}
          </Link>
        )}
        <Link href={`/profile/${seller.id}`} className={buttonStyles("outline", "sm")}>
          {t("seller.viewProfile")}
        </Link>
      </div>
    </aside>
  );
}

const TIPS: { icon: typeof Flag; title: MessageKey; body: MessageKey }[] = [
  { icon: MessageCircle, title: "tips.askTitle", body: "tips.askBody" },
  { icon: MapPin, title: "tips.meetTitle", body: "tips.meetBody" },
  { icon: Search, title: "tips.checkTitle", body: "tips.checkBody" },
  { icon: Flag, title: "tips.reportTitle", body: "tips.reportBody" },
];

function BuyingTips() {
  const { t } = useFormat();
  return (
    <section aria-labelledby="tips-heading" className="mt-10 max-w-3xl rounded-lg bg-surface p-5 sm:p-6">
      <h2 id="tips-heading" className="text-xl font-bold">
        {t("tips.title")}
      </h2>
      <ul className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
        {TIPS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint-hi text-fg">
              <Icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-bold text-fg">{t(title)}</span>
              <span className="mt-0.5 block text-sm text-subdued">{t(body)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
