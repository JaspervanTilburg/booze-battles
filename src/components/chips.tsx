import type { LucideIcon } from "lucide-react";

type Props<T extends string> = {
  label: string; value: T; onChange: (value: T) => void;
  options: { value: T; label: string; icon?: LucideIcon }[];
};

/** One row of equally wide options, for up to four short labels. */
export function Segmented<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex rounded-2xl bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`min-h-11 flex-auto rounded-xl px-1 text-[13px] whitespace-nowrap ${
            o.value === value ? "bg-accent font-semibold text-on-accent" : "text-muted"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Grid of options with an icon above the label. The caller sets the number of columns. */
export function IconTiles<T extends string>({ label, options, value, onChange, columns }: Props<T> & { columns: string }) {
  return (
    <div role="group" aria-label={label} className={`grid gap-1.5 ${columns}`}>
      {options.map(({ icon: Icon, ...o }) => (
        <button
          key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`flex min-h-15 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium ${
            o.value === value ? "bg-accent text-on-accent" : "bg-surface text-ink"}`}
        >
          {Icon && <Icon aria-hidden size={20} strokeWidth={1.9} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}
