const PROD_URL = "https://www.jilo-realestate.com";
const ENV_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();
/** Public address used in canonical links, hreflang, sitemap and structured data. A production build never uses a localhost address
 *  (a copied .env.example would otherwise tell Google the site lives at localhost and keep it out of search results). */
export const SITE_URL = (ENV_URL && !(process.env.NODE_ENV === "production" && /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(ENV_URL)) ? ENV_URL : PROD_URL).replace(/\/$/, "");

/** hreflang map for a page that exists in both languages. */
export function hreflang(paths: { en?: string; ar?: string }) {
  const languages: Record<string, string> = {};
  if (paths.en) languages["en-AE"] = `${SITE_URL}${paths.en}`;
  if (paths.ar) languages["ar-AE"] = `${SITE_URL}${paths.ar}`;
  if (paths.en) languages["x-default"] = `${SITE_URL}${paths.en}`;
  return languages;
}

/** Schema.org BreadcrumbList. `path` values start with "/" and include the locale. */
export function breadcrumbLd(items: { name: string; path: string }[]) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, item: `${SITE_URL}${x.path}` })) };
}
