// Starts the site on the right port. `next start` alone listens on 3000, which
// on a Pterodactyl server is not the port the panel gave this server.
//
// Order: PORT, then the file `.port` (kept by the updater from an older
// `next start -p N`, so the site stays where it was), then SERVER_PORT (set by
// Pterodactyl), then 3000.
import { spawn } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { pathToFileURL } from "node:url"

export function resolvePort(env, portFile) {
  for (const value of [env.PORT, portFile, env.SERVER_PORT]) {
    const text = String(value ?? "").trim()
    const port = /^\d{1,5}$/.test(text) ? Number(text) : 0
    if (port >= 1 && port <= 65535) return port
  }
  return 3000
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const portFile = existsSync(".port") ? readFileSync(".port", "utf8") : ""
  const port = resolvePort(process.env, portFile)
  const next = createRequire(import.meta.url).resolve("next/dist/bin/next")
  const child = spawn(process.execPath, [next, "start", "-p", String(port), ...process.argv.slice(2)], { stdio: "inherit" })
  // The panel stops the server with a signal; pass it on so the site shuts down cleanly.
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal))
  child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)))
}
