import type { SupabaseClient } from "@supabase/supabase-js";

/** CRM lists, contact details, report and import. Every function takes a Supabase client acting as the logged-in person,
 *  so Row Level Security decides what is visible: an agent only ever gets their own leads and contacts, an admin gets everything. */
export type R = { error?: string };
export const PAGE_SIZE = 25;
export const EXPORT_LIMIT = 5000;
const fail = (e: { message: string } | null): R => (e ? { error: e.message } : {});

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Makes free text safe to put inside a PostgREST filter (commas, brackets and wildcards would change its meaning). */
const term = (s: string) => s.replace(/[,()%*\\]/g, " ").replace(/\s+/g, " ").trim();
const searchOr = (s: string) => {
  const t = term(s), digits = t.replace(/[^0-9+]/g, "");
  return [`full_name.ilike.%${t}%`, `email.ilike.%${t}%`, digits.length >= 3 ? `phone.ilike.%${digits}%` : `phone.ilike.%${t}%`].join(",");
};

/* ---------- filters ---------- */
export type LeadFilters = { q?: string; stage?: string; status?: string; source?: string; agent?: string; intent?: string; from?: string; to?: string; page: number };
export function leadFilters(sp: SP): LeadFilters {
  const d = (k: string) => { const v = one(sp[k]); return v && DATE.test(v) ? v : undefined; };
  return { q: one(sp.q), stage: one(sp.stage), status: one(sp.status), source: one(sp.source), agent: one(sp.agent), intent: one(sp.intent), from: d("from"), to: d("to"), page: Math.max(1, Number(one(sp.page)) || 1) };
}
export type ContactFilters = { q?: string; type?: string; agent?: string; page: number };
export function contactFilters(sp: SP): ContactFilters { return { q: one(sp.q), type: one(sp.type), agent: one(sp.agent), page: Math.max(1, Number(one(sp.page)) || 1) }; }

/* ---------- options for the filter dropdowns ---------- */
export type Opts = { stages: { id: string; key: string; name_en: string; name_ar: string; color: string | null }[]; sources: { id: string; key: string; name_en: string; name_ar: string }[]; agents: { id: string; name: string }[] };
export async function filterOptions(sb: SupabaseClient, admin: boolean): Promise<Opts> {
  const [{ data: st }, { data: so }, ag] = await Promise.all([
    sb.from("pipeline_stages").select("id, key, name_en, name_ar, color").order("sort_order"),
    sb.from("lead_sources").select("id, key, name_en, name_ar").order("name_en"),
    admin ? sb.from("profiles").select("id, full_name, email").in("role", ["agent", "admin"]).eq("is_active", true).order("full_name") : Promise.resolve({ data: [] as { id: string; full_name: string | null; email: string }[] }),
  ]);
  return { stages: (st ?? []) as Opts["stages"], sources: (so ?? []) as Opts["sources"], agents: (ag.data ?? []).map((a) => ({ id: a.id as string, name: ((a.full_name as string | null) || (a.email as string)) })) };
}

/* ---------- leads list ---------- */
export type LeadRowData = {
  id: string; created_at: string; status: string; intent: string; budget_min: number | null; budget_max: number | null; budget_currency: string; assigned_agent_id: string | null; last_activity_at: string | null; message: string | null;
  contact: { id: string; full_name: string; email: string | null; phone: string | null } | null;
  stage: { key: string; name_en: string; name_ar: string; color: string | null } | null; source: { key: string; name_en: string; name_ar: string } | null; agent: { full_name: string | null; email: string } | null;
};
export async function queryLeads(sb: SupabaseClient, f: LeadFilters, o: Opts, all = false): Promise<{ rows: LeadRowData[]; total: number; error?: string }> {
  let q = sb.from("leads").select("id, created_at, status, intent, budget_min, budget_max, budget_currency, assigned_agent_id, last_activity_at, message, contact:contacts!inner(id, full_name, email, phone), stage:pipeline_stages(key, name_en, name_ar, color), source:lead_sources(key, name_en, name_ar), agent:profiles!assigned_agent_id(full_name, email)", { count: "exact" })
    .order("created_at", { ascending: false });
  if (f.q) q = q.or(searchOr(f.q), { referencedTable: "contacts" });
  const stage = o.stages.find((s) => s.key === f.stage); if (f.stage && stage) q = q.eq("stage_id", stage.id);
  const source = o.sources.find((s) => s.key === f.source); if (f.source && source) q = q.eq("source_id", source.id);
  if (f.status && ["open", "won", "lost"].includes(f.status)) q = q.eq("status", f.status);
  if (f.intent && ["buy", "rent", "invest", "sell", "list_property"].includes(f.intent)) q = q.eq("intent", f.intent);
  if (f.agent === "none") q = q.is("assigned_agent_id", null); else if (f.agent && /^[0-9a-f-]{36}$/i.test(f.agent)) q = q.eq("assigned_agent_id", f.agent);
  if (f.from) q = q.gte("created_at", `${f.from}T00:00:00+04:00`);
  if (f.to) q = q.lte("created_at", `${f.to}T23:59:59.999+04:00`);
  q = all ? q.range(0, EXPORT_LIMIT - 1) : q.range((f.page - 1) * PAGE_SIZE, f.page * PAGE_SIZE - 1);
  const { data, count, error } = await q;
  return { rows: (data ?? []) as unknown as LeadRowData[], total: count ?? 0, error: error?.message };
}

/** Moves many leads to one agent in one step (admin only; enforced by the database). */
export async function bulkReassign(sb: SupabaseClient, ids: string[], agentId: string): Promise<R & { n?: number }> {
  if (!ids.length) return { error: "No leads selected" };
  const { data, error } = await sb.rpc("admin_bulk_reassign", { p_lead_ids: ids, p_agent: agentId });
  return error ? fail(error) : { n: data as number };
}

/* ---------- contacts ---------- */
export type ContactRow = { id: string; full_name: string; email: string | null; phone: string | null; whatsapp: string | null; nationality: string | null; type: string; preferred_locale: string; created_at: string; assigned_agent_id: string | null; leads: { count: number }[]; agent: { full_name: string | null; email: string } | null };
export async function queryContacts(sb: SupabaseClient, f: ContactFilters, all = false): Promise<{ rows: ContactRow[]; total: number; error?: string }> {
  let q = sb.from("contacts").select("id, full_name, email, phone, whatsapp, nationality, type, preferred_locale, created_at, assigned_agent_id, leads(count), agent:profiles!assigned_agent_id(full_name, email)", { count: "exact" }).order("created_at", { ascending: false });
  if (f.q) q = q.or(searchOr(f.q));
  if (f.type && ["buyer", "tenant", "landlord", "investor", "other"].includes(f.type)) q = q.eq("type", f.type);
  if (f.agent && /^[0-9a-f-]{36}$/i.test(f.agent)) q = q.eq("assigned_agent_id", f.agent);
  q = all ? q.range(0, EXPORT_LIMIT - 1) : q.range((f.page - 1) * PAGE_SIZE, f.page * PAGE_SIZE - 1);
  const { data, count, error } = await q;
  return { rows: (data ?? []) as unknown as ContactRow[], total: count ?? 0, error: error?.message };
}

export type ContactDetail = {
  contact: (ContactRow & { source: { name_en: string; name_ar: string } | null }) | null;
  leads: { id: string; created_at: string; status: string; intent: string; stage: { key: string; name_en: string; name_ar: string } | null; source: { name_en: string; name_ar: string } | null }[];
  deals: { id: string; type: string; status: string; price: number; currency: string; created_at: string; unit: { unit_number: string } | null; property: { reference_code: string } | null }[];
  activities: { id: string; type: string; direction: string | null; summary: string | null; body: string | null; created_at: string; lead_id: string | null }[];
};
export async function getContactDetail(sb: SupabaseClient, id: string): Promise<ContactDetail> {
  const [{ data: c }, { data: ls }, { data: ds }] = await Promise.all([
    sb.from("contacts").select("id, full_name, email, phone, whatsapp, nationality, type, preferred_locale, created_at, assigned_agent_id, leads(count), agent:profiles!assigned_agent_id(full_name, email), source:lead_sources(name_en, name_ar)").eq("id", id).maybeSingle(),
    sb.from("leads").select("id, created_at, status, intent, stage:pipeline_stages(key, name_en, name_ar), source:lead_sources(name_en, name_ar)").eq("contact_id", id).order("created_at", { ascending: false }),
    sb.from("deals").select("id, type, status, price, currency, created_at, unit:units!unit_id(unit_number), property:properties!property_id(reference_code)").eq("contact_id", id).order("created_at", { ascending: false }),
  ]);
  const leads = (ls ?? []) as unknown as ContactDetail["leads"], ids = leads.map((l) => l.id);
  const { data: acts } = await sb.from("activities").select("id, type, direction, summary, body, created_at, lead_id").or(ids.length ? `contact_id.eq.${id},lead_id.in.(${ids.join(",")})` : `contact_id.eq.${id}`).order("created_at", { ascending: false }).limit(60);
  return { contact: (c ?? null) as unknown as ContactDetail["contact"], leads, deals: (ds ?? []) as unknown as ContactDetail["deals"], activities: (acts ?? []) as ContactDetail["activities"] };
}

export async function updateContact(sb: SupabaseClient, id: string, f: { full_name: string; email: string; phone: string; whatsapp: string; nationality: string; type: string; preferred_locale: string }): Promise<R> {
  const name = f.full_name.trim(), email = f.email.trim().toLowerCase(), phone = f.phone.replace(/[^0-9+]/g, ""), wa = f.whatsapp.replace(/[^0-9+]/g, "");
  if (name.length < 2) return { error: "Name is required" };
  if (!email && !phone) return { error: "Phone or email is required" };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Invalid email" };
  if (!["buyer", "tenant", "landlord", "investor", "other"].includes(f.type)) return { error: "Invalid type" };
  const { data, error } = await sb.from("contacts").update({ full_name: name, email: email || null, phone: phone || null, whatsapp: wa || null, nationality: f.nationality.trim() || null, type: f.type, preferred_locale: f.preferred_locale === "ar" ? "ar" : "en" }).eq("id", id).select("id");
  if (error) return { error: (error as { code?: string }).code === "23505" ? "Another contact already has this email or phone" : error.message };
  return data?.length ? {} : { error: "You cannot edit this contact" };
}

/* ---------- import ---------- */
export type ImportRow = { line: number; full_name: string; email: string | null; phone: string | null; intent: string | null; source_key: string | null; budget_min: string | null; budget_max: string | null; currency: string | null; existing: boolean; errors: string[] };
export type ImportResult = { valid: number; invalid: number; imported: number; rows: ImportRow[] };
export async function importLeads(sb: SupabaseClient, rows: Record<string, string>[], commit: boolean): Promise<R & { result?: ImportResult }> {
  const { data, error } = await sb.rpc("import_leads", { p_rows: rows, p_commit: commit });
  return error ? fail(error) : { result: data as ImportResult };
}

/* ---------- report ---------- */
export type Report = {
  range: { from: string; to: string };
  totals: { new_leads: number; open: number; won: number; lost: number; avg_response_min: number | null; deals_closed: number; deal_value_aed: number };
  funnel: { key: string; n: number }[];
  by_stage: { key: string; name_en: string; name_ar: string; color: string | null; n: number }[];
  by_source: { key: string | null; name_en: string | null; name_ar: string | null; leads: number; won: number; value_aed: number }[];
  by_week: { week: string; leads: number; won: number }[];
  leaderboard: { id: string; name: string; leads: number; won: number; lost: number; avg_response_min: number | null; deals_closed: number; deal_value_aed: number }[] | null;
};
export async function getReport(sb: SupabaseClient, from: string, to: string): Promise<{ report?: Report; error?: string }> {
  const { data, error } = await sb.rpc("crm_report", { p_from: from, p_to: to });
  return error ? { error: error.message } : { report: data as Report };
}
