// Domain types: the shapes the Sokoni API returns (see Monorepo Backend/API.md).
// Optional fields are omitted by the API when they have no value.

export type Role = "USER" | "ADMIN" | "MODERATOR";
export type Plan = "FREE" | "PRO" | "BUSINESS";
export type ListingStatus = "ACTIVE" | "SOLD" | "EXPIRED" | "REMOVED";
export type Category =
  | "FOR_SALE"
  | "HOUSING"
  | "JOBS"
  | "SERVICES"
  | "GIGS"
  | "COMMUNITY";
export type DomainStatus = "NONE" | "PENDING" | "VERIFIED";

export interface GeoLocation {
  lat: number;
  lng: number;
  city: string;
  country: string;
}

/** The person behind a listing, chat or review: enough to draw a trust ring. */
export interface SellerSummary {
  id: string;
  name: string;
  avatarUrl?: string;
  verified: boolean;
  trustScore: number; // 0-100
}

/** A public profile. */
export interface PublicUser extends SellerSummary {
  /** WhatsApp contact: only for people who sell (a shop or a live listing). A buyer's number is never shared. */
  phone?: string;
  role: Role;
  memberSince: string; // ISO date
  responseTime?: string; // e.g. "usually replies within an hour"
}

export interface TrustFactor {
  label: string;
  points: number;
}

/** A profile page: the person, their review summary, and why their trust score is what it is. */
export interface Profile extends PublicUser {
  rating: number;
  reviewCount: number;
  /** Every factor behind trustScore, with its points (they sum to the score, clamped 0–100). */
  trustFactors: TrustFactor[];
}

/** The signed-in user. */
export interface MeUser extends PublicUser {
  phone: string;
  email?: string;
  phoneVerified: boolean;
  /** Interface language: en, fr or sw. */
  locale: string;
}

export interface Storefront {
  id: string;
  ownerId: string;
  slug: string;
  name: string;
  bio: string;
  logoUrl?: string;
  coverUrl?: string;
  whatsappNumber: string;
  category: string;
  city: string;
  isVerified: boolean;
  plan: Plan;
  productIds: string[];
  followers: number;
  responseRate?: number; // percent
  customDomain?: string;
  domainStatus: DomainStatus;
}

export interface Product {
  id: string;
  storefrontId: string;
  title: string;
  price: number;
  currency: string;
  images: string[];
  inStock: boolean;
  category: string;
  description: string;
  createdAt: string;
}

/** GET /products/:id: a product with the shop that sells it. */
export interface ProductDetail extends Product {
  storefront: Storefront;
}

export interface Listing {
  id: string;
  sellerId: string;
  category: Category;
  title: string;
  description: string;
  price?: number; // omitted = contact for price
  currency: string;
  images: string[];
  location: GeoLocation;
  status: ListingStatus;
  createdAt: string;
  expiresAt?: string;
  featured?: boolean;
  seller: SellerSummary;
  /** Only on "near me" results: kilometres from the searcher. */
  distanceKm?: number;
}

export interface Review {
  id: string;
  fromUserId: string;
  toUserId: string;
  rating: number; // 1-5
  comment?: string;
  createdAt: string;
  from: SellerSummary;
  /** The reviewer bought from this seller: the seller marked a listing sold to them. */
  verifiedPurchase: boolean;
  /** The reviewed person's public answer. */
  reply?: { body: string; at: string };
}

/** Whether the signed-in person may review someone: only after a chat where both wrote, and once. */
export interface ReviewEligibility {
  canReview: boolean;
  reason?: "SELF" | "NO_CONVERSATION" | "ALREADY_REVIEWED";
}

export type ScamSignal = "UPFRONT_PAYMENT" | "CODE_REQUEST" | "OFF_PLATFORM_PAYMENT" | "LINK";

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  /** Scam patterns the API spotted in this message; the reader sees a caution. */
  warnings?: ScamSignal[];
  /** Set when the message is an offer on the chat's listing. */
  offer?: { amount: number; currency: string; status: OfferStatus };
  /** Set when the message suggests a meet-up: when (ISO) and where. */
  meetup?: { at: string; place: string; status: MeetupStatus };
}

/** Someone I blocked (GET /me/blocks). */
export interface BlockedPerson {
  user: SellerSummary;
  at: string;
}

/** One signed-in device (GET /me/sessions). */
export interface DeviceSession {
  id: string;
  device: string;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

/** GET /admin/sms/usage: texts per day, with cost estimates when a unit cost is configured. */
export interface SmsUsage {
  provider: "log" | "africastalking" | "twilio";
  alertAt: number;
  cap: number;
  unitCost: number | null;
  currency: string;
  days: { day: string; sent: number; failed: number; estimatedCost: number | null }[];
}

/** A shop owner's numbers (GET /storefronts/:id/stats): one entry per day, oldest first. */
export interface ShopStats {
  days: { day: string; views: number; whatsappTaps: number }[];
  totals: { views: number; whatsappTaps: number };
  followers: number;
}

/** The newest offer in a chat is the live one; a new offer withdraws any still pending. */
export type OfferStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "WITHDRAWN";

export type MeetupStatus = "PROPOSED" | "ACCEPTED" | "DECLINED" | "CANCELLED";

/** Someone who chatted with the seller about a listing (GET /listings/:id/buyers): who it can be marked sold to. */
export interface BuyerCandidate {
  id: string;
  name: string;
  avatarUrl?: string;
  verified: boolean;
  lastMessageAt: string;
}

/** One chat, from the signed-in user's side. */
export interface ConversationSummary {
  id: string;
  listingId?: string;
  listing?: Listing;
  withUser: PublicUser;
  /** Where "Continue on WhatsApp" goes: their shop's number, else their own if they sell. Absent for buyers. */
  whatsappNumber?: string;
  lastMessage?: Message;
  lastMessageAt: string;
  unread: boolean;
  /** False while either person has blocked the other. */
  canReply: boolean;
  /** I blocked them (offer "Unblock"). */
  blockedByMe: boolean;
}

export interface Conversation extends ConversationSummary {
  messages: Message[]; // oldest first
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CategoryInfo {
  key: Category;
  label: string;
  blurb: string;
  color: string;
  liveCount: number;
  cities: string[];
}

export type RecentEntry =
  | { kind: "listing"; id: string; at: string; listing: Listing }
  | { kind: "shop"; id: string; at: string; storefront: Storefront };

/** "Saved & following", with the records embedded. */
export interface Library {
  saved: { listingId: string; at: string; listing: Listing }[];
  following: { storefrontId: string; at: string; storefront: Storefront }[];
  recent: RecentEntry[];
}

export type TopResult =
  | { kind: "listing"; listing: Listing }
  | { kind: "product"; product: Product }
  | { kind: "shop"; shop: Storefront }
  | { kind: "seller"; user: PublicUser };

export type SearchType = "all" | "listings" | "products" | "shops" | "sellers";

export interface SearchResult {
  q: string;
  type: SearchType;
  topResult: TopResult | null;
  listings: Listing[];
  /** Shop products, in stock first. */
  products: Product[];
  shops: Storefront[];
  sellers: PublicUser[];
  /** Nothing matched every word, so these are close spellings (likely a typo). */
  closeMatches: boolean;
}

export interface RelatedListings {
  moreFromSeller: Listing[];
  sameCategory: Listing[];
}

export type DashboardTask =
  | { type: "REPLY_NEEDED"; conversationId: string; listingId?: string; withUser: SellerSummary; lastMessage: Message }
  | { type: "OUT_OF_STOCK"; productId: string; title: string }
  | { type: "LISTING_EXPIRED"; listingId: string; title: string }
  | { type: "GET_VERIFIED" };

export interface Dashboard {
  stats: { followers: number | null; liveListings: number; openChats: number; responseRate: number | null };
  tasks: DashboardTask[];
}

export type VerificationState = "NOT_STARTED" | "PENDING" | "APPROVED" | "REJECTED";

export interface VerificationStatus {
  verified: boolean;
  phoneVerified: boolean;
  status: VerificationState;
  hasIdDocument: boolean;
  hasSelfie: boolean;
  submittedAt?: string;
  reviewNote?: string;
}

export interface OtpSent {
  sent: boolean;
  expiresInSeconds: number;
  /** Development only: the server echoes the code because no SMS provider is connected. */
  devCode?: string;
}

export interface Upload {
  path: string;
  /** The 480px version beside it (`<id>-480.webp`). Derived, so records store only `path`. */
  thumbnailPath: string;
  mimeType: string;
  size: number;
}

// ---------------------------------------------------------------- moderation (staff only)

export interface VerificationQueueItem {
  userId: string;
  user: PublicUser;
  status: VerificationState;
  /** API paths that stream the private files to staff; render through the /api proxy. */
  idDocument?: string;
  selfie?: string;
  submittedAt?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface ReportedListing {
  listing: Listing;
  reportCount: number;
  reasons: { reason: string; count: number }[];
  reports: { id: string; reason: string; details?: string; createdAt: string; reporter: SellerSummary }[];
  firstReportedAt: string;
}

export type ModerationActionType = "TAKEDOWN" | "RESTORE" | "DISMISS_REPORTS" | "APPROVE_VERIFICATION" | "REJECT_VERIFICATION" | "CHANGE_ROLE";

export interface AuditEntry {
  id: string;
  action: ModerationActionType;
  targetType: "listing" | "user";
  targetId: string;
  targetLabel?: string;
  note?: string;
  createdAt: string;
  actor: SellerSummary;
}

// ---------------------------------------------------------------- alerts

export interface SavedSearch {
  id: string;
  q: string;
  category?: Category;
  city?: string;
  /** "“iphone” in For Sale, Lagos" */
  label: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  /** SYSTEM: operational alerts for staff, such as SMS volume. */
  kind: "NEW_MATCH" | "PRICE_DROP" | "SYSTEM";
  title: string;
  body: string;
  href: string;
  read: boolean;
  createdAt: string;
}
