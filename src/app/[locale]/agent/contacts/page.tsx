import clsx from "clsx";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { DashboardShell } from "@/components/DashboardShell";
import { Pager, qs } from "@/components/CrmBits";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, contactFilters, filterOptions, queryContacts } from "@/lib/crm-list-service";
import { formatDate } from "@/lib/format";
import { btn } from "@/components/ui/Button";
import { fieldCls } from "@/components/ui/Input";

export const dynamic = "force-dynamic";

export default async function ContactsList({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale } = await params, sp = await searchParams; setRequestLocale(locale);
  const me = await requireRole(locale, ["agent", "admin"]), t = await getTranslations("crmx"), sb = await createClient(), admin = me.role === "admin";
  const f = contactFilters(sp), opts = await filterOptions(sb, admin), { rows, total, error } = await queryContacts(sb, f);
  const base = { q: f.q, type: f.type, agent: f.agent }, filtered = Object.values(base).some(Boolean), sel = "grid gap-1 text-xs";
  return (
    <DashboardShell profile={me} locale={locale} active="contacts">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{t("contacts.title")} <span className="text-base text-mu">({t("c.results", { n: total })})</span></h2>
        <a href={`/api/export/contacts${qs(base)}`} className={btn("outline", true)}>{t("c.export")}</a></div>
      {!admin && <p className="mb-4 text-sm text-mu">{t("contacts.summaryNote")}</p>}
      <form method="get" className="mb-5 grid gap-3 rounded-lg bg-surf p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className={clsx(sel, "sm:col-span-2")}><span className="label">{t("c.search")}</span><input name="q" defaultValue={f.q} className={fieldCls} /></label>
        <label className={sel}><span className="label">{t("contacts.type")}</span><select name="type" defaultValue={f.type ?? ""} className={fieldCls}><option value="">{t("contacts.anyType")}</option>{["buyer", "tenant", "landlord", "investor", "other"].map((x) => <option key={x} value={x}>{t(`ctype.${x}` as "ctype.buyer")}</option>)}</select></label>
        {admin && <label className={sel}><span className="label">{t("contacts.agent")}</span><select name="agent" defaultValue={f.agent ?? ""} className={fieldCls}><option value="">{t("leads.anyAgent")}</option>{opts.agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
        <div className="flex items-end gap-2"><button className={btn("primary")}>{t("c.apply")}</button>{filtered && <Link href="/agent/contacts" className={btn("outline")}>{t("c.reset")}</Link>}</div>
      </form>
      {error && <p role="alert" className="mb-4 rounded-lg bg-danger/10 p-4 font-semibold text-danger">{error}</p>}
      {!rows.length ? <p className="rounded-lg bg-surf p-10 text-center text-mu">{t("c.none")}</p> : (
        <div className="overflow-x-auto rounded-lg bg-surf"><table className="w-full min-w-[820px] text-sm">
          <thead><tr>{[t("contacts.name"), t("contacts.phone"), t("contacts.email"), t("contacts.type"), t("contacts.nationality"), ...(admin ? [t("contacts.agent")] : []), t("contacts.leads"), t("contacts.created")].map((h) => <th key={h} className="p-3 text-start text-xs font-semibold text-mu">{h}</th>)}</tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id} className="border-t border-ln">
              <td className="p-3"><Link href={`/agent/contacts/${c.id}`} className="font-semibold underline-offset-2 hover:underline">{c.full_name}</Link></td>
              <td className="p-3 whitespace-nowrap" dir="ltr">{c.phone ?? "—"}</td><td className="p-3 text-mu" dir="ltr">{c.email ?? "—"}</td>
              <td className="p-3">{t(`ctype.${c.type}` as "ctype.buyer")}</td><td className="p-3 text-mu">{c.nationality ?? "—"}</td>
              {admin && <td className="p-3 text-mu">{c.agent ? c.agent.full_name || c.agent.email : "—"}</td>}
              <td className="p-3">{c.leads?.[0]?.count ?? 0}</td><td className="p-3 whitespace-nowrap text-mu">{formatDate(c.created_at, locale)}</td></tr>))}</tbody></table></div>)}
      <Pager base={base} page={f.page} total={total} size={PAGE_SIZE} prev={t("c.prev")} next={t("c.next")} label={t("c.page", { p: f.page, n: Math.max(1, Math.ceil(total / PAGE_SIZE)) })} />
    </DashboardShell>
  );
}
