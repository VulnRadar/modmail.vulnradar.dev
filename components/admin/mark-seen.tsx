"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

// Clears the "new activity" marker once the log has been opened, and keeps the
// open log current.
export function MarkActivitySeen() {
  const router = useRouter()
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 30_000)
    return () => clearInterval(timer)
  }, [router])
  useEffect(() => {
    fetch("/api/admin/activity-logs/mark-viewed", { method: "POST" }).catch(
      (error) => console.error("Could not mark the log as seen:", error),
    )
  }, [])
  return null
}
