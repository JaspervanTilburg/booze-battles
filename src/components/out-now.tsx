import { MapPin } from "lucide-react";
import { SectionTitle } from "@/components/ui";
import { countryName } from "@/lib/stats";

export type OutRow = {
  user_id: string; display_name: string; minutes_ago: number;
  place_name: string | null; city: string | null; country_code: string | null;
};

const NOW_MINUTES = 120;

function ago(minutes: number) {
  if (minutes < 1) return "just now";
  return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} h ago`;
}

/** Friends' latest spots, most recent first. Shows nothing when nobody has been out. */
export function OutNow({ rows }: { rows: OutRow[] }) {
  if (!rows.length) return null;
  return (
    <section className="mt-5">
      <SectionTitle>{rows[0].minutes_ago < NOW_MINUTES ? "Out now" : "Recently out"}</SectionTitle>
      <ul tabIndex={0} aria-label="Where friends are drinking" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {rows.map((r) => {
          const now = r.minutes_ago < NOW_MINUTES;
          return (
            <li key={r.user_id} className="flex max-w-60 shrink-0 items-start gap-2.5 rounded-2xl bg-surface px-4 py-3">
              <MapPin aria-hidden size={18} className={`mt-0.5 shrink-0 ${now ? "text-accent" : "text-muted"}`} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{r.display_name}</p>
                <p className="truncate text-sm">{r.place_name ?? r.city ?? countryName(r.country_code)}</p>
                <p className={`text-xs ${now ? "text-accent" : "text-muted"}`}>{ago(r.minutes_ago)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
