// Where to send a visitor who arrived over plain http, or null to carry on.
//
// Cloudflare's CF-Visitor header names the visitor's own scheme, so it wins
// when present: a proxy between Cloudflare and the site may report the scheme
// of its own connection in X-Forwarded-Proto. A running Next server fills that
// header from its own socket when the proxy sends none. Only requests for the
// public host are moved, so local health checks are left alone, and the target
// is built from the configured address, never from the request.
export function httpsRedirect(headers: Headers, path: URL, appUrl: string): URL | null {
  const target = new URL(appUrl)
  if (target.protocol !== "https:" || headers.get("host") !== target.host) return null

  const visitor = headers.get("cf-visitor")?.match(/"scheme"\s*:\s*"(https?)"/)?.[1]
  const scheme = visitor ?? headers.get("x-forwarded-proto")?.split(",")[0].trim()
  if (scheme !== "http") return null

  target.pathname = path.pathname
  target.search = path.search
  return target
}
