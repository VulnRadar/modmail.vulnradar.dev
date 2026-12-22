import Link from "next/link"
import { DiscordIcon } from "@/components/brand"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { getAppUrl } from "@/lib/app-url"
import { MAIN_SITE, OPEN_GRAPH, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site"

export const metadata = { alternates: { canonical: "/" }, openGraph: { ...OPEN_GRAPH, url: "/" } }

const STEPS = [
  {
    title: "Send the bot a direct message",
    text: "It asks what the message is about, then opens a private channel for staff. Your DMs and that channel are kept in step.",
  },
  {
    title: "Staff answer there",
    text: "Their replies reach you in the same direct message, so you never have to join the staff channel.",
  },
  {
    title: "The ticket is closed",
    text: "The bot saves the conversation here and sends you a link to it. Sign in with the same Discord account to read it.",
  },
]

// A made-up conversation, labelled as one.
const EXAMPLE = [
  { author: "alex", staff: false, text: "My scan has been queued for an hour. Is that normal?" },
  { author: "sam", staff: true, text: "No. The worker for your region stopped. I restarted it, run the scan again." },
  { author: "alex", staff: false, text: "That worked, finished in under a minute. Thanks." },
]

export default function HomePage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "VulnRadar",
        legalName: "WSLATL LLC",
        url: MAIN_SITE,
        logo: `${getAppUrl()}/apple-touch-icon.png`,
        contactPoint: { "@type": "ContactPoint", url: `${MAIN_SITE}/contact`, contactType: "customer support" },
        sameAs: ["https://github.com/VulnRadar"],
      },
      { "@type": "WebSite", name: SITE_NAME, url: getAppUrl(), description: SITE_DESCRIPTION },
    ],
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <script
        type="application/ld+json"
        // Built from constants only; "<" is escaped so it cannot close the tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replaceAll("<", "\\u003c"),
        }}
      />
      <SiteHeader>
        <Button asChild size="sm">
          <Link href="/login">Sign in</Link>
        </Button>
      </SiteHeader>

      <main id="content">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-14">
          <div>
            <h1 className="mb-5 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              Read your support tickets after they close
            </h1>
            <p className="mb-8 max-w-xl text-base text-muted-foreground sm:text-lg">
              When staff close a ModMail ticket, the conversation is saved here.
              Search your tickets, download them as JSON, or ask for them to be
              deleted.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" shape="pill">
                <Link href="/login">
                  <DiscordIcon />
                  Sign in with Discord
                </Link>
              </Button>
              <Button asChild size="lg" shape="pill" variant="outline">
                <Link href="#how">How a ticket works</Link>
              </Button>
            </div>
          </div>

          <figure>
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <p className="border-b border-border/50 px-4 py-3 font-mono text-sm">
                #alex-0042
              </p>
              <ol className="space-y-3 p-4">
                {EXAMPLE.map((message) => (
                  <li
                    key={message.text}
                    className={
                      message.staff
                        ? "ml-8 rounded-lg border border-primary/30 bg-primary/10 p-3"
                        : "mr-8 rounded-lg border border-border/50 bg-background/60 p-3"
                    }
                  >
                    <p className="font-mono text-xs text-muted-foreground">
                      {message.author}
                      {message.staff && " (staff)"}
                    </p>
                    <p className="mt-1 text-sm">{message.text}</p>
                  </li>
                ))}
              </ol>
            </div>
            <figcaption className="mt-3 text-sm text-muted-foreground">
              An example transcript. Yours show every saved message with its time.
            </figcaption>
          </figure>
        </section>

        <section id="how" aria-labelledby="how-title" className="tile-alt scroll-mt-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-14">
            <h2 id="how-title" className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              How a ticket works
            </h2>
            <ol className="divide-y divide-border/50 border-y border-border/50">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-4 py-5">
                  <span aria-hidden="true" className="font-mono text-sm text-muted-foreground">
                    {index + 1}.
                  </span>
                  <div>
                    <h3 className="text-base font-semibold tracking-tight">{step.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="access-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <h2 id="access-title" className="mb-4 text-2xl font-semibold tracking-tight sm:text-3xl">
            Who can read a transcript
          </h2>
          <p className="max-w-2xl text-muted-foreground">
            You, and {SITE_NAME} admins. When an admin opens your ticket, that is
            written to an activity log. You can ask for your tickets and account
            to be deleted at any time; an admin reviews the request first.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
