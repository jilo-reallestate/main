/** Small CSV reader for the unit import: handles quotes, and comma / semicolon / tab separators. */
export type UnitRow = { unit_number: string; unit_type: string; bedrooms: string; size_sqft: string; price: string; status: string };

const ALIAS: Record<string, keyof UnitRow> = {
  unit_number: "unit_number", unit: "unit_number", unitno: "unit_number", unit_no: "unit_number", number: "unit_number", no: "unit_number",
  type: "unit_type", unit_type: "unit_type",
  bedrooms: "bedrooms", beds: "bedrooms", bed: "bedrooms", br: "bedrooms",
  size_sqft: "size_sqft", size: "size_sqft", sqft: "size_sqft", area: "size_sqft",
  price: "price", status: "status",
};

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const first = clean.split(/\r?\n/, 1)[0] ?? "";
  const sep = [",", ";", "\t"].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (q) { if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && clean[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

/** Turns CSV text into unit rows using the header names. Returns null when no recognisable header is found. */
export function unitsFromCsv(text: string): UnitRow[] | null {
  const rows = parseCsv(text); if (rows.length < 2) return null;
  const map = rows[0].map((h) => ALIAS[h.trim().toLowerCase().replace(/[\s-]+/g, "_")]);
  if (!map.includes("unit_number") || !map.includes("price")) return null;
  return rows.slice(1).map((r) => {
    const o: UnitRow = { unit_number: "", unit_type: "", bedrooms: "", size_sqft: "", price: "", status: "" };
    map.forEach((k, i) => { if (k) o[k] = (r[i] ?? "").trim(); });
    return o;
  });
}

export type LeadRow = { full_name: string; email: string; phone: string; intent: string; source: string; budget_min: string; budget_max: string; currency: string; message: string; agent_email: string };
const LEAD_ALIAS: Record<string, keyof LeadRow> = {
  full_name: "full_name", name: "full_name", fullname: "full_name", client: "full_name", contact: "full_name", customer: "full_name",
  email: "email", e_mail: "email", phone: "phone", mobile: "phone", tel: "phone", telephone: "phone", whatsapp: "phone",
  intent: "intent", interest: "intent", source: "source", lead_source: "source",
  budget_min: "budget_min", min_budget: "budget_min", budget_from: "budget_min", budget_max: "budget_max", max_budget: "budget_max", budget_to: "budget_max", budget: "budget_max",
  currency: "currency", message: "message", notes: "message", note: "message", comment: "message", agent_email: "agent_email", agent: "agent_email",
};
/** Turns CSV text into lead rows using the header names. Returns null when there is no name column or neither an email nor a phone column. */
export function leadsFromCsv(text: string): LeadRow[] | null {
  const rows = parseCsv(text); if (rows.length < 2) return null;
  const map = rows[0].map((h) => LEAD_ALIAS[h.trim().toLowerCase().replace(/[\s-]+/g, "_")]);
  if (!map.includes("full_name") || !(map.includes("email") || map.includes("phone"))) return null;
  return rows.slice(1).map((r) => {
    const o: LeadRow = { full_name: "", email: "", phone: "", intent: "", source: "", budget_min: "", budget_max: "", currency: "", message: "", agent_email: "" };
    map.forEach((k, i) => { if (k) o[k] = (r[i] ?? "").trim(); });
    return o;
  });
}

/** Builds CSV text for download (UTF-8 with BOM so Excel shows Arabic correctly). Values that could run as a spreadsheet formula get a leading apostrophe. */
export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-][\d\s().-]*$/.test(s))) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
