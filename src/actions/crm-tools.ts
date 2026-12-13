"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import * as C from "@/lib/crm-list-service";
import type { OpState } from "@/actions/offplan";

async function ctx(adminOnly = false) {
  const me = await getSessionProfile();
  if (!me || me.role === "client" || (adminOnly && me.role !== "admin")) return null;
  return { me, sb: await createClient() };
}
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

export async function bulkReassignAction(_p: OpState, fd: FormData): Promise<OpState> {
  const c = await ctx(true); if (!c) return { error: "forbidden" };
  const r = await C.bulkReassign(c.sb, fd.getAll("lead").map(String), s(fd, "agent_id"));
  if (r.error) return { error: r.error }; refresh();
  return { ok: true, msg: String(r.n ?? 0) };
}
export async function updateContactAction(_p: OpState, fd: FormData): Promise<OpState> {
  const c = await ctx(); if (!c) return { error: "forbidden" };
  const r = await C.updateContact(c.sb, s(fd, "id"), { full_name: s(fd, "full_name"), email: s(fd, "email"), phone: s(fd, "phone"), whatsapp: s(fd, "whatsapp"), nationality: s(fd, "nationality"), type: s(fd, "type"), preferred_locale: s(fd, "preferred_locale") });
  if (r.error) return { error: r.error }; refresh();
  return { ok: true };
}
/** Called from the CSV importer: commit=false is the validation preview, commit=true imports only if every row is valid. */
export async function importLeadsAction(rows: Record<string, string>[], commit: boolean): Promise<C.R & { result?: C.ImportResult }> {
  const c = await ctx(); if (!c) return { error: "forbidden" };
  const r = await C.importLeads(c.sb, rows, commit); if (commit && !r.error) refresh();
  return r;
}
