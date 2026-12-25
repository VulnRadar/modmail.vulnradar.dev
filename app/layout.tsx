import type { ReactNode } from "react"
import type { Metadata, Viewport } from "next"
import { headers } from "next/headers"
import { ThemeProvider } from "@/components/theme-provider"
import { getAppUrl } from "@/lib/app-url"
import { OPEN_GRAPH, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site"
import "./globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getAppUrl()),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: OPEN_GRAPH,
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico" },
    ],
    apple: "/apple-touch-icon.png",
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#dfe5eb" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0e12" },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  // Reading the headers also makes every page render per request, which the nonce needs.
  const nonce = (await headers()).get("x-nonce") ?? undefined

  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
          >
            Skip to content
          </a>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
