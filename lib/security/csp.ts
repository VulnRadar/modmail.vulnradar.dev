// The page's own scripts carry the nonce of the request, so an injected inline
// script does not run. Next reads the nonce from this header and adds it to the
// scripts it writes; the layout passes it to the theme script.
export function contentSecurityPolicy(nonce: string) {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    // Dialogs and the theme switch write inline styles.
    "style-src 'self' 'unsafe-inline'",
    // The last source is Cloudflare's analytics beacon.
    // The development server also needs eval, for fast refresh.
    `script-src 'self' 'nonce-${nonce}' https://static.cloudflareinsights.com${
      process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""
    }`,
    // Discord avatars.
    "img-src 'self' data: blob: https://cdn.discordapp.com",
    "font-src 'self' data:",
    "connect-src 'self' https://cloudflareinsights.com",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join("; ")
}
