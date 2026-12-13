"use client";
/** Ticks or unticks every checkbox called `name` inside the same form. */
export function SelectAll({ name, label }: { name: string; label: string }) {
  return <input type="checkbox" aria-label={label} title={label} className="h-4 w-4" onChange={(e) => { e.currentTarget.form?.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((c) => { c.checked = e.currentTarget.checked; }); }} />;
}
