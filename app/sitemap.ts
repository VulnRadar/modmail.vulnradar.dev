import type { MetadataRoute } from "next"
import { getAppUrl } from "@/lib/app-url"

// The public pages only. Update the date when their content changes.
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/login"].map((path) => ({
    url: new URL(path, getAppUrl()).toString(),
    lastModified: "2026-11-28",
  }))
}
