import type { MetadataRoute } from "next"
import { siteUrl } from "@/lib/site"

// Required for `output: 'export'` — robots.txt is generated once at build time.
export const dynamic = "force-static"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    // The second one belongs to the site served at /would-you-let-ai (vercel.json).
    sitemap: [`${siteUrl}/sitemap.xml`, `${siteUrl}/would-you-let-ai/sitemap.xml`],
  }
}
