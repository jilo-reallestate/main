"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { importLeadsAction } from "@/actions/crm-tools";
import type { ImportResult } from "@/lib/crm-list-service";
import { leadsFromCsv } from "@/lib/csv";
import { Button } from "@/components/ui/Button";
import { fieldCls } from "@/components/ui/Input";

const TEMPLATE = "full_name,email,phone,intent,source,budget_min,budget_max,currency,message\nAhmed Ali,ahmed@example.com,+971501234567,buy,website,1000000,1500000,AED,Interested in a 2-bedroom in Dubai Marina\n";

/** CSV import of leads with a validation preview. The preview and the real import use the same database rules; nothing is imported until every row is valid. */
export function LeadImporter() {
  const t = useTranslations("crmx"), [text, setText] = useState(""), [res, setRes] = useState<ImportResult | null>(null), [msg, setMsg] = useState<{ ok?: string; err?: string }>({}), [pending, go] = useTransition();
  const rows = () => { const r = leadsFromCsv(text); if (!r) { setMsg({ err: t("err.no_header") }); setRes(null); } return r; };
  const check = () => { setMsg({}); const r = rows(); if (!r) return; go(async () => { const x = await importLeadsAction(r, false); if (x.error) setMsg({ err: x.error }); else setRes(x.result!); }); };
  const commit = () => { const r = rows(); if (!r) return; go(async () => { const x = await importLeadsAction(r, true); if (x.error) setMsg({ err: x.error }); else { setMsg({ ok: t("imp.imported", { n: x.result!.imported }) }); setRes(null); setText(""); } }); };
  return (
    <section className="rounded-lg bg-surf p-6">
      <p className="text-sm text-mu">{t("imp.hint")}</p>
      <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="jilo-leads-template.csv" className="mt-2 inline-block text-sm font-semibold underline">{t("imp.template")}</a>
      <label className="mt-4 grid gap-1.5 text-sm"><span className="label">{t("imp.chooseFile")}</span><input type="file" accept=".csv,text/csv,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setRes(null); setMsg({}); } }} className="text-sm" /></label>
      <textarea value={text} onChange={(e) => { setText(e.target.value); setRes(null); }} placeholder={t("imp.paste")} rows={6} dir="ltr" className={fieldCls + " mt-3 py-3 font-mono text-xs"} />
      <div className="mt-3 flex flex-wrap items-center gap-3"><Button type="button" variant="outline" small disabled={!text.trim() || pending} onClick={check}>{t("imp.check")}</Button>
        {res && res.invalid === 0 && <Button type="button" variant="gold" small disabled={pending} onClick={commit}>{t("imp.confirm", { n: res.valid })}</Button>}</div>
      {msg.err && <p role="alert" className="mt-3 text-sm font-semibold text-danger">{msg.err}</p>}
      {msg.ok && <p role="status" className="mt-3 text-sm font-semibold text-success">✓ {msg.ok}</p>}
      {res && (
        <div className="mt-5">
          <p className="mb-2 text-sm font-semibold"><span className="text-success">{t("imp.valid", { n: res.valid })}</span> · <span className={res.invalid ? "text-danger" : "text-mu"}>{t("imp.invalid", { n: res.invalid })}</span></p>
          {res.invalid > 0 && <p className="mb-2 text-sm text-mu">{t("imp.fix")}</p>}
          <div className="max-h-96 overflow-auto rounded-2xl bg-bg"><table className="w-full min-w-[720px] text-sm"><thead><tr>{[t("imp.line"), t("imp.name"), t("imp.phone"), t("imp.email"), t("imp.intent"), t("imp.source"), ""].map((h, i) => <th key={i} className="p-3 text-start text-xs font-semibold text-mu">{h}</th>)}</tr></thead>
            <tbody>{res.rows.map((r) => (
              <tr key={r.line} className={`border-t border-ln ${r.errors.length ? "bg-danger/5" : ""}`}>
                <td className="p-3" dir="ltr">{r.line + 1}</td><td className="p-3 font-semibold">{r.full_name}{r.existing && !r.errors.length && <span className="ms-2 rounded-full bg-info/10 px-2 py-0.5 text-[11px] font-semibold text-info">{t("imp.existing")}</span>}</td>
                <td className="p-3" dir="ltr">{r.phone}</td><td className="p-3" dir="ltr">{r.email}</td><td className="p-3">{r.intent}</td><td className="p-3">{r.source_key}</td>
                <td className="p-3 text-danger">{r.errors.map((c) => t(`err.${c}` as "err.bad_email")).join(" · ")}</td></tr>))}</tbody></table></div>
        </div>)}
    </section>
  );
}
