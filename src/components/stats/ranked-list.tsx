import { Meter } from "@/components/ui";
import type { EveningCount } from "@/lib/stats";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The top of a list that is already sorted by evenings. */
export function RankedList({ items, max = 5 }: { items: (EveningCount & { name: string; detail?: string | null })[]; max?: number }) {
  return (
    <ol className="space-y-3">
      {items.slice(0, max).map((p) => (
        <li key={p.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">
              {p.name}{p.detail && <span className="text-xs text-muted"> {p.detail}</span>}
            </span>
            <span className="shrink-0 text-right">
              <span className="font-semibold">{count(p.evenings, "evening", "evenings")}</span>
              <span className="text-xs text-muted"> · {count(p.drinks, "drink", "drinks")}</span>
            </span>
          </div>
          <div className="mt-1.5"><Meter share={p.evenings / items[0].evenings} /></div>
        </li>
      ))}
    </ol>
  );
}
