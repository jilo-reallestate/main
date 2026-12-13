import clsx from "clsx";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { DashboardShell } from "@/components/DashboardShell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getReport } from "@/lib/crm-list-service";
import { formatNumber } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { btn } from "@/components/ui/Button";
import { fieldCls } from "@/components/ui/Input";

export const dynamic = "force-dynamic";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const dubaiToday = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * 864e5).toISOString().slice(0, 10);
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

export default async function ReportsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params, sp = await searchParams; setRequestLocale(locale);
  const me = await requireRole(locale, ["agent", "admin"]), t = await getTranslations("crmx"), sb = await createClient();
  const today = dubaiToday(), to = sp.to && DATE.test(sp.to) ? sp.to : today, from = sp.from && DATE.test(sp.from) ? sp.from : shift(to, -29);
  const { report: r, error } = await getReport(sb, from, to), nm = (x: { name_en: string | null; name_ar: string | null }) => (locale === "ar" ? x.name_ar : x.name_en) ?? "";
  const presets: [string, string, string][] = [[t("rep.last7"), shift(today, -6), today], [t("rep.last30"), shift(today, -29), today], [t("rep.last90"), shift(today, -89), today], [t("rep.thisYear"), `${today.slice(0, 4)}-01-01`, today]];
  const card = "rounded-lg bg-surf p-5", h3 = "mb-4 text-xl font-semibold", n = (x: number) => formatNumber(x, locale);
  return (
    <DashboardShell profile={me} locale={locale} active="reports">
      <h2 className="mb-4 text-2xl">{t("rep.title")}</h2>
      <div className="mb-5 grid gap-3 rounded-lg bg-surf p-4 lg:grid-cols-[auto_1fr] lg:items-end">
        <div className="flex flex-wrap gap-2">{presets.map(([label, f, tt]) => <Link key={label} href={`/agent/reports?from=${f}&to=${tt}`} className={btn(f === from && tt === to ? "primary" : "outline", true)}>{label}</Link>)}</div>
        <form method="get" className="flex flex-wrap items-end gap-2 lg:justify-end">
          <label className="grid gap-1 text-xs"><span className="label">{t("rep.from")}</span><input type="date" name="from" defaultValue={from} max={today} dir="ltr" className={fieldCls} /></label>
          <label className="grid gap-1 text-xs"><span className="label">{t("rep.to")}</span><input type="date" name="to" defaultValue={to} max={today} dir="ltr" className={fieldCls} /></label>
          <button className={btn("primary")}>{t("rep.apply")}</button></form>
      </div>
      <p className="mb-6 text-sm text-mu">{t("rep.note")}{me.role !== "admin" ? ` ${t("rep.onlyYours")}` : ""}</p>
      {error && <p role="alert" className="rounded-lg bg-danger/10 p-4 font-semibold text-danger">{error}</p>}
      {r && (<>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([[t("rep.newLeads"), n(r.totals.new_leads)], [t("rep.open"), n(r.totals.open)], [t("rep.won"), n(r.totals.won)], [t("rep.lost"), n(r.totals.lost)],
            [t("rep.winRate"), `${pct(r.totals.won, r.totals.won + r.totals.lost)}%`], [t("rep.avgResponse"), r.totals.avg_response_min === null ? "—" : t("rep.min", { n: r.totals.avg_response_min })],
            [t("rep.dealsClosed"), n(r.totals.deals_closed)], [t("rep.dealValue"), formatMoney(Number(r.totals.deal_value_aed), "AED", locale)]] as [string, string][]).map(([l, v]) => (
            <div key={l} className={card}><dt className="text-sm text-mu">{l}</dt><dd className="mt-1 text-2xl font-semibold">{v}</dd></div>))}
        </dl>
        {r.totals.new_leads === 0 ? <p className="mt-8 rounded-lg bg-surf p-10 text-center text-mu">{t("rep.empty")}</p> : (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <section className={card}><h3 className={h3}>{t("rep.funnel")}</h3>
              <ul className="grid gap-3">{r.funnel.map((s, i) => { const top = r.funnel[0].n || 1, prev = i ? r.funnel[i - 1].n : 0; return (
                <li key={s.key}><div className="mb-1 flex justify-between text-sm"><span>{t(`rep.f.${s.key}` as "rep.f.new")}</span><b>{n(s.n)}{i > 0 && <span className="ms-2 font-normal text-mu">{pct(s.n, prev)}%</span>}</b></div>
                  <div className="h-3 overflow-hidden rounded-full bg-bg"><span className="block h-full rounded-full bg-goldgrad" style={{ width: `${Math.max(2, pct(s.n, top))}%` }} /></div></li>); })}</ul></section>
            <section className={card}><h3 className={h3}>{t("rep.stages")}</h3>
              <ul className="grid gap-3">{r.by_stage.map((s) => { const max = Math.max(1, ...r.by_stage.map((x) => x.n)); return (
                <li key={s.key}><div className="mb-1 flex justify-between text-sm"><span>{nm(s)}</span><b>{n(s.n)}</b></div>
                  <div className="h-3 overflow-hidden rounded-full bg-bg"><span className="block h-full rounded-full" style={{ width: `${s.n ? Math.max(2, pct(s.n, max)) : 0}%`, background: s.color || "var(--ac)" }} /></div></li>); })}</ul></section>
            <section className={clsx(card, "lg:col-span-2")}><h3 className={h3}>{t("rep.trend")}</h3>
              <div dir="ltr" className="flex h-44 items-end gap-2 overflow-x-auto pb-1">{r.by_week.map((w) => { const max = Math.max(1, ...r.by_week.map((x) => x.leads)); return (
                <div key={w.week} className="flex min-w-[44px] flex-1 flex-col items-center justify-end gap-1" title={t("rep.weekOf", { d: w.week })}>
                  <span className="text-xs font-semibold">{w.leads}</span><div className="relative w-full rounded-t-lg bg-bg" style={{ height: `${Math.max(4, pct(w.leads, max)) * 1.1}px` }}><span className="absolute inset-x-0 bottom-0 rounded-t-lg bg-goldgrad" style={{ height: `${pct(w.won, w.leads)}%` }} /></div>
                  <span className="text-[10px] text-mu">{w.week.slice(5)}</span></div>); })}</div></section>
            <section className={clsx(card, "overflow-x-auto lg:col-span-2")}><h3 className={h3}>{t("rep.sources")}</h3>
              <table className="w-full min-w-[520px] text-sm"><thead><tr>{[t("rep.source"), t("rep.leads"), t("rep.won"), t("rep.winPct"), t("rep.value")].map((h) => <th key={h} className="p-3 text-start text-xs font-semibold text-mu">{h}</th>)}</tr></thead>
                <tbody>{r.by_source.map((s) => <tr key={s.key ?? "unknown"} className="border-t border-ln"><td className="p-3 font-medium">{s.key ? nm(s) : t("rep.unknown")}</td><td className="p-3">{n(s.leads)}</td><td className="p-3">{n(s.won)}</td><td className="p-3">{pct(s.won, s.leads)}%</td><td className="p-3 whitespace-nowrap">{formatMoney(Number(s.value_aed), "AED", locale)}</td></tr>)}</tbody></table></section>
            {r.leaderboard && <section className={clsx(card, "overflow-x-auto lg:col-span-2")}><h3 className={h3}>{t("rep.leaderboard")}</h3>
              <table className="w-full min-w-[720px] text-sm"><thead><tr>{[t("rep.agent"), t("rep.leads"), t("rep.won"), t("rep.lost"), t("rep.winPct"), t("rep.avgResponse"), t("rep.deals"), t("rep.value")].map((h) => <th key={h} className="p-3 text-start text-xs font-semibold text-mu">{h}</th>)}</tr></thead>
                <tbody>{r.leaderboard.map((a, i) => <tr key={a.id} className="border-t border-ln"><td className="p-3 font-semibold">{i + 1}. {a.name}</td><td className="p-3">{n(a.leads)}</td><td className="p-3">{n(a.won)}</td><td className="p-3">{n(a.lost)}</td><td className="p-3">{pct(a.won, a.won + a.lost)}%</td>
                  <td className="p-3">{a.avg_response_min === null ? "—" : t("rep.min", { n: a.avg_response_min })}</td><td className="p-3">{n(a.deals_closed)}</td><td className="p-3 whitespace-nowrap">{formatMoney(Number(a.deal_value_aed), "AED", locale)}</td></tr>)}</tbody></table></section>}
          </div>)}
      </>)}
    </DashboardShell>
  );
}
