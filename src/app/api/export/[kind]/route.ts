import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { contactFilters, filterOptions, leadFilters, queryContacts, queryLeads } from "@/lib/crm-list-service";
import { toCsv } from "@/lib/csv";

/** CSV download of the leads or contacts the person can see, with the same filters as the list. Row Level Security limits an agent to their own. */
export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params, me = await getSessionProfile();
  if (!me || me.role === "client") return new Response("Forbidden", { status: 403 });
  const sb = await createClient(), sp = Object.fromEntries(new URL(req.url).searchParams), admin = me.role === "admin", date = new Date().toISOString().slice(0, 10);
  let csv: string;
  if (kind === "leads") {
    const { rows, error } = await queryLeads(sb, leadFilters(sp), await filterOptions(sb, admin), true);
    if (error) return new Response(error, { status: 500 });
    csv = toCsv(["Created", "Name", "Email", "Phone", "Stage", "Status", "Intent", "Source", "Agent", "Budget min", "Budget max", "Currency", "Message"],
      rows.map((r) => [r.created_at.slice(0, 10), r.contact?.full_name, r.contact?.email, r.contact?.phone, r.stage?.name_en, r.status, r.intent, r.source?.name_en, r.agent?.full_name || r.agent?.email, r.budget_min, r.budget_max, r.budget_currency, r.message]));
  } else if (kind === "contacts") {
    const { rows, error } = await queryContacts(sb, contactFilters(sp), true);
    if (error) return new Response(error, { status: 500 });
    csv = toCsv(["Added", "Name", "Email", "Phone", "WhatsApp", "Nationality", "Type", "Language", "Agent", "Leads"],
      rows.map((c) => [c.created_at.slice(0, 10), c.full_name, c.email, c.phone, c.whatsapp, c.nationality, c.type, c.preferred_locale, c.agent?.full_name || c.agent?.email, c.leads?.[0]?.count ?? 0]));
  } else return new Response("Not found", { status: 404 });
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="jilo-${kind}-${date}.csv"`, "Cache-Control": "no-store" } });
}
