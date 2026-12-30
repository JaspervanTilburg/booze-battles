import type { Surroundings } from "@/lib/places";

/** The id of a bar, or one of these two. */
export const ELSEWHERE = "elsewhere";
export const NOWHERE = "nowhere";

export function PlacePicker({ surroundings, value, disabled, onChange }: {
  surroundings: Surroundings; value: string; disabled: boolean; onChange: (value: string) => void;
}) {
  const { places, city } = surroundings;
  const options = [
    ...places.map((p) => ({ value: p.id, label: p.name })),
    { value: ELSEWHERE, label: `${places.length ? "Ergens anders" : "Ergens"}${city ? ` in ${city}` : places.length ? "" : " hier"}` },
    { value: NOWHERE, label: "Locatie niet opslaan" },
  ];
  return (
    <fieldset disabled={disabled} className="disabled:opacity-50">
      <legend className="mb-2 text-sm text-muted">Waar zit je?</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-11 max-w-full cursor-pointer items-center rounded-2xl px-4 text-sm font-medium
              has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent
              ${o.value === value ? "bg-accent text-on-accent" : "bg-surface text-ink"}`}
          >
            <input
              type="radio" name="place" value={o.value} checked={o.value === value}
              onChange={() => onChange(o.value)} className="sr-only"
            />
            <span className="min-w-0 break-words">{o.label}</span>
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">
        Kaartgegevens ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap</a>
      </p>
    </fieldset>
  );
}
