# Sokoni — system overview (from the web app's side)

Sokoni is three applications: this Next.js web app, the NestJS API in `../Monorepo Backend`, and the staff console in `../Monorepo Admin`. Each has its own `SYSTEM.md`; the API's covers modules, data model, configuration and the production checklist. `PROJECT.md` has what's built, the decisions and the open items.

```
 Browser ──HTTPS──▶ Web app (this repo, Next.js 16.4) ──HTTP, private network──▶ API (NestJS) ──▶ DB, files
                      │
                      ├─ pages ............ Server Components; fetch from the API per request (lib/api/server.ts)
                      ├─ /api/* ........... proxy for the browser; adds Bearer from the cookie (app/api/[...path])
                      ├─ /auth/session .... sign in (sets the httpOnly cookies) / sign out (clears them, ends the session)
                      ├─ proxy.ts ......... runs first on every request; refreshes the session before it expires
                      ├─ /uploads/* ....... public photos and thumbnails, fetched from the API (app/uploads/[...path])
                      ├─ /sw.js ........... the service worker: offline pages and photos, push notifications (public/)
                      ├─ /manifest.webmanifest, /icons/*  the installable app (app/manifest.ts)
                      └─ …/opengraph-image  link previews for listings, products and shops (lib/og.tsx)
```

**The browser only ever talks to this app.** That one rule gives the system its shape:

- **One origin, so no CORS.** The API needs no public address and can sit on a private network.
- **The session token never reaches page scripts.** It lives in an httpOnly cookie that only this server reads.
- **Everything the browser can do is visible in a few places:** pages, `/api/*`, `/auth/session`, `/uploads/*`, and the service worker (`public/sw.js`), which only caches and shows notifications.

## How a page is made

1. A request arrives. The root layout calls `getSessionOrNull()`, which fetches `/me`, `/me/storefront` and `/me/library` in parallel when a session cookie exists. It also decides the language (`lib/i18n/server.ts`: the account's `locale`, else the `sokoni_locale` cookie, else `Accept-Language`) and low-data mode (`lib/low-data-server.ts`: the `sokoni_lite` cookie, else the `Save-Data` header), and hands both down through providers.
2. The page's Server Component fetches what it shows with `api()` or `apiOrNull()`. Nothing is cached across requests, because listings sell and chats move. React `cache()` dedupes repeats within one render, for example between a page and its `generateMetadata`.
3. HTML arrives personalised: your saved bookmarks are already filled and your own shop says "Edit shop". `SessionProvider` hands the session to Client Components.
4. **Client-side reads are few on purpose:**
   - one live connection per signed-in tab (`GET /api/me/events`, server-sent events, `lib/live.ts`) says when a chat or the notification badge changed, and the stores refetch. While it's down, the chat store polls `/api/conversations` every 20 seconds and an open thread every 8, only while the tab is visible, and reconnecting triggers a catch-up refresh;
   - `useApiData()` makes small lazy reads, such as the sidebar's "My ads".

**Every page renders per request.** The build never calls the API, and a down API shows `app/error.tsx` ("We couldn't load this page") rather than a blank screen.

## How a change is made

| Change | Path |
| --- | --- |
| Save, follow, recently viewed | Optimistic in `lib/session.tsx`, then `PUT`/`DELETE`/`POST` via `/api`; rolled back with a toast on failure |
| Post a listing or product, edit a shop, mark sold, renew | `api()` from `lib/api/client.ts`, then `router.refresh()` to re-render server data |
| Send a message | Shown at once as "Sending…", confirmed by the API, then the chat list refreshes |
| Upload photos | Up to 8 per listing or product (`PhotoPicker`); a shop logo, cover or profile photo one at a time. Each is shrunk in the browser (1080px JPEG, which also drops GPS metadata) and sent to `POST /api/uploads`. The API re-encodes it (1600px WebP plus a 480px thumbnail, all metadata stripped) and returns `/uploads/<uuid>.webp`, which goes in `images` (first one the cover). Cards load the thumbnail through `srcset`; listing and product pages show photos in `PhotoStrip` and the full-screen `PhotoViewer` |
| Edit a listing, your profile, a shop | Forms send only the fields that changed (`PATCH`), then `router.refresh()` |
| Offers, blocks, chat history | `lib/chat-store.ts`: offers and answers refetch the thread; "Load earlier messages" pages back 50 at a time and live refreshes keep the older pages |
| Shop stats | The shop page records a view on load and a tap on its WhatsApp buttons (`lib/shop-stats.ts`, fire-and-forget); the owner reads them in the seller hub |
| Verify identity | ID and selfie go straight to `POST /api/me/verification/id-document` and `/selfie` (private storage, no URL), then `/submit` |
| Meet-ups, sold to a buyer | `lib/chat-store.ts` (`proposeMeetup`, `answerMeetup`); the chat's "Sold to …" chip and the seller hub's `MarkSoldDialog` call `POST /api/listings/:id/sold` |
| Language | `LanguagePicker` sets the `sokoni_locale` cookie and, signed in, `PATCH /api/me { locale }`, then `router.refresh()` |
| Low-data mode | Settings sets the `sokoni_lite` cookie (`on`, `off`, or removed for automatic), then `router.refresh()` |
| Push on this device | `lib/pwa.ts`: permission, `pushManager.subscribe` with the key from `GET /api/push/config`, then `POST /api/me/push-subscriptions` |
| Download my data, delete my account | `/api/me/export` as a download; `DELETE /api/me { confirm: "DELETE" }`, then sign-out and a full reload |

## Sessions

1. **Sign in** at `/signin`: phone number, then the 6-digit code, then your name the first time.
   - The code request goes through `/api/auth/otp/request`; the proxy never attaches an old session to `auth/*` calls.
   - The code itself goes to **`/auth/session`**. It calls the API, stores the token in the cookie, and returns only the user. The proxy refuses `/api/auth/otp/verify`, so page scripts can't fetch a token.
   - Then a full page load to `next`, which `safeNext()` keeps on this site.
2. **The cookies:**
   - `sokoni_session` holds the short-lived access token (15 minutes by default) and lives exactly as long as it; `sokoni_refresh` holds the refresh token for 30 days. In production both get the `__Host-` prefix.
   - Both are httpOnly and `SameSite=Lax`, and `Secure` in production (`lib/api/tokens.ts`).
   - **`src/proxy.ts` keeps the session alive:** when the access token is missing or has under a minute left and a refresh cookie exists, it trades it at `POST /auth/refresh` before the request runs, gives that request the new token, and sets both cookies. A refused refresh clears them; an unreachable API changes nothing.
3. **A dead session is handled, not fatal.** When the API refuses a token (the account was deleted, the secret rotated), server fetches and the proxy retry signed out, pages still render, and the cookie is cleared.
4. **Sign out:** first `forgetThisDevice()` (`lib/pwa.ts`) removes this browser's push subscription and its saved pages; then `DELETE /auth/session` ends the session at the API (`POST /auth/logout`) and clears both cookies, then a full reload, so client stores (chats, library) can't keep the last person's data. `DELETE /auth/session?everywhere=1` signs out every device (the API drops every push subscription too); `/account/devices` lists them and signs out one at a time.

## The installable app (PWA)

- **Manifest** (`app/manifest.ts`): name, icons (`public/icons`, drawn from the logo by `scripts/make-icons.mjs`, including a maskable one and a monochrome notification badge), shortcuts to post, messages and saved.
- **Service worker** (`public/sw.js`, registered by `PwaSetup` in the root layout, served with `no-cache` and its own CSP):
  - `/_next/static` and icons: cache first. Photos under `/uploads`: stale-while-revalidate, the newest 200. Public pages (home, listings, products, shops, profiles, categories): network first, the last 40 kept for offline. Never `/api`, `/auth`, or personal pages; never React Server Component fetches.
  - Offline and not saved: `public/offline.html`, a self-contained page.
  - Push: shows the notification unless a Sokoni window is focused, and a tap focuses or opens the app at the push's `href` (same-site paths only). A rotated subscription is re-registered.
  - In development (`/sw.js?dev=1`) it only handles push, so caching never fights hot reload.
- **Install prompt:** `InstallBanner` on the home feed (Chrome, Edge, Samsung Internet's `beforeinstallprompt`; Safari's Share-menu steps on iPhone and iPad), hidden for 30 days after "Not now"; also in Settings.
- **Push on iPhone and iPad** works only for Sokoni added to the Home Screen; Settings says so.

## Link previews

`app/listing/[id]/opengraph-image.tsx`, `product/[id]` and `s/[slug]` render a 1200x630 PNG per request with `ImageResponse` (`lib/og.tsx`): the first photo (fetched from the API and converted with sharp, since the renderer can't read WebP) or a colour panel, the price by currency code (the built-in font has no ₦), the title, place, and the seller with their trust ring. `metadataBase` comes from `SITE_URL`, so the `og:image` URLs are absolute.

## Security (web app side)

| Concern | What's in place |
| --- | --- |
| Token theft by scripts | httpOnly cookie; the token is never in a response body or JS |
| CSRF | `SameSite=Lax`, plus an Origin check on every write through `/api` and `/auth/session` (`fromThisSite`: other sites and the opaque `null` origin get 403) |
| Open redirects after sign-in | `safeNext()` parses `next` like a browser would and keeps only same-site paths (tabs and newlines can't smuggle in `//evil.example`) |
| Clickjacking, sniffing, referrer leaks | `X-Frame-Options: DENY`, `CSP frame-ancestors 'none'`, `object-src 'none'`, `base-uri`/`form-action 'self'`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (no camera or microphone APIs; location only for this site's own "Near me", only when someone taps it, rounded to about a kilometre before it leaves the browser), HSTS in production; `X-Powered-By` off |
| Proxy abuse | Fixed upstream host; refuses `.`/`..`/slash-smuggling segments, the API docs, and the token route; forwards only `accept`, `content-type` and `accept-language`, plus `x-sokoni-locale` built from the `sokoni_locale` cookie (never taken from the request) |
| Uploaded files | `/uploads/*` serves only `<uuid>.<jpg|png|webp>` names (and `<uuid>-480.webp` thumbnails), with `nosniff` and `CSP: default-src 'none'; sandbox` |
| Personal data in error reports | Sentry loads only with a DSN; reports drop cookies, headers, bodies and query strings, and mask phone numbers (`lib/sentry.ts`) |
| XSS | React escaping everywhere; no `dangerouslySetInnerHTML` except two static inline scripts in the layout; WhatsApp links built from digits only |
| Rate limits | The client's IP is forwarded (`X-Forwarded-For`, last hop) so the API limits each visitor |
| A push opening another site | The service worker only navigates to same-site paths |
| The service worker caching personal data | Only public pages are cached, never API responses; sign-out clears the page and photo caches. Pages carry the signed-in shell, so on a shared device, sign out |
| Settings in cookies | `sokoni_locale` and `sokoni_lite` are plain preferences (not httpOnly, no personal data) |

**Still to do:**

- A nonce-based `script-src` CSP. Inline scripts make it a project of its own.
- **A known development-only advisory:** `braces` (pulled in by `eslint-config-next`) has a high-severity denial-of-service advisory with no fixed release yet (every version through 3.0.3 is affected). It only runs inside ESLint on our own config, never in the app or in production installs (`npm audit --omit=dev` is clean). Recheck when a fix ships; don't take npm's suggested `--force` fix, which downgrades `eslint-config-next` to 14.
- **A deployment requirement:** run behind a proxy that appends `X-Forwarded-For`. Exposed directly, a client could set its own and dodge per-IP limits; the API's per-number limits on sign-in codes still hold.

## Configuration

| Variable | Default | Notes |
| --- | --- | --- |
| `SOKONI_API_URL` | `http://localhost:4000` | Read by this server only (no `NEXT_PUBLIC_`). In production, the API's private address |
| `SITE_URL` | `http://localhost:3000` | This app's public address, for absolute link-preview URLs |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | unset | Server and browser error tracking (`src/instrumentation.ts`, `src/instrumentation-client.ts`). Without them, Sentry's code is never loaded. Reports are scrubbed in `src/lib/sentry.ts` |

## Tests and checks

- `npm test` runs Vitest on the security-critical code: `proxy.ts` (session refresh), the `/api` proxy, the session route, the uploads route, `safeNext`, `fromThisSite`, `clientIp`, error mapping and report scrubbing, plus the CSV import parser, translations and photo URLs.
- `npx tsc --noEmit`, `npm run lint` and `npm run build` must stay green.
- `npm run test:e2e` runs Playwright browser tests (`e2e/`): browse and open a listing, a 375px phone check, sign up → post an ad → see it live → sign out, and open a shop's product page; plus axe accessibility scans (WCAG 2.1 A and AA) of the eight busiest signed-out pages and nine signed-in ones (seller hub, messages, posting, notifications, saved, account, settings, shop setup), which fail on any serious or critical problem. Locally they reuse your running dev server and API, in the installed Edge (with longer waits, since the dev server compiles pages on first visit); each run signs up a fresh test number and takes its listing down again.
- **CI** (`.github/workflows/ci.yml`) runs the checks above on every push and PR, then the browser tests against a freshly seeded API checked out from `ExpectationsHACK/marketplace-backend` (add a `BACKEND_REPO_TOKEN` secret if that repository is private). **Dependabot** opens weekly, grouped update PRs.
- `npm run perf:pages` measures server render time and shipped JavaScript per key page against a production build (`next start -p 3100`). On 2026-10-18: pages render in 30–100 ms against a local API, and ship about 206 KB of gzipped JavaScript, mostly React and Next (Sentry's SDK only loads when a DSN is set).
- UI changes are verified in the browser against a running API (see `CLAUDE.md`, "Verifying UI changes").
