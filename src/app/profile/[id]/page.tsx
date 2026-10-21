import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BadgeCheck, ChevronDown, Clock, MessageCircle, Phone, ShoppingBag, Star } from "lucide-react";
import type { Listing, Profile, Review, ReviewEligibility, Storefront } from "@/lib/types";
import { ReviewForm, ReviewReply } from "@/components/review-form";
import { api, apiOrNull, getSessionOrNull } from "@/lib/api/server";
import { trustLabel } from "@/lib/format";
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
  return user ? { title: user.name, description: `${user.name} on Sokoni — trust score ${user.trustScore}/100.` } : {};
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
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
  const firstName = user.name.split(" ")[0];
  const since = new Date(user.memberSince).toLocaleDateString("en-US", { year: "numeric", month: "long" });
  const { label } = trustLabel(user.trustScore);

  const signals = [
    {
      icon: BadgeCheck,
      title: user.verified ? "Identity verified" : "Identity not yet verified",
      body: user.verified ? "Government ID and selfie checked by Sokoni." : "This seller hasn't completed ID checks.",
      ok: user.verified,
    },
    { icon: Phone, title: "Phone confirmed", body: "Reachable on the number buyers chat with.", ok: true },
    {
      icon: Star,
      title: userReviews.length ? `${rating.toFixed(1)} from ${userReviews.length} ${userReviews.length === 1 ? "review" : "reviews"}` : "No reviews yet",
      body: "Left by buyers after a sale.",
      ok: userReviews.length > 0,
    },
    ...(user.responseTime
      ? [{ icon: Clock, title: user.responseTime[0].toUpperCase() + user.responseTime.slice(1), body: "Measured from their replies to buyers over the last six months.", ok: true }]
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
              <VerifiedBadge size={16} label={null} /> ID verified
            </span>
          ) : (
            <span>Not yet verified</span>
          )}
          <Dot />
          <span>Member since {since}</span>
          <Dot />
          <span>
            {userReviews.length} {userReviews.length === 1 ? "review" : "reviews"}
          </span>
        </>
      }
      actions={
        <>
          {isMe ? (
            <Link href="/dashboard" className={buttonStyles("primary", "lg")}>
              Open seller hub
            </Link>
          ) : (
            <Link href={`/messages?with=${user.id}`} className={buttonStyles("outline", "lg")}>
              <MessageCircle className="-ml-1 size-5" aria-hidden />
              Message
            </Link>
          )}
          <ShareButton path={`/profile/${user.id}`} title={user.name} />
        </>
      }
    >
      <div className={pagePad}>
        <section aria-labelledby="trust-heading" className="mb-10">
          <h2 id="trust-heading" className="text-2xl font-bold tracking-[-0.02em]">
            Trust
          </h2>
          <div className="mt-4 grid max-w-5xl grid-cols-1 gap-px overflow-hidden rounded-lg bg-line @3xl/main:grid-cols-[18rem_minmax(0,1fr)]">
            <div className="flex items-center gap-5 bg-surface p-6">
              <TrustRing score={user.trustScore} verified={user.verified} size={88} />
              <div>
                <p className="text-xl font-bold">{label}</p>
                <p className="mt-1 text-sm text-subdued">Trust score {user.trustScore} out of 100</p>
                {userReviews.length > 0 && (
                  <p className="tabular mt-2 flex items-center gap-1.5 text-sm font-bold">
                    <Star className="size-4 fill-fg" aria-hidden /> {rating.toFixed(1)} average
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
              How this score is worked out
              <ChevronDown className="size-5 text-subdued transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="px-5 pb-5">
              <p className="text-sm text-subdued">
                Every point comes from something that happened on Sokoni, never from what someone wrote about themselves.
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
                  <span>Trust score</span>
                  <span className="tabular">{user.trustScore}</span>
                </li>
              </ul>
            </div>
          </details>
          {isMe && !user.verified && (
            <Link href="/verify" className={buttonStyles("primary", "sm", "mt-4")}>
              Get verified
            </Link>
          )}
        </section>

        <section aria-labelledby="reviews-heading" className="mb-10">
          <h2 id="reviews-heading" className="text-2xl font-bold tracking-[-0.02em]">
            Reviews
          </h2>
          {eligibility?.canReview && <ReviewForm userId={user.id} firstName={firstName} invited={invited} />}
          {eligibility?.reason === "NO_CONVERSATION" && (
            <p className="mt-2 text-sm text-subdued">
              Reviews come from people who&apos;ve dealt with {firstName}: you can leave one after you&apos;ve chatted about a deal.
            </p>
          )}
          {userReviews.length === 0 ? (
            <p className="mt-4 text-subdued">No reviews yet.</p>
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
                      <Stars rating={review.rating} />
                    </div>
                    {review.verifiedPurchase && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-fg">
                        <ShoppingBag className="size-3.5" aria-hidden />
                        Verified purchase
                      </p>
                    )}
                    {review.comment && <p className="mt-3 leading-relaxed text-subdued">{review.comment}</p>}
                    <p className="mt-3 text-xs text-subdued">
                      {new Date(review.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                    </p>
                    <ReviewReply reviewId={review.id} reply={review.reply} canReply={isMe} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {storefront && (
          <Shelf title={isMe ? "Your shop" : "Shop"}>
            <ShopCard storefront={storefront} />
          </Shelf>
        )}

        {activeListings.length > 0 && (
          <Shelf title="Active listings">
            {activeListings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </Shelf>
        )}
      </div>
    </EntityPage>
  );
}
