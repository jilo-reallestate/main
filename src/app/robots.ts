import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

const PRIVATE = ["/en/admin", "/ar/admin", "/en/agent", "/ar/agent", "/en/account", "/ar/account", "/en/dashboard", "/ar/dashboard", "/en/saved", "/ar/saved", "/en/notifications", "/ar/notifications", "/auth/", "/api/"];
/** Search and AI assistants that may read the public pages (same private areas stay closed for everyone). */
const AI_AND_SEARCH = ["Googlebot", "Bingbot", "GPTBot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Claude-SearchBot", "Claude-User", "Google-Extended", "Applebot", "Applebot-Extended", "CCBot"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE }, { userAgent: AI_AND_SEARCH, allow: "/", disallow: PRIVATE }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
