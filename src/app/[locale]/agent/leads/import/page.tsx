import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { DashboardShell } from "@/components/DashboardShell";
import { LeadImporter } from "@/components/LeadImporter";
import { requireRole } from "@/lib/auth";
import { btn } from "@/components/ui/Button";

export const dynamic = "force-dynamic";
export default async function ImportLeadsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; setRequestLocale(locale);
  const me = await requireRole(locale, ["agent", "admin"]), t = await getTranslations("crmx");
  return (
    <DashboardShell profile={me} locale={locale} active="leads">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{t("imp.title")}</h2><Link href="/agent/leads" className={btn("ghost", true)}>← {t("imp.back")}</Link></div>
      <LeadImporter />
    </DashboardShell>
  );
}
