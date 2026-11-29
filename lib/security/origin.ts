import { NextResponse } from "next/server"
import { getAppUrl } from "@/lib/app-url"

export function isSameOrigin(request: Request, appUrl: string): boolean {
  const origin = request.headers.get("origin")
  if (!origin) return false

  try {
    return new URL(origin).origin === new URL(appUrl).origin
  } catch {
    return false
  }
}

// Every route that changes something calls this first. Browsers send Origin on
// every POST and PATCH, so a missing or different one is refused.
export function rejectForeignOrigin(request: Request): NextResponse | null {
  if (isSameOrigin(request, getAppUrl())) return null
  return NextResponse.json({ error: "Forbidden" }, { status: 403 })
}
