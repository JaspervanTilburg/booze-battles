import { Card } from "@/components/ui";
import { drinkingBuddies, type DrinkRow } from "@/lib/stats";
import { RankedList } from "./ranked-list";

export function DrinkingBuddies({ rows }: { rows: DrinkRow[] }) {
  const buddies = drinkingBuddies(rows);
  return (
    <Card title="Drinking buddies" subtitle="Groupmates who logged at the same spot within an hour of you">
      {buddies.length ? <RankedList items={buddies} /> : (
        <p className="text-sm text-muted">No buddies yet. You both need location sharing on.</p>
      )}
    </Card>
  );
}
