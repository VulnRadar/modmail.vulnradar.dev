import { MAIN_SITE } from "@/lib/site"

const LINKS = [
  ["VulnRadar", MAIN_SITE],
  ["Privacy", `${MAIN_SITE}/legal/privacy`],
  ["Terms", `${MAIN_SITE}/legal/terms`],
  ["Contact", `${MAIN_SITE}/contact`],
  ["llms.txt", "/llms.txt"],
] as const

const inline =
  "rounded-sm underline-offset-4 transition-colors hover:text-foreground hover:underline"

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          VulnRadar is operated by{" "}
          <a className={inline} href="https://wslatl.com">
            WSLATL LLC
          </a>
          . Made by{" "}
          <a className={inline} href="https://rejectmodders.dev">
            RejectModders
          </a>
          . Not affiliated with Discord.
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-4">
            {LINKS.map(([label, href]) => (
              <li key={href}>
                <a className={`inline-block py-2 ${inline}`} href={href}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
