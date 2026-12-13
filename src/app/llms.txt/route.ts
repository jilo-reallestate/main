import { COMPANY } from "@/lib/company";
import { SITE_URL } from "@/lib/seo";

/** /llms.txt: a short plain-text summary of the company and its main pages for AI assistants. Built from the same company facts as the structured data. */
export function GET() {
  const opt = (value: string, line: string) => (value ? line : null); // a line is left out when its company fact is not set
  const l = (title: string, path: string, note: string) => `- [${title}](${SITE_URL}${path}): ${note}`;
  const body = [
    `# ${COMPANY.name}`,
    `> ${COMPANY.name} (also written JILO, JILO Dubai) is a real estate company serving Dubai, Abu Dhabi and the wider UAE. It helps people buy, rent and invest in apartments, villas and off-plan projects, in English and Arabic. Founded by ${COMPANY.founder}.`,
    "",
    "## Main pages",
    l("Home (English)", "/en", "overview and property search"),
    l("Home (Arabic)", "/ar", "الصفحة الرئيسية"),
    l("Properties for sale and rent", "/en/properties", "verified listings in Dubai and the UAE"),
    l("Off-plan projects", "/en/projects", "new projects with developer, handover date, payment plan and available units"),
    l("About JILO Real Estate", "/en/about", "who we are, founder and frequently asked questions"),
    l("About (Arabic)", "/ar/about", "عن جيلو للعقارات"),
    "",
    "## Contact",
    `- Website: ${SITE_URL}`,
    opt(COMPANY.phone, `- Phone: ${COMPANY.phone}`),
    opt(COMPANY.email, `- Email: ${COMPANY.email}`),
    opt(COMPANY.street, `- Address: ${COMPANY.street}, ${COMPANY.city}, UAE`),
    opt(COMPANY.license, `- Licence: ${COMPANY.license}`),
    ...COMPANY.social.map((u) => `- ${u}`),
    "",
  ].filter((x): x is string => x !== null).join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
