import { NextResponse, type NextRequest } from "next/server"
import { getAppUrl } from "@/lib/app-url"
import { contentSecurityPolicy } from "@/lib/security/csp"
import { httpsRedirect } from "@/lib/security/https"

export function proxy(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    const target = httpsRedirect(request.headers, request.nextUrl, getAppUrl())
    // 308 keeps the method and body of the request.
    if (target) return NextResponse.redirect(target, 308)
  }

  const nonce = crypto.randomUUID()
  const policy = contentSecurityPolicy(nonce)
  const headers = new Headers(request.headers)
  headers.set("x-nonce", nonce)
  headers.set("content-security-policy", policy)

  const response = NextResponse.next({ request: { headers } })
  response.headers.set("content-security-policy", policy)
  return response
}
