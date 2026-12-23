/**
 * Vercel production headers — single source for next.config.ts.
 * @see docs/VERCEL_PRODUCTION_GUARDRAILS.md
 *
 * Security headers are mirrored in vercel.json (edge). Keep keys/values in sync.
 * Immutable Cache-Control for /_next/static lives ONLY here (not vercel.json) to avoid
 * duplicate rules and the Next.js build warning about custom static Cache-Control.
 */

export type HeaderEntry = { key: string; value: string };

const isDev = process.env.NODE_ENV === "development";

// Next.js needs inline scripts/styles; dev mode also needs eval and websockets.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://robohash.org https://ik.imagekit.io https://*.googleusercontent.com",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/** Security headers for all routes — also copy into vercel.json `headers[0]`. */
export const VERCEL_SECURITY_HEADERS: readonly HeaderEntry[] = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-XSS-Protection", value: "1; mode=block" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=()" },
] as const;

/** Content-hashed build assets — long cache reduces bot/crawler origin transfer (guardrails). */
export const NEXT_STATIC_CACHE_CONTROL =
  "public, max-age=31536000, immutable" as const;

export type NextHeaderRule = {
  source: string;
  headers: HeaderEntry[];
};

/** Rules passed to Next.js `async headers()` in next.config.ts. */
export function buildNextProductionHeaderRules(): NextHeaderRule[] {
  return [
    {
      source: "/(.*)",
      headers: [...VERCEL_SECURITY_HEADERS],
    },
    {
      source: "/_next/static/(.*)",
      headers: [{ key: "Cache-Control", value: NEXT_STATIC_CACHE_CONTROL }],
    },
  ];
}