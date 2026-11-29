"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

// Sends a change as JSON, then reloads the page's data from the server.
export function useSend() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send(url: string, method: "POST" | "PATCH", body?: unknown) {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      })
      if (!response.ok) {
        const failure = await response.json().catch(() => null)
        setError(failure?.error ?? "That did not work. Try again.")
        return false
      }
      router.refresh()
      return true
    } catch {
      setError("The server could not be reached.")
      return false
    } finally {
      setBusy(false)
    }
  }

  return { send, busy, error }
}
