@AGENTS.md

# Sokoni — working guide

Sokoni is a marketplace for African sellers that unifies **one-off classifieds** and an **always-on WhatsApp storefront** under one seller identity, with a **trust score and ID verification** attached to the person. Buyers deal with sellers on WhatsApp or in-app chat; there is no escrow or in-app payment. Read:

- `PROJECT.md` for the state of the whole project: what's built, decisions, open items (identical in both repos);
- `PRODUCT.md` for product truth (users, positioning, principles);
- `DESIGN.md` for every visual decision;
- `SYSTEM.md` for how the web app, the API and the browser fit together, including the security model.

This file is how to work in the code without breaking any of them.

## Commands

The app needs the Sokoni API running: the NestJS project in `../Monorepo Backend`, on port 4000, with its Postgres (`npm run db:start` there). See its README for setup. The staff console is a separate app in `../Monorepo Admin` (port 3010).

```bash
cp .env.example .env.local   # once: SOKONI_API_URL (defaults to http://localhost:4000)
npm run dev      # Next dev server (Turbopack). In the Claude desktop app use the "sokoni-dev" preview config in .claude/launch.json
npm run build    # Production build; must stay green. Every page renders per request, so the build never calls the API
npm run lint     # ESLint (flat config)
npm test         # Vitest: proxy.ts, the /api proxy, session and uploads routes, safeNext, same-site and IP helpers, CSV import, error scrubbing, translations
node scripts/make-icons.mjs  # redraw public/icons from the logo mark (after changing it)
npm run test:e2e # Playwright browser tests (e2e/): key flows plus axe accessibility scans; dev server + API, Edge locally
npm run perf:pages # render time and shipped JS per key page, against `next start -p 3100`
npx tsc --noEmit # Typecheck (run `npx next typegen` first on a fresh clone, for PageProps/RouteContext)
```

Next 16 runs `dev` and `build` concurrently (separate `.next/dev` output), so you can build while the dev server is up.

To sign in during development, go to `/signin` and use a seeded number, for example Amara (`u1`, who has a shop, listings and chats) on `+234 802 314 8890`. The development API echoes the one-time code, and the form shows it. Any other number creates a new account.

## Stack and Next 16 rules

- Next.js 16.4 App Router, React 19.2, Tailwind CSS v4 (CSS-first config in `src/app/globals.css`, no `tailwind.config`), TypeScript strict, `lucide-react` icons, Figtree via `next/font/google`.
- **This is not the Next.js in your training data.** Before using an unfamiliar API, read the bundled docs in `node_modules/next/dist/docs/` (see AGENTS.md).
- `params` and `searchParams` are **Promises**. Type pages with the global helpers: `PageProps<"/listing/[id]">`, `LayoutProps<"/dashboard">`. Repeated query params arrive as arrays; take the first (see `src/app/search/page.tsx`).
- `useSearchParams` in a statically rendered route needs a `<Suspense>` boundary or the build fails (see `SearchBox` in `components/shell/top-bar.tsx`). Prefer reading `searchParams` in the server page and passing props down.
- Server components cannot pass functions to client components. A `Menu` with `onSelect` handlers must live inside a client component.

## Architecture

```
src/
  proxy.ts                  keeps sessions alive: refreshes the access token before it expires (Next 16's middleware)
  instrumentation.ts        server error tracking (Sentry, only with SENTRY_DSN); instrumentation-client.ts for the browser
  app/                      routes (App Router)
    layout.tsx              the Spotify desktop shell, wrapped in LocaleProvider, LowDataProvider and SessionProvider
    manifest.ts             the installable app's manifest (icons in public/icons, service worker in public/sw.js)
    page.tsx + home-feed    home: server fetches listings/shops/categories; the client feed adds library shelves
    listing/[id]  product/[id]  s/[slug]  profile/[id]  listings/[category]  search   public, server-rendered from the API
    listing/[id]/opengraph-image  product/[id]/…  s/[slug]/…   link previews (lib/og.tsx)
    saved  library  messages  notifications  post  onboarding  verify   signed in only (requireSession)
    dashboard/*             seller hub: overview, listings (+ [id] editor), storefront (editor, stats, CSV import,
                            WhatsApp number), messages
    account/*               profile (name, email, photo), settings (language, notifications, low data, install,
                            my data, delete account), signed-in devices, blocked people
    admin/*                 staff: verifications, reports, taken down, audit log, SMS usage (admins only)
    signin                  phone → one-time code → (new accounts) name
    api/[...path]/route.ts  the browser's proxy to the API: adds the session token from the httpOnly cookie
    auth/session/route.ts   POST signs in (sets the cookies), DELETE signs out (?everywhere=1: every device)
    uploads/[...path]       serves uploaded photos (and their -480 thumbnails) from the API under this origin
    error.tsx               a page couldn't load its data (usually: the API is down)
  components/
    shell/                  top-bar (+ AccountMenu), history-buttons, library-sidebar (+ useLibraryRows), chat-bar,
                            chat-panel, mobile-nav, live-updates (opens the live connection), logo
    ui/                     button (class builders), cover (Cover/Avatar/ShopArt/ShopLogo/SavedArt), menu, toaster,
                            trust-ring, verified-badge
    entity.tsx              EntityPage: color-matched header + sticky bar + action bar (album/artist/profile grammar)
    listing-view  product-view  storefront-view   entity pages for a listing, a product and a shop
    listing-card  product-card  shop-card  browse-tile  shelf      cards and shelves
    photo-picker  photo-gallery                   up to 8 photos when posting; strip + full-screen viewer
    messages-inbox  chat-offers  chat-safety      the inbox; offers, quick replies, "sold to"; scam cautions and blocking
    chat-meetup  mark-sold-dialog                 meet-up card and form; "who bought it?"
    pwa/install             PwaSetup (registers the service worker) and InstallBanner/useInstall
    language-picker         switches the language (cookie + account)
    ui/photo                an uploaded photo; the thumbnail in low-data mode
    near-me  alerts  review-form  report-dialog  library-actions  whatsapp-button  wizard-frame  ...
  lib/
    types.ts                the API's response shapes (see Monorepo Backend/API.md)
    api/server.ts           api(), apiOrNull(), getSession(), requireSession() for Server Components
    api/client.ts           api(), uploadFile(), goToSignIn(), useApiData() for the browser (via /api)
    api/config.ts           SOKONI_API_URL, the session cookie name, client-IP forwarding, localeHeader() (server only)
    api/tokens.ts           the session and refresh cookies, token expiry, device labels (server only)
    api/errors.ts           ApiError + errorMessage() (people-facing text for any thrown error)
    session.tsx             SessionProvider: me, myShop, library; useSession/useLibrary/useLibraryActions; signOut
    chat-store.ts           chats, threads (+ loadEarlier), sendMessage, offers, markRead + bar/panel UI state
    live.ts                 the tab's server-sent-events connection; stores subscribe with onLive()
    notification-store.ts   the unread badge
    image.ts                shrink photos in the browser, then upload (uploadPhoto); ID documents (uploadVerificationFile)
    product-import.ts       CSV parsing and row checks for bulk product import
    shop-stats.ts           counts shop views and WhatsApp taps
    sentry.ts               error-report options and scrubbing
    safe-next.ts            safeNext(): same-site redirect targets only
    pwa.ts                  the service worker, push on this device (enablePush, disablePush), forgetThisDevice()
    i18n/                   messages.ts (shell strings, translate), dict/* (one en/fr/sw file per area), format.ts (prices,
                            times, categories in the reader's language), server.ts (getT, getFormat), client.tsx (useT, useFormat)
    low-data*.ts(x)         low-data mode: server decision, provider + useLowData, the shared cookie name
    photos.ts               thumbOf(), photoSrcSet() for uploaded photos
    og.tsx                  link-preview images (ImageResponse)
    categories.ts  format.ts  placeholder.ts  toast-store.ts
e2e/                        Playwright browser tests
public/                     sw.js (service worker), offline.html, icons/
```

### Constants for the server go in plain modules

Anything a server module imports from a `"use client"` file arrives as a reference, not a value. Cookie names and other shared constants live in plain modules (`lib/low-data-shared.ts`, `lib/i18n/messages.ts`, `lib/photos.ts`); a bug once made low-data mode ignore its cookie this way.

### The data layer contract (important)

The data comes from the Sokoni API (`../Monorepo Backend`, NestJS + Prisma). Its `API.md` documents every endpoint.

- **Server Components fetch; Client Components don't (mostly).** Pages call `api()` / `apiOrNull()` from `lib/api/server.ts` and pass data down as props. Nothing is cached across requests, so data is always live. Wrap repeated lookups in React `cache()` (see `listing/[id]/page.tsx`, which shares one fetch between the page and `generateMetadata`). Start any fetch that needs only the URL before awaiting the main record, so it doesn't wait in line (the listing's related items, the shop's catalog), and give it a no-op `.catch` so an early failure can't go unhandled.
- **The browser only talks to this app.** Client code calls `api()` from `lib/api/client.ts`, which hits `/api/*`. The proxy route attaches `Authorization` from the httpOnly `sokoni_session` cookie. Never put the token anywhere page scripts can read it, and never call the API's origin from the browser.
- **Writes, then refresh.** A client mutation calls the API, then `router.refresh()` to re-render server data (see `dashboard/listings/listings-view.tsx`). Saves and follows are the exception: they're optimistic in `lib/session.tsx` and roll back on failure.
- **Session.** The root layout loads `getSessionOrNull()`: the user, their shop and their library. That goes into `SessionProvider`, and client components read it with `useSession()` and `useLibrary()`. Signed-out visitors get `me: null`; personal pages call `requireSession(path)`, which redirects to `/signin?next=…`. Await `requireSession` **before** any personal fetch, or a 401 can win the race and show the error page instead of redirecting.
- **Never swallow Next's control flow.** `cookies()`, `redirect()` and `notFound()` throw internal errors. In a `try/catch` around them, call `unstable_rethrow(error)` first (see `getSessionOrNull`).
- **Client-only data** is limited to:
  - the live connection (`lib/live.ts`, mounted by `components/shell/live-updates.tsx`), which tells the chat and notification stores to refetch. They poll (chats every 20s, an open thread every 8s, only while visible) only while it's down;
  - `useApiData()` for small lazy reads, such as the sidebar's "My ads".
- **`"use client"` modules export references, not values, to the server.** Shared constants that a server page needs (like the category `SORTS`) go in a plain module.
- **Photos are uploaded** (`lib/image.ts` shrinks them, then `POST /uploads`). Records store the returned `/uploads/<file>` path, served by `app/uploads/[...path]`.

## Security rules you must not break

The reasoning is in `SYSTEM.md`, "Security".

1. **The token stays in the httpOnly cookie.**
   - Never return it in a body, never put it in `localStorage`, never send it to the browser.
   - The proxy refuses `/api/auth/otp/verify`; signing in goes through `app/auth/session/route.ts`.
2. **The browser only calls this app.** Client code uses `api()` from `lib/api/client.ts` (same-origin `/api/*`). Never call `SOKONI_API_URL` from the browser, and never add a `NEXT_PUBLIC_` API address.
3. **Every redirect target from the URL goes through `safeNext()`.** String checks aren't enough: browsers drop tabs and newlines, so `/\t/evil.example` becomes `//evil.example`.
4. **Every write endpoint you add checks `fromThisSite(headers)`** and answers 403 otherwise. The same goes for any new route handler that changes state.
5. **Don't swallow Next's control flow, or a dead session.**
   - In a `try/catch` around `cookies()`, `redirect()` or `notFound()`, call `unstable_rethrow(error)` first.
   - `api()` retries signed out when the API refuses a token; keep that, or a stale cookie turns every page into an error.
6. **No new raw HTML.** No `dangerouslySetInnerHTML` beyond the two static scripts in `layout.tsx`.
   - User text renders through React.
   - Links built from user data are built from validated parts (see `toWaLink`: digits only, encoded message).
7. **Photos.**
   - Shrink them with `uploadPhoto()` before upload; the canvas also strips GPS metadata.
   - Records store the returned `/uploads/<uuid>.webp` path. The API re-encodes every photo (upright, metadata stripped, 1600px WebP plus a 480px thumbnail).
   - ID documents go only through `uploadVerificationFile()` to private storage: never `POST /uploads`, never a URL in the page.
8. **Privacy in the UI.** `phone` and `whatsappNumber` are optional by design: the API omits a buyer's number. Render WhatsApp actions only when a number is present.
9. **Security headers live in `next.config.ts`.** Keep `X-Frame-Options`, CSP `frame-ancestors`, `nosniff`, `Referrer-Policy` and `Permissions-Policy` on every page, and `/sw.js` on `no-cache` with its own CSP.
10. **The service worker caches public pages only.** Never add `/api`, `/auth` or a signed-in-only page to `public/sw.js`'s caches, and keep `forgetThisDevice()` before every sign-out (it removes push and saved pages). Bump `VERSION` in `sw.js` when its caching changes.
11. **Push navigates to same-site paths only** (`safePath` in `sw.js`); the API sends paths, never URLs.

## Design rules you must not break

Full system in `DESIGN.md`. The rules people get wrong:

1. **Tokens only.** Colors are role-named in `@theme` (`bg-canvas`, `bg-surface`, `text-subdued`, `bg-accent`, `bg-tint` …). Never hardcode a hex in a component. The base pane color is `canvas`, not `base` (`text-base` is a font size).
2. **Green means Sokoni.** `bg-accent` (#1ED760, black text) is for Sokoni platform actions (post, save, reply, continue) and live state only.
3. **White means WhatsApp.** A white pill, or an outline pill, carrying the WhatsApp glyph is the *only* WhatsApp treatment (`components/whatsapp-button.tsx`). Never style WhatsApp green, and never use a plain white pill for anything else.
4. **Buttons are pills** built with `buttonStyles(variant, size)`; icon buttons use `iconButtonStyles`; filters use `chipStyles` (selected = white). No square buttons, no shadows on buttons.
5. **Cards are borderless**: transparent at rest, `hover:bg-tint`. One stretched link per card (`after:absolute after:inset-0`); secondary controls sit above it with `relative z-10`. Never nest interactive elements inside a link.
6. **Entity pages use `EntityPage`** with the record's `seedColor(id)` as the header color. Don't hand-roll headers.
7. **Trust is visible wherever a buyer decides**: trust ring and verified rosette on cards, the seller card and "Buying safely" tips on listings, the trust panel on profiles.
8. **Icons come from lucide-react.** No Unicode glyphs (★ ✓ →) as icons.
9. **Prices use `.tabular`** (tabular numerals), formatted with `formatPrice`.
10. **No eyebrows/kickers** above headings. Category and verification go in the entity meta line.
13. **Say what it is.** Marketplace words, not music words: "Post an ad", "Sell", "Saved items", "Shops", "Chat". Cards are products (4:3, price first, bookmark save), shops are storefronts (square logo), never round "artist" portraits or play-style buttons.
11. **Layouts inside `<main>` use container queries** (`@3xl/main:`, `@4xl/main:` …), never `md:`/`lg:`/`xl:`. The chat panel narrows the pane, so the viewport is the wrong ruler. Viewport breakpoints are only for shell visibility (`lg:hidden`, mobile nav).
12. Base element styles live in `@layer base` and custom classes in `@layer components` in `globals.css`, so utilities can always override them. Don't add unlayered element rules.
14. **Every word people read goes through `t()`** (`useT()` in client components, `getT()` in server ones; pass `me.locale` when you have it). Prices, times and category names go through `useFormat()` / `getFormat()`, not `lib/format.ts` (that one is English, for link previews). New keys go in all three languages of the area's file in `lib/i18n/dict/` (English is required and is the fallback). Mark French and Swahili as drafts until reviewed. Staff pages (`/admin`) stay English. Text the API writes (errors, trust factors, reply times) comes back in the reader's language, because the server sends it `X-Sokoni-Locale`; never translate it again here.
15. **Uploaded photos render through `Photo`** (or `thumbOf()` where small), so low-data mode reaches them. Avatars, logos and photo strips always use the thumbnail.

## Content and honesty rules

- All people, shops, listings, reviews and chats are **fictional seed data** (loaded by the API's seed script); the footer says so. Keep it that way.
- **Never invent commercial or factual claims**: no user counts, conversion stats, "3x more sales", plan prices or limits the product hasn't decided. Use a clearly marked placeholder and tell the user.
- Cover art is procedural (`Cover`) unless a record has a photo; `Cover` renders `image` when present and falls back to the procedural art.
- Sokoni takes no payments. Don't add checkout, card fields or payment claims unless the product decides to.

## Verifying UI changes

1. Run the database and the API (`../Monorepo Backend`: `npm run db:start`, then `npm run start:dev`), then the dev server. In the desktop app, `preview_start` them in that order: `sokoni-db`, `sokoni-api`, `sokoni-dev` (and `sokoni-admin` for the staff console).
2. Check both shells: desktop (≥1024px, library sidebar, main pane scrolls internally) and phone (≤640px, window scroll, bottom tab bar). Horizontal overflow at 375px must be zero (`document.documentElement.scrollWidth === 375`).
3. Check signed out and signed in (see Commands). Then exercise the state you touched: saved/followed, a new post appearing in Just listed and its category, mark-as-sold removing it from feeds, messages and the chat bar. Confirm each change through the API (for example `fetch('/api/me/library')`), not just the screen.
4. A hidden browser tab doesn't run IntersectionObserver, so the sticky entity bar can only be verified in a visible or headless browser.
5. `npx tsc --noEmit && npm run lint && npm test && npm run build` before calling anything done.
6. Testing writes to the dev database? Reset it afterwards from the API project with `npm run db:seed`.

## Roadmap hooks (not built yet)

- **A live SMS account.** The API texts codes through Africa's Talking or Twilio once configured; a development API shows the code on screen.
- **A native-speaker review** of French and Swahili. The API translates its errors, trust factors and reply times into the language picked here, which the server sends as `X-Sokoni-Locale` (`localeHeader()` in `lib/api/config.ts`).
- **DNS/SSL verification** for custom domains. The UI exists, capped at `PENDING`.
- **Plan billing.**

Each one belongs behind the API, or in `lib/api` and `lib/chat-store.ts`, not in components.
