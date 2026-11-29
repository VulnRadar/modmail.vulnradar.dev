// The address to count sign-in attempts against, taken from the one header the
// proxy in front of the site sets and overwrites. A visitor can send any other
// address header, so none is read. Returns null when the header is missing.
//
// This holds only while the server accepts traffic from that proxy alone.
export function rateLimitKey(headers: Headers): string | null {
  const name = process.env.CLIENT_IP_HEADER?.trim() || "cf-connecting-ip"
  const address = headers.get(name)?.trim()
  return address ? address.slice(0, 64) : null
}
