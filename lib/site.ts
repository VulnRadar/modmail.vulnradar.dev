export const SITE_NAME = "VulnRadar ModMail"

export const SITE_DESCRIPTION =
  "Read your closed VulnRadar support tickets, download them, or ask for them to be deleted."

export const MAIN_SITE = "https://vulnradar.dev"

// A page that sets openGraph replaces the whole object, so each starts from this.
export const OPEN_GRAPH = { siteName: SITE_NAME, type: "website" as const, images: ["/og.png"] }
