/** @type {import('next').NextConfig} */
const securityHeaders = [
  // HSTS (only on HTTPS)
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },

  // Basic hardening
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },

  // Permissions Policy (lock down powerful APIs)
  {
    key: "Permissions-Policy",
    value:
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self)",
  },

  // Modern cross-origin isolation helpers
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-site" },

  // CSP (start strict; adjust if you need external assets)
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",

      // If you rely on inline styles (common with some libs), keep 'unsafe-inline' for styles only.
      "style-src 'self' 'unsafe-inline'",

      // Next writes inline scripts into every page, so without 'unsafe-inline'
      // (or a nonce) nothing on the site becomes interactive. The second
      // source is Cloudflare's analytics beacon.
      // The development server also needs eval, for fast refresh.
      `script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com${
        process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""
      }`,

      // Images, including Discord avatars
      "img-src 'self' data: blob: https://cdn.discordapp.com",

      // Fonts
      "font-src 'self' data:",

      // Networking / API calls (add your API domains if needed)
      "connect-src 'self' https://cloudflareinsights.com",

      // Forms
      "form-action 'self'",

      // Upgrades http:// links to https://
      "upgrade-insecure-requests",
    ].join("; "),
  },

  // X-XSS-Protection is deprecated; explicitly disable the old buggy auditor
  { key: "X-XSS-Protection", value: "0" },
]

const nextConfig = {
  poweredByHeader: false, // fixes the Next.js X-Powered-By disclosure
  images: { unoptimized: true },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ]
  },
}

export default nextConfig
