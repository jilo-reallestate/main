import { Link } from "@/i18n/routing";
import { btn } from "@/components/ui/Button";

/** Builds a query string from the current filters, with changes applied. Empty values are left out. */
export function qs(params: Record<string, string | number | undefined>, change: Record<string, string | number | undefined> = {}) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...change })) if (v !== undefined && v !== "") u.set(k, String(v));
  const s = u.toString(); return s ? `?${s}` : "";
}
export function StageChip({ name, color }: { name: string; color?: string | null }) {
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm"><span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: color || "var(--ac)" }} />{name}</span>;
}
export function Pager({ base, page, total, size, prev, next, label }: { base: Record<string, string | number | undefined>; page: number; total: number; size: number; prev: string; next: string; label: string }) {
  const pages = Math.max(1, Math.ceil(total / size)); if (pages <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-between gap-3 text-sm" aria-label={label}>
      {page > 1 ? <Link href={`?${qs(base, { page: page - 1 }).slice(1)}`} className={btn("outline", true)}>← {prev}</Link> : <span />}
      <span className="text-mu">{label}</span>
      {page < pages ? <Link href={`?${qs(base, { page: page + 1 }).slice(1)}`} className={btn("outline", true)}>{next} →</Link> : <span />}
    </nav>
  );
}
