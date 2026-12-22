import type { Metadata } from "next"
import { DiscordIcon, Lockup } from "@/components/brand"
import { InlineAlert, Panel } from "@/components/panel"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { loginErrorMessage } from "@/lib/login-errors"
import { MAIN_SITE, OPEN_GRAPH } from "@/lib/site"

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in with Discord to read your closed ModMail tickets.",
  alternates: { canonical: "/login" },
  openGraph: { ...OPEN_GRAPH, url: "/login" },
  // A sign-in form has nothing to find in a search.
  robots: { index: false, follow: true },
}

const link = "rounded-sm text-primary underline underline-offset-4"

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>
}) {
  const errorMessage = loginErrorMessage((await searchParams).error)

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="content" className="flex flex-1 items-center justify-center px-4 py-16">
        <Panel className="w-full max-w-md p-6 sm:p-8">
          <Lockup className="mx-auto mb-6 h-9 w-auto" />
          <h1 className="text-center text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Sign in to ModMail
          </h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Use the Discord account you opened the ticket from. Only your user
            ID, username and avatar are read.
          </p>

          {errorMessage && (
            <InlineAlert tone="error" className="mt-5">
              {errorMessage}
            </InlineAlert>
          )}

          {/* A plain link: sign-in works before any script has loaded. */}
          <Button asChild size="lg" className="mt-6 w-full">
            <a href="/api/auth/login">
              <DiscordIcon />
              Continue with Discord
            </a>
          </Button>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Continuing means you accept the{" "}
            <a className={link} href={`${MAIN_SITE}/legal/terms`}>
              terms
            </a>{" "}
            and{" "}
            <a className={link} href={`${MAIN_SITE}/legal/privacy`}>
              privacy policy
            </a>
            .
          </p>
        </Panel>
      </main>
      <SiteFooter />
    </div>
  )
}
