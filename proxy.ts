import { NextResponse, type NextRequest } from "next/server"
import { getAppUrl } from "@/lib/app-url"
import { httpsRedirect } from "@/lib/security/https"

export function proxy(request: NextRequest) {
  if (process.env.NODE_ENV !== "production") return NextResponse.next()

  const target = httpsRedirect(request.headers, request.nextUrl, getAppUrl())
  // 308 keeps the method and body of the request.
  return target ? NextResponse.redirect(target, 308) : NextResponse.next()
}
