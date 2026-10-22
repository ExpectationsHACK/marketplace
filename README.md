# Sokoni web app

The Sokoni marketplace, built with Next.js 16. One seller identity runs both one-off classified ads and an always-on WhatsApp shop, with a trust score and ID verification attached to the person.

It reads and writes everything through the Sokoni API (`../Monorepo Backend`, NestJS). It installs to the home screen, keeps pages you have seen for offline use, sends push notifications, and speaks English, French and Swahili. Staff work in a separate console (`../Monorepo Admin`).

## Run it

1. Start the API. Its README has the full setup; once it's set up, run `npm run db:start` and `npm run start:dev` there (port 4000).
2. Start this app:

```bash
npm install
cp .env.example .env.local   # SOKONI_API_URL, defaults to http://localhost:4000
npm run dev                  # http://localhost:3000
```

To sign in, open `/signin` and enter `+234 802 314 8890`. That's Amara, the demo seller: she has a shop, listings and chats. In development the API doesn't send texts, so the one-time code appears on the sign-in screen. Any other number creates a new account.

## How it talks to the API

- **Pages are Server Components** that fetch from the API on every request (`src/lib/api/server.ts`).
- **The browser never calls the API directly.** It calls this app's `/api/*` route, which forwards to the API and adds the session token from an httpOnly cookie. Page scripts can't read the token, and no CORS is needed.
- **Signing in and out** go through `/auth/session`, which sets and clears that cookie.

- `PROJECT.md`: the state of the whole project (all three repos): what's built, decisions and open items.
- `CLAUDE.md`: the working guide: architecture, the data, security and design rules.
- `SYSTEM.md`: how the pieces fit, and the security model.
- `DESIGN.md`: visual decisions.
- `PRODUCT.md`: product truth (users, positioning, principles).

## The installable app

In development the service worker only handles push. To try offline pages and install, run a production build (`npm run build && npx next start -p 3100`). Push needs the API's VAPID keys (its README) and, in Chrome on `localhost`, works over plain http.

## Checks

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
npm run test:e2e   # browser tests; needs the dev server and the API running
```
