/** Someone who logged a drink less than this long ago is probably still there. */
export const NOW_MINUTES = 120;

export function ago(minutes: number) {
  if (minutes < 1) return "just now";
  return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} h ago`;
}
