import clsx from "clsx";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { DashboardShell } from "@/components/DashboardShell";
import { OpForm } from "@/components/OpForm";
import { SelectAll } from "@/components/SelectAll";
import { Pager, StageChip, qs } from "@/components/CrmBits";
import { bulkReassignAction } from "@/actions/crm-tools";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, filterOptions, leadFilters, queryLeads, type LeadRowData } from "@/lib/crm-list-service";
import { formatDate } from "@/lib/format";
import { formatMoney, type Currency } from "@/lib/money";
import { btn } from "@/components/ui/Button";
import { fieldCls } from "@/components/ui/Input";

export const dynamic = "force-dynamic";
const TONE: Record<string, string> = { open: "bg-info/10 text-info", won: "bg-success/10 text-success", lost: "bg-surf text-mu" };

export default async function LeadsList({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale } = await params, sp = await searchParams; setRequestLocale(locale);
  const me = await requireRole(locale, ["agent", "admin"]), t = await getTranslations("crmx"), sb = await createClient(), admin = me.role === "admin";
  const f = leadFilters(sp), opts = await filterOptions(sb, admin), { rows, total, error } = await queryLeads(sb, f, opts);
  const base = { q: f.q, stage: f.stage, status: f.status, source: f.source, agent: f.agent, intent: f.intent, from: f.from, to: f.to };
  const filtered = Object.values(base).some(Boolean), nm = (x: { name_en: string; name_ar: string } | null) => (x ? (locale === "ar" ? x.name_ar : x.name_en) : "");
  const sel = "grid gap-1 text-xs";
  const table = (
    <div className="overflow-x-auto rounded-lg bg-surf"><table className="w-full min-w-[920px] text-sm">
      <thead><tr>{admin && <th className="w-10 p-3"><SelectAll name="lead" label={t("leads.selectAll")} /></th>}
        {[t("leads.name"), t("leads.stage"), t("leads.status"), t("leads.intent"), t("leads.source"), ...(admin ? [t("leads.assigned")] : []), t("leads.budget"), t("leads.created")].map((h) => <th key={h} className="p-3 text-start text-xs font-semibold text-mu">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r: LeadRowData) => (
        <tr key={r.id} className="border-t border-ln align-top">
          {admin && <td className="p-3"><input type="checkbox" name="lead" value={r.id} aria-label={r.contact?.full_name ?? ""} className="h-4 w-4" /></td>}
          <td className="p-3"><Link href={`/agent/leads/${r.id}`} className="font-semibold underline-offset-2 hover:underline">{r.contact?.full_name}</Link><p className="text-xs text-mu" dir="ltr">{[r.contact?.phone, r.contact?.email].filter(Boolean).join(" · ")}</p></td>
          <td className="p-3">{r.stage ? <StageChip name={nm(r.stage)} color={r.stage.color} /> : "—"}</td>
          <td className="p-3"><span className={clsx("rounded-full px-2.5 py-1 text-xs font-semibold", TONE[r.status])}>{t(`status.${r.status}` as "status.open")}</span></td>
          <td className="p-3">{t(`intent.${r.intent}` as "intent.buy")}</td><td className="p-3 text-mu">{nm(r.source) || "—"}</td>
          {admin && <td className="p-3 text-mu">{r.agent ? r.agent.full_name || r.agent.email : t("leads.unassigned")}</td>}
          <td className="p-3 whitespace-nowrap">{r.budget_max || r.budget_min ? formatMoney(Number(r.budget_max ?? r.budget_min), r.budget_currency as Currency, locale) : "—"}</td>
          <td className="p-3 whitespace-nowrap text-mu">{formatDate(r.created_at, locale)}</td>
        </tr>))}</tbody></table></div>
  );
  return (
    <DashboardShell profile={me} locale={locale} active="leads">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{t("leads.title")} <span className="text-base text-mu">({t("c.results", { n: total })})</span></h2>
        <div className="flex flex-wrap gap-2"><Link href="/agent/leads/new" className={btn("gold", true)}>+ {t("leads.new")}</Link><Link href="/agent/pipeline" className={btn("outline", true)}>{t("leads.board")}</Link>
          <Link href="/agent/leads/import" className={btn("outline", true)}>{t("c.import")}</Link><a href={`/api/export/leads${qs(base)}`} className={btn("outline", true)}>{t("c.export")}</a></div></div>

      <form method="get" className="mb-5 grid gap-3 rounded-lg bg-surf p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className={clsx(sel, "sm:col-span-2")}><span className="label">{t("c.search")}</span><input name="q" defaultValue={f.q} className={fieldCls} /></label>
        <label className={sel}><span className="label">{t("leads.stage")}</span><select name="stage" defaultValue={f.stage ?? ""} className={fieldCls}><option value="">{t("leads.anyStage")}</option>{opts.stages.map((s) => <option key={s.key} value={s.key}>{nm(s)}</option>)}</select></label>
        <label className={sel}><span className="label">{t("leads.status")}</span><select name="status" defaultValue={f.status ?? ""} className={fieldCls}><option value="">{t("leads.anyStatus")}</option>{["open", "won", "lost"].map((x) => <option key={x} value={x}>{t(`status.${x}` as "status.open")}</option>)}</select></label>
        <label className={sel}><span className="label">{t("leads.source")}</span><select name="source" defaultValue={f.source ?? ""} className={fieldCls}><option value="">{t("leads.anySource")}</option>{opts.sources.map((s) => <option key={s.key} value={s.key}>{nm(s)}</option>)}</select></label>
        <label className={sel}><span className="label">{t("leads.intent")}</span><select name="intent" defaultValue={f.intent ?? ""} className={fieldCls}><option value="">{t("leads.anyIntent")}</option>{["buy", "rent", "invest", "sell", "list_property"].map((x) => <option key={x} value={x}>{t(`intent.${x}` as "intent.buy")}</option>)}</select></label>
        {admin && <label className={sel}><span className="label">{t("leads.agent")}</span><select name="agent" defaultValue={f.agent ?? ""} className={fieldCls}><option value="">{t("leads.anyAgent")}</option><option value="none">{t("leads.unassigned")}</option>{opts.agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
        <label className={sel}><span className="label">{t("leads.from")}</span><input type="date" name="from" defaultValue={f.from} dir="ltr" className={fieldCls} /></label>
        <label className={sel}><span className="label">{t("leads.to")}</span><input type="date" name="to" defaultValue={f.to} dir="ltr" className={fieldCls} /></label>
        <div className="flex items-end gap-2"><button className={btn("primary")}>{t("c.apply")}</button>{filtered && <Link href="/agent/leads" className={btn("outline")}>{t("c.reset")}</Link>}</div>
      </form>

      {error && <p role="alert" className="mb-4 rounded-lg bg-danger/10 p-4 font-semibold text-danger">{error}</p>}
      {!rows.length ? <p className="rounded-lg bg-surf p-10 text-center text-mu">{t("c.none")}</p> : admin ? (
        <OpForm action={bulkReassignAction} submit={t("leads.reassign")} okText={t("leads.reassigned", { n: "{n}" })} variant="gold" small className="grid gap-3">
          {table}
          <div className="flex flex-wrap items-center gap-3"><span className="text-sm font-semibold">{t("leads.reassignTo")}</span>
            <select name="agent_id" required defaultValue="" className={clsx(fieldCls, "!w-auto")}><option value="" disabled>{t("leads.pick")}</option>{opts.agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
        </OpForm>) : table}
      <Pager base={base} page={f.page} total={total} size={PAGE_SIZE} prev={t("c.prev")} next={t("c.next")} label={t("c.page", { p: f.page, n: Math.max(1, Math.ceil(total / PAGE_SIZE)) })} />
    </DashboardShell>
  );
}
