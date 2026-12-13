import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { DashboardShell } from "@/components/DashboardShell";
import { OpForm } from "@/components/OpForm";
import { StageChip } from "@/components/CrmBits";
import { updateContactAction } from "@/actions/crm-tools";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getContactDetail } from "@/lib/crm-list-service";
import { formatDate } from "@/lib/format";
import { formatMoney, type Currency } from "@/lib/money";
import { btn } from "@/components/ui/Button";
import { fieldCls } from "@/components/ui/Input";

export const dynamic = "force-dynamic";

export default async function ContactPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params; setRequestLocale(locale);
  const me = await requireRole(locale, ["agent", "admin"]), t = await getTranslations("crmx"), sb = await createClient();
  const d = await getContactDetail(sb, id); if (!d.contact) notFound();
  const c = d.contact, nm = (x: { name_en: string; name_ar: string } | null) => (x ? (locale === "ar" ? x.name_ar : x.name_en) : ""), lbl = "grid gap-1.5 text-sm";
  return (
    <DashboardShell profile={me} locale={locale} active="contacts">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{c.full_name}</h2><Link href="/agent/contacts" className={btn("ghost", true)}>← {t("c.back")}</Link></div>
      <p className="mb-5 text-sm text-mu">{t(`ctype.${c.type}` as "ctype.buyer")} · {t("contacts.created")} {formatDate(c.created_at, locale)}{c.source ? ` · ${t("contacts.source")}: ${nm(c.source)}` : ""}{me.role === "admin" && c.agent ? ` · ${t("contacts.agent")}: ${c.agent.full_name || c.agent.email}` : ""}</p>
      <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        <div className="grid content-start gap-8">
          <section className="rounded-lg bg-surf p-6"><h3 className="mb-4 text-xl font-semibold">{t("contacts.edit")}</h3>
            <OpForm action={updateContactAction} submit={t("c.save")} okText={t("c.saved")} variant="gold" className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={c.id} />
              <label className={`${lbl} sm:col-span-2`}><span className="label">{t("contacts.name")}</span><input name="full_name" required defaultValue={c.full_name} className={fieldCls} /></label>
              <label className={lbl}><span className="label">{t("contacts.phone")}</span><input name="phone" defaultValue={c.phone ?? ""} dir="ltr" className={fieldCls} /></label>
              <label className={lbl}><span className="label">{t("contacts.whatsapp")}</span><input name="whatsapp" defaultValue={c.whatsapp ?? ""} dir="ltr" className={fieldCls} /></label>
              <label className={`${lbl} sm:col-span-2`}><span className="label">{t("contacts.email")}</span><input name="email" type="email" defaultValue={c.email ?? ""} dir="ltr" className={fieldCls} /></label>
              <label className={lbl}><span className="label">{t("contacts.nationality")}</span><input name="nationality" defaultValue={c.nationality ?? ""} className={fieldCls} /></label>
              <label className={lbl}><span className="label">{t("contacts.type")}</span><select name="type" defaultValue={c.type} className={fieldCls}>{["buyer", "tenant", "landlord", "investor", "other"].map((x) => <option key={x} value={x}>{t(`ctype.${x}` as "ctype.buyer")}</option>)}</select></label>
              <label className={lbl}><span className="label">{t("contacts.language")}</span><select name="preferred_locale" defaultValue={c.preferred_locale} className={fieldCls}><option value="en">{t("contacts.en")}</option><option value="ar">{t("contacts.ar")}</option></select></label>
            </OpForm></section>
          <section className="rounded-lg bg-surf p-6"><h3 className="mb-3 text-xl font-semibold">{t("contacts.leadsOf")}</h3>
            {!d.leads.length ? <p className="text-sm text-mu">{t("contacts.noLeads")}</p> : <ul className="divide-y divide-ln">{d.leads.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span>{t(`intent.${l.intent}` as "intent.buy")} · <span className="text-mu">{formatDate(l.created_at, locale)}</span></span>
                <span className="flex items-center gap-3">{l.stage && <StageChip name={nm(l.stage)} />}<span className="text-mu">{t(`status.${l.status}` as "status.open")}</span><Link href={`/agent/leads/${l.id}`} className="underline">{t("contacts.open")}</Link></span></li>))}</ul>}</section>
          <section className="rounded-lg bg-surf p-6"><h3 className="mb-3 text-xl font-semibold">{t("contacts.dealsOf")}</h3>
            {!d.deals.length ? <p className="text-sm text-mu">{t("contacts.noDeals")}</p> : <ul className="divide-y divide-ln">{d.deals.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span>{x.unit?.unit_number ?? x.property?.reference_code ?? "—"} · <span className="text-mu">{formatDate(x.created_at, locale)}</span></span><span className="font-semibold">{formatMoney(x.price, x.currency as Currency, locale)} <span className="font-normal text-mu">· {x.status}</span></span></li>))}</ul>}</section>
        </div>
        <section className="rounded-lg bg-surf p-6 lg:self-start"><h3 className="mb-3 text-xl font-semibold">{t("contacts.history")}</h3>
          {!d.activities.length ? <p className="text-sm text-mu">{t("contacts.noHistory")}</p> : <ol className="border-s-2 border-ln">{d.activities.map((a) => (
            <li key={a.id} className="relative pb-4 ps-5 last:pb-0"><span aria-hidden className="absolute -start-[7px] top-1.5 h-3 w-3 rounded-full border-2 border-surf bg-goldgrad" />
              <p className="text-xs text-mu">{formatDate(a.created_at, locale)} · {a.type}</p><p className="text-sm font-medium">{a.summary}</p>{a.body && <p className="mt-0.5 whitespace-pre-line text-sm text-mu">{a.body}</p>}</li>))}</ol>}</section>
      </div>
    </DashboardShell>
  );
}
