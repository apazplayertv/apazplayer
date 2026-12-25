import type { MetadataRoute } from "next";

const SITE_URL = "https://panel.apazplayer.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/portal", "/support", "/privacy", "/terms"],
        disallow: ["/admin", "/reseller", "/api", "/login", "/vip", "/v/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
