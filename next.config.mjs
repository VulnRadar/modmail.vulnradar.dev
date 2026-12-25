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

  // Content-Security-Policy changes with every request, so proxy.ts sets it.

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
