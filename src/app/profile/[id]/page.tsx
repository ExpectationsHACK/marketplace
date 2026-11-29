import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BadgeCheck, ChevronDown, Clock, MessageCircle, Phone, ShoppingBag, Star } from "lucide-react";
import type { Listing, Profile, Review, ReviewEligibility, Storefront } from "@/lib/types";
import { ReviewForm, ReviewReply } from "@/components/review-form";
import { api, apiOrNull, getSessionOrNull } from "@/lib/api/server";
import { getFormat } from "@/lib/i18n/server";
import { seedColor } from "@/lib/placeholder";
import { Avatar, ShopArt } from "@/components/ui/cover";
import { TrustRing } from "@/components/ui/trust-ring";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { buttonStyles } from "@/components/ui/button";
import { EntityPage, Dot } from "@/components/entity";
import { ListingCard } from "@/components/listing-card";
import { ShopCard } from "@/components/shop-card";
import { Shelf, pagePad } from "@/components/shelf";
import { ShareButton } from "@/components/library-actions";

const getProfile = cache((id: string) => apiOrNull<Profile>(`/users/${encodeURIComponent(id)}`));

export async function generateMetadata({ params }: PageProps<"/profile/[id]">) {
  const user = await getProfile((await params).id);
  if (!user) return {};
  const { t } = await getFormat();
  return { title: user.name, description: t("profile.metaDescription", { name: user.name, score: user.trustScore }) };
}

function Stars({ rating, label }: { rating: number; label: string }) {
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={label}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} aria-hidden className={`size-4 ${i < rating ? "fill-fg text-fg" : "text-faint"}`} />
      ))}
    </span>
  );
}

export default async function ProfilePage({ params, searchParams }: PageProps<"/profile/[id]">) {
  const { id } = await params;
  const invited = (await searchParams).review === "1";
  const user = await getProfile(id);
  if (!user) notFound();

  const path = encodeURIComponent(user.id);
  const [userReviews, activeListings, storefront, session] = await Promise.all([
    api<Review[]>(`/users/${path}/reviews`),
    api<Listing[]>(`/users/${path}/listings`),
    apiOrNull<Storefront>(`/users/${path}/storefront`),
    getSessionOrNull(),
  ]);
  const { rating } = user;
  const isMe = user.id === session?.me.id;
  // Who may review is the API's call (only after a real exchange); ask only when it could be yes.
  const eligibility = session && !isMe ? await api<ReviewEligibility>(`/users/${path}/review-eligibility`) : null;
  const f = await getFormat(session?.me.locale);
  const { t } = f;
  const reviewCount = t(userReviews.length === 1 ? "seller.review" : "seller.reviews", { count: userReviews.length });
  const firstName = user.name.split(" ")[0];
  const since = f.date(user.memberSince, { year: "numeric", month: "long" });
  const { label } = f.trust(user.trustScore);

  const signals = [
    {
      icon: BadgeCheck,
      title: user.verified ? t("profile.idVerified") : t("profile.idNotVerified"),
      body: user.verified ? t("profile.idVerifiedBody") : t("profile.idNotVerifiedBody"),
      ok: user.verified,
    },
    { icon: Phone, title: t("profile.phone"), body: t("profile.phoneBody"), ok: true },
    {
      icon: Star,
      title: userReviews.length
        ? t(userReviews.length === 1 ? "profile.ratingFrom" : "profile.ratingFromMany", { rating: rating.toFixed(1), count: userReviews.length })
        : t("profile.noReviewsYet"),
      body: t("profile.reviewsBody"),
      ok: userReviews.length > 0,
    },
    ...(user.responseTime
      ? [{ icon: Clock, title: user.responseTime[0].toUpperCase() + user.responseTime.slice(1), body: t("profile.responseBody"), ok: true }]
      : []),
  ];

  return (
    <EntityPage
      color={seedColor(user.id)}
      round
      art={<ShopArt seed={user.id} name={user.name} image={user.avatarUrl} />}
      title={user.name}
      meta={
        <>
          {user.verified ? (
            <span className="inline-flex items-center gap-1.5 font-bold">
              <VerifiedBadge size={16} label={null} /> {t("verified.id")}
            </span>
          ) : (
            <span>{t("profile.notVerified")}</span>
          )}
          <Dot />
          <span>{t("profile.memberSince", { date: since })}</span>
          <Dot />
          <span>{reviewCount}</span>
        </>
      }
      actions={
        <>
          {isMe ? (
            <Link href="/dashboard" className={buttonStyles("primary", "lg")}>
              {t("profile.openHub")}
            </Link>
          ) : (
            <Link href={`/messages?with=${user.id}`} className={buttonStyles("outline", "lg")}>
              <MessageCircle className="-ml-1 size-5" aria-hidden />
              {t("seller.message")}
            </Link>
          )}
          <ShareButton path={`/profile/${user.id}`} title={user.name} />
        </>
      }
    >
      <div className={pagePad}>
        <section aria-labelledby="trust-heading" className="mb-10">
          <h2 id="trust-heading" className="text-2xl font-bold tracking-[-0.02em]">
            {t("profile.trust")}
          </h2>
          <div className="mt-4 grid max-w-5xl grid-cols-1 gap-px overflow-hidden rounded-lg bg-line @3xl/main:grid-cols-[18rem_minmax(0,1fr)]">
            <div className="flex items-center gap-5 bg-surface p-6">
              <TrustRing score={user.trustScore} verified={user.verified} size={88} />
              <div>
                <p className="text-xl font-bold">{label}</p>
                <p className="mt-1 text-sm text-subdued">{t("profile.scoreOf", { score: user.trustScore })}</p>
                {userReviews.length > 0 && (
                  <p className="tabular mt-2 flex items-center gap-1.5 text-sm font-bold">
                    <Star className="size-4 fill-fg" aria-hidden /> {t("profile.average", { rating: rating.toFixed(1) })}
                  </p>
                )}
              </div>
            </div>
            <ul className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2 sm:[&>li:last-child:nth-child(odd)]:col-span-2">
              {signals.map(({ icon: Icon, title, body, ok }) => (
                <li key={title} className="flex gap-3 bg-surface p-5">
                  <Icon className={`mt-0.5 size-5 shrink-0 ${ok ? "text-accent" : "text-faint"}`} aria-hidden />
                  <span>
                    <span className="block font-bold">{title}</span>
                    <span className="mt-0.5 block text-sm text-subdued">{body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <details className="group mt-2 max-w-5xl rounded-lg bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-bold [&::-webkit-details-marker]:hidden">
              {t("profile.how")}
              <ChevronDown className="size-5 text-subdued transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="px-5 pb-5">
              <p className="text-sm text-subdued">
                {t("profile.howBody")}
              </p>
              <ul className="mt-4 max-w-xl divide-y divide-line">
                {user.trustFactors.map((f) => (
                  <li key={f.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <span className="text-fg">{f.label}</span>
                    <span className={`tabular font-bold ${f.points < 0 ? "text-negative" : f.points > 0 ? "text-fg" : "text-subdued"}`}>
                      {f.points > 0 ? `+${f.points}` : f.points}
                    </span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-4 py-2.5 text-sm font-bold">
                  <span>{t("profile.scoreTotal")}</span>
                  <span className="tabular">{user.trustScore}</span>
                </li>
              </ul>
            </div>
          </details>
          {isMe && !user.verified && (
            <Link href="/verify" className={buttonStyles("primary", "sm", "mt-4")}>
              {t("profile.getVerified")}
            </Link>
          )}
        </section>

        <section aria-labelledby="reviews-heading" className="mb-10">
          <h2 id="reviews-heading" className="text-2xl font-bold tracking-[-0.02em]">
            {t("profile.reviews")}
          </h2>
          {eligibility?.canReview && <ReviewForm userId={user.id} firstName={firstName} invited={invited} />}
          {eligibility?.reason === "NO_CONVERSATION" && (
            <p className="mt-2 text-sm text-subdued">
              {t("profile.reviewRule", { name: firstName })}
            </p>
          )}
          {userReviews.length === 0 ? (
            <p className="mt-4 text-subdued">{t("profile.noReviews")}</p>
          ) : (
            <ul className="mt-4 grid max-w-5xl grid-cols-1 gap-2 @3xl/main:grid-cols-2">
              {userReviews.map((review) => {
                const { from } = review;
                return (
                  <li key={review.id} className="rounded-lg bg-surface p-5">
                    <div className="flex items-center justify-between gap-3">
                      <Link href={`/profile/${from.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
                        <Avatar seed={from.id} name={from.name} image={from.avatarUrl} size={32} />
                        <span className="truncate font-bold">{from.name}</span>
                      </Link>
                      <Stars rating={review.rating} label={t("profile.stars", { rating: review.rating })} />
                    </div>
                    {review.verifiedPurchase && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-fg">
                        <ShoppingBag className="size-3.5" aria-hidden />
                        {t("profile.verifiedPurchase")}
                      </p>
                    )}
                    {review.comment && <p className="mt-3 leading-relaxed text-subdued">{review.comment}</p>}
                    <p className="mt-3 text-xs text-subdued">
                      {f.date(review.createdAt, { month: "long", year: "numeric" })}
                    </p>
                    <ReviewReply reviewId={review.id} reply={review.reply} canReply={isMe} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {storefront && (
          <Shelf title={isMe ? t("profile.yourShop") : t("shop.label")}>
            <ShopCard storefront={storefront} />
          </Shelf>
        )}

        {activeListings.length > 0 && (
          <Shelf title={t("profile.activeListings")}>
            {activeListings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </Shelf>
        )}
      </div>
    </EntityPage>
  );
}
