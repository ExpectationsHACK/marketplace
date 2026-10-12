import type { NextConfig } from "next";

// Sent with every response. The CSP covers what doesn't depend on script
// nonces (framing, plugins, base and form targets); a nonce-based script-src
// is the next step (see SYSTEM.md, "Security").
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Listing and chat URLs carry ids; other sites (wa.me included) get only the origin.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The selfie step uses the phone's camera app through a file input, not getUserMedia.
  // Location only for this site's own "Near me", only when asked.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pages get this CSP; /uploads keeps the stricter "default-src 'none'; sandbox" its route sets.
      {
        source: "/:path((?!uploads/).*)",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" }],
      },
    ];
  },
};

export default nextConfig;
