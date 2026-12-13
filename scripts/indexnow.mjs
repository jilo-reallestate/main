// Tells Bing, DuckDuckGo, Yandex and other IndexNow search engines about every URL in the sitemap, so new pages are found in minutes.
// (Google does not use IndexNow: use Search Console for Google.) Run after each deploy:  npm run indexnow
import { readdirSync } from "node:fs";

const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.jilo-realestate.com").replace(/\/$/, "");
const keyFile = readdirSync("public").find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) { console.error("No key file found in public/ (a 32-character .txt file)."); process.exit(1); }
const key = keyFile.replace(".txt", "");

const xml = await (await fetch(`${site}/sitemap.xml`)).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urls.length) { console.error("The sitemap has no URLs. Is the site deployed?"); process.exit(1); }

for (let i = 0; i < urls.length; i += 10000) {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${keyFile}`, urlList: urls.slice(i, i + 10000) }),
  });
  console.log(`Sent ${Math.min(10000, urls.length - i)} URLs: HTTP ${res.status} (200 or 202 means accepted)`);
}
