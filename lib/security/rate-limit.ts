interface Window {
  count: number
  resetAt: number
}

// A fixed-window counter held in memory: enough for one server process.
export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = 10_000,
}: {
  limit: number
  windowMs: number
  maxKeys?: number
}) {
  const windows = new Map<string, Window>()

  function makeRoom(now: number) {
    if (windows.size < maxKeys) return
    for (const [key, window] of windows) {
      if (now >= window.resetAt) windows.delete(key)
    }
    // A Map keeps insertion order, so the first key is the oldest.
    for (const key of windows.keys()) {
      if (windows.size < maxKeys) break
      windows.delete(key)
    }
  }

  return {
    check(key: string, now: number = Date.now()) {
      let window = windows.get(key)
      if (!window || now >= window.resetAt) {
        windows.delete(key)
        makeRoom(now)
        window = { count: 0, resetAt: now + windowMs }
        windows.set(key, window)
      }
      window.count++
      const allowed = window.count <= limit
      return {
        allowed,
        retryAfterSeconds: allowed
          ? 0
          : Math.ceil((window.resetAt - now) / 1000),
      }
    },
  }
}
